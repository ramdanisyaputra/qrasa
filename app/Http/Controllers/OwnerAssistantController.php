<?php

namespace App\Http\Controllers;

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Http\Requests\OwnerAssistantPromptRequest;
use App\Jobs\ProcessOwnerAssistantPrompt;
use App\Models\User;
use App\Services\OwnerAssistant\BulkDiningTablePromptParser;
use App\Services\OwnerAssistant\BulkMenuPromptParser;
use App\Services\OwnerAssistant\QrasaCrudOperator;
use App\Services\OwnerAssistantChatHistory;
use App\Support\OwnerAssistantContextBuilder;
use App\Support\OwnerAssistantLanguage;
use App\Support\OwnerAssistantPromptComposer;
use App\Support\OwnerAssistantProviderErrors;
use Carbon\CarbonInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class OwnerAssistantController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(
        OwnerAssistantPromptRequest $request,
        BulkDiningTablePromptParser $bulkDiningTablePromptParser,
        BulkMenuPromptParser $bulkMenuPromptParser,
        OwnerAssistantContextBuilder $contextBuilder,
        OwnerAssistantChatHistory $chatHistory,
    ): JsonResponse {
        $user = $request->user();

        abort_if($user === null, 401);

        $payload = $request->validated();
        [$branchId, $includeAllBranches] = $this->resolveScope(
            user: $user,
            branchId: isset($payload['branch_id']) ? (int) $payload['branch_id'] : null,
            includeAllBranches: (bool) ($payload['include_all_branches'] ?? false),
        );
        $requestId = $payload['request_id'] ?? (string) Str::uuid();
        $conversationId = $payload['conversation_id'] ?? (string) Str::uuid();
        $responseLanguage = OwnerAssistantLanguage::normalize($payload['response_language'] ?? null);
        $providerCooldownMemory = $this->recentProviderInterruptionMemory(
            chatHistory: $chatHistory,
            user: $user,
            conversationId: is_string($payload['conversation_id'] ?? null) ? $payload['conversation_id'] : null,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
        );

        if ($providerCooldownMemory !== null && $this->isLowInformationFollowUp((string) $payload['prompt'])) {
            $conversationId = $providerCooldownMemory['conversation_id'] ?? $conversationId;
            $message = $this->providerCooldownMemoryMessage(
                responseLanguage: $responseLanguage,
                prompt: (string) $payload['prompt'],
                type: $providerCooldownMemory['type'],
                retryAfterMs: $providerCooldownMemory['retry_after_ms'],
            );

            return $this->storeLocalAssistantReply(
                chatHistory: $chatHistory,
                user: $user,
                conversationId: $conversationId,
                requestId: $requestId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                period: $payload['period'] ?? '7d',
                prompt: (string) $payload['prompt'],
                message: $message,
                retryAfterMs: $providerCooldownMemory['retry_after_ms'],
            );
        }

        $promptForFastCrud = $this->promptForFastCrud(
            chatHistory: $chatHistory,
            user: $user,
            prompt: (string) $payload['prompt'],
            conversationId: $payload['conversation_id'] ?? null,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
        );
        $accessibleBranches = $user->accessibleBranchesQuery()->get();
        $fastCrudPayload = $bulkDiningTablePromptParser->parse(
            prompt: $promptForFastCrud,
            branchId: $includeAllBranches ? null : $branchId,
            branches: $accessibleBranches,
        ) ?? $bulkMenuPromptParser->parse(
            prompt: $promptForFastCrud,
            branchId: $includeAllBranches ? null : $branchId,
            branches: $accessibleBranches,
        );

        if ($fastCrudPayload !== null) {
            $result = (new QrasaCrudOperator($user))->handle($fastCrudPayload);
            $message = $this->toolResultMessage(
                result: $result,
                prompt: (string) $payload['prompt'],
                responseLanguage: $responseLanguage,
            );

            $chatHistory->storeExchange(
                user: $user,
                conversationId: $conversationId,
                requestId: $requestId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                period: $payload['period'] ?? '7d',
                prompt: (string) $payload['prompt'],
                response: $message,
            );

            return response()->json([
                'message' => $message,
                'conversation_id' => $conversationId,
                'request_id' => $requestId,
                'tool_result' => $result,
            ]);
        }

        if ($providerCooldownMemory !== null) {
            $conversationId = $providerCooldownMemory['conversation_id'] ?? $conversationId;
            $message = $this->providerCooldownMemoryMessage(
                responseLanguage: $responseLanguage,
                prompt: (string) $payload['prompt'],
                type: $providerCooldownMemory['type'],
                retryAfterMs: $providerCooldownMemory['retry_after_ms'],
            );

            return $this->storeLocalAssistantReply(
                chatHistory: $chatHistory,
                user: $user,
                conversationId: $conversationId,
                requestId: $requestId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                period: $payload['period'] ?? '7d',
                prompt: (string) $payload['prompt'],
                message: $message,
                retryAfterMs: $providerCooldownMemory['retry_after_ms'],
            );
        }

        $greetingMessage = $this->simpleGreetingMemoryMessage(
            responseLanguage: $responseLanguage,
            prompt: (string) $payload['prompt'],
        );

        if ($greetingMessage !== null) {
            return $this->storeLocalAssistantReply(
                chatHistory: $chatHistory,
                user: $user,
                conversationId: $conversationId,
                requestId: $requestId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                period: $payload['period'] ?? '7d',
                prompt: (string) $payload['prompt'],
                message: $greetingMessage,
            );
        }

        if ($request->prefers(['text/event-stream', 'application/json']) === 'text/event-stream') {
            $chatHistory->expireStalePendingResponses(
                user: $user,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                conversationId: $conversationId,
                message: $this->expiredAssistantMessage(
                    responseLanguage: $responseLanguage,
                    prompt: (string) $payload['prompt'],
                ),
            );

            if ($chatHistory->hasPendingAssistantResponse(
                user: $user,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                conversationId: $conversationId,
            )) {
                return response()->json([
                    'message' => $this->pendingAssistantMessage(
                        responseLanguage: $responseLanguage,
                        prompt: (string) $payload['prompt'],
                    ),
                    'conversation_id' => $conversationId,
                    'request_id' => $requestId,
                ], 409);
            }

            $chatHistory->storePendingExchange(
                user: $user,
                conversationId: $conversationId,
                requestId: $requestId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                period: $payload['period'] ?? '7d',
                prompt: (string) $payload['prompt'],
            );

            ProcessOwnerAssistantPrompt::dispatch(
                userId: (int) $user->id,
                payload: $payload,
                requestId: $requestId,
                conversationId: $conversationId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
            );

            return response()->json([
                'queued' => true,
                'message' => 'AI assistant is processing this request.',
                'conversation_id' => $conversationId,
                'request_id' => $requestId,
                'poll_after_ms' => 1200,
            ], 202);
        }

        $context = $contextBuilder->build(
            user: $user,
            period: $payload['period'] ?? '7d',
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
        );

        $agent = OwnerAssistant::make(user: $user);

        if (! empty($payload['conversation_id'])) {
            $agent->continue($payload['conversation_id'], as: $user);
        } else {
            $agent->forUser($user);
        }

        try {
            $response = $agent->prompt(
                $this->composePrompt(
                    question: $payload['prompt'],
                    context: $context,
                    responseLanguage: $responseLanguage,
                )
            );
            $conversationId = $response->conversationId ?? ($payload['conversation_id'] ?? null);

            if ($conversationId !== null) {
                $chatHistory->storeExchange(
                    user: $user,
                    conversationId: $conversationId,
                    requestId: $requestId,
                    branchId: $branchId,
                    includeAllBranches: $includeAllBranches,
                    period: $payload['period'] ?? '7d',
                    prompt: $payload['prompt'],
                    response: $response->text,
                );
            }

            $this->broadcastAssistantResponseSafely(new OwnerAssistantResponseReady(
                userId: (int) $user->id,
                requestId: $requestId,
                message: $response->text,
                conversationId: $conversationId,
            ));

            return response()->json([
                'message' => $response->text,
                'conversation_id' => $conversationId,
                'request_id' => $requestId,
            ]);
        } catch (Throwable $exception) {
            if (OwnerAssistantProviderErrors::isRateLimit($exception)) {
                $retryAfterSeconds = OwnerAssistantProviderErrors::retryAfterSeconds($exception);

                Log::warning('Owner assistant provider rate limited on synchronous prompt.', [
                    'request_id' => $requestId,
                    'conversation_id' => $payload['conversation_id'] ?? null,
                    'retry_after_seconds' => $retryAfterSeconds,
                ]);

                return response()->json([
                    'message' => OwnerAssistantProviderErrors::rateLimitMessage($responseLanguage, (string) $payload['prompt']),
                    'retry_after_ms' => $retryAfterSeconds !== null ? $retryAfterSeconds * 1000 : null,
                ], 429);
            }

            report($exception);

            return response()->json([
                'message' => OwnerAssistantProviderErrors::unavailableMessage($responseLanguage, (string) $payload['prompt']),
            ], 503);
        }
    }

    /**
     * @return array{type: string, retry_after_ms: int, conversation_id: ?string}|null
     */
    private function recentProviderInterruptionMemory(
        OwnerAssistantChatHistory $chatHistory,
        User $user,
        ?string $conversationId,
        ?int $branchId,
        bool $includeAllBranches,
    ): ?array {
        $cooldownSeconds = max(0, (int) config('ai.owner_assistant.rate_limit_cooldown_seconds', 300));

        if ($cooldownSeconds === 0) {
            return null;
        }

        $replies = $chatHistory->latestAssistantRepliesForConversation(
            user: $user,
            conversationId: $conversationId,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            limit: 20,
        );

        foreach ($replies as $reply) {
            $content = (string) ($reply['content'] ?? '');

            if ($this->isLocalAssistantMemoryMessage($content)) {
                continue;
            }

            $type = OwnerAssistantProviderErrors::visibleInterruptionType($content);

            if ($type === null) {
                return null;
            }

            $createdAt = $reply['created_at'] ?? null;

            if (! $createdAt instanceof CarbonInterface) {
                return null;
            }

            $elapsedSeconds = max(0, (int) floor($createdAt->diffInSeconds(now())));

            if ($elapsedSeconds >= $cooldownSeconds) {
                return null;
            }

            return [
                'type' => $type,
                'retry_after_ms' => max(1000, ($cooldownSeconds - $elapsedSeconds) * 1000),
                'conversation_id' => is_string($reply['conversation_id'] ?? null)
                    ? $reply['conversation_id']
                    : null,
            ];
        }

        return null;
    }

    private function isLocalAssistantMemoryMessage(string $content): bool
    {
        $content = Str::of($content)->lower()->squish()->toString();

        return Str::contains($content, [
            'tidak mengirim request baru',
            'did not send a new ai request',
            'halo, saya siap bantu',
            'hello, i am ready to help',
        ]);
    }

    private function isLowInformationFollowUp(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)
            ->lower()
            ->replaceMatches('/[^\pL\pN]+/u', ' ')
            ->squish()
            ->toString();

        return preg_match('/^(halo|hai|hi|hello|hey|ok|oke|okai|okay|sip|siap|ya|iya|yes|y|lanjut|lanjutkan|continue|cont|gas|sudah|done|next)$/u', $normalizedPrompt) === 1;
    }

    private function providerCooldownMemoryMessage(
        string $responseLanguage,
        string $prompt,
        string $type,
        int $retryAfterMs,
    ): string {
        $retryAfterText = $this->cooldownDurationText(
            responseLanguage: $responseLanguage,
            prompt: $prompt,
            retryAfterMs: $retryAfterMs,
        );

        if (OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt)) {
            $reason = $type === 'rate_limit'
                ? 'jeda setelah rate limit provider'
                : 'jeda pemulihan provider';

            return "AI masih dalam {$reason}, jadi saya tidak mengirim request baru dulu. Tunggu sekitar {$retryAfterText}, lalu kirim instruksi yang sama. Data yang sudah tersimpan tetap bisa dicek di halaman terkait.";
        }

        $reason = $type === 'rate_limit'
            ? 'a provider rate-limit cooldown'
            : 'a provider recovery cooldown';

        return "The AI is still in {$reason}, so I did not send a new AI request. Please wait about {$retryAfterText}, then send the same instruction again. Any saved data can still be checked on the relevant page.";
    }

    private function cooldownDurationText(string $responseLanguage, string $prompt, int $retryAfterMs): string
    {
        $seconds = max(1, (int) ceil($retryAfterMs / 1000));
        $useIndonesian = OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt);

        if ($seconds < 60) {
            return $useIndonesian
                ? "{$seconds} detik"
                : $seconds.' '.Str::plural('second', $seconds);
        }

        $minutes = (int) ceil($seconds / 60);

        return $useIndonesian
            ? "{$minutes} menit"
            : $minutes.' '.Str::plural('minute', $minutes);
    }

    private function simpleGreetingMemoryMessage(string $responseLanguage, string $prompt): ?string
    {
        if (! $this->isPureGreeting($prompt)) {
            return null;
        }

        $language = OwnerAssistantLanguage::normalize($responseLanguage);
        $useIndonesian = $language === OwnerAssistantLanguage::INDONESIAN
            || ($language === OwnerAssistantLanguage::AUTO && $this->looksLikeIndonesianGreeting($prompt));

        if ($useIndonesian) {
            return 'Halo, saya siap bantu. Tanyakan operasional hari ini, stok, menu, supplier, atau kirim instruksi yang spesifik untuk proses terakhir.';
        }

        return 'Hello, I am ready to help. Ask about today\'s operations, stock, menu, suppliers, or send a specific instruction for the last process.';
    }

    private function isPureGreeting(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)
            ->lower()
            ->replaceMatches('/[^\pL\pN]+/u', ' ')
            ->squish()
            ->toString();

        return preg_match('/^(halo|hai|hi|hello|hey|pagi|siang|sore|malam|selamat pagi|selamat siang|selamat sore|selamat malam)$/u', $normalizedPrompt) === 1;
    }

    private function looksLikeIndonesianGreeting(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)->lower()->squish()->toString();

        return preg_match('/\b(halo|hai|pagi|siang|sore|malam|selamat)\b/u', $normalizedPrompt) === 1;
    }

    private function storeLocalAssistantReply(
        OwnerAssistantChatHistory $chatHistory,
        User $user,
        string $conversationId,
        string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
        string $period,
        string $prompt,
        string $message,
        ?int $retryAfterMs = null,
    ): JsonResponse {
        $chatHistory->storeExchange(
            user: $user,
            conversationId: $conversationId,
            requestId: $requestId,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            period: $period,
            prompt: $prompt,
            response: $message,
        );

        return response()->json([
            'message' => $message,
            'conversation_id' => $conversationId,
            'request_id' => $requestId,
            'memory_hit' => true,
            ...($retryAfterMs !== null ? ['retry_after_ms' => $retryAfterMs] : []),
        ]);
    }

    private function promptForFastCrud(
        OwnerAssistantChatHistory $chatHistory,
        User $user,
        string $prompt,
        mixed $conversationId,
        ?int $branchId,
        bool $includeAllBranches,
    ): string {
        if (! is_string($conversationId) || ! Str::isUuid($conversationId)) {
            return $prompt;
        }

        if (! $this->shouldUseConversationForFastCrud($prompt)) {
            return $prompt;
        }

        $previousPrompts = $chatHistory->latestUserPromptsForConversation(
            user: $user,
            conversationId: $conversationId,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            limit: 4,
        );

        if ($previousPrompts === []) {
            return $prompt;
        }

        return trim(implode("\n", [...$previousPrompts, $prompt]));
    }

    private function shouldUseConversationForFastCrud(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)->lower()->squish()->toString();

        if (preg_match('/\b(jangan|batal|cancel|stop|tidak\s+jadi|ga\s+jadi|nggak\s+jadi)\b/u', $normalizedPrompt) === 1) {
            return false;
        }

        if (preg_match('/\b(laporan|report|sales|payment|pembayaran|order|pesanan|stok|stock|supplier|pemasok)\b/u', $normalizedPrompt) === 1) {
            return false;
        }

        return preg_match('/\b(pakai\s+kode\s+sama|kode\s+sama|same\s+code|harga(nya)?\s+terserah|terserah|bebas\s+harganya|harga\s+default|default\s+price|up\s+to\s+you|whatever\s+price|coba|bisa|sekarang|lanjut|gas|ok|oke|yes|ya|buat|buatin|bikin|bikinin)\b/u', $normalizedPrompt) === 1;
    }

    /**
     * Return latest UI-visible chat history for the requested owner scope.
     */
    public function history(Request $request, OwnerAssistantChatHistory $chatHistory): JsonResponse
    {
        $user = $request->user();

        abort_if($user === null, 401);

        $payload = $request->validate([
            'branch_id' => ['nullable'],
            'include_all_branches' => ['nullable', 'boolean'],
            'conversation_id' => ['nullable', 'string', 'uuid'],
            'before_id' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $requestedBranch = $payload['branch_id'] ?? null;
        $includeAllBranches = (bool) ($payload['include_all_branches'] ?? false)
            || (is_string($requestedBranch) && strcasecmp(trim($requestedBranch), 'all') === 0);

        [$branchId, $includeAllBranches] = $this->resolveScope(
            user: $user,
            branchId: is_numeric($requestedBranch) ? (int) $requestedBranch : null,
            includeAllBranches: $includeAllBranches,
        );

        return response()->json($chatHistory->latestForScope(
            user: $user,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            limit: (int) ($payload['limit'] ?? OwnerAssistantChatHistory::MESSAGE_LIMIT),
            conversationId: is_string($payload['conversation_id'] ?? null)
                ? $payload['conversation_id']
                : null,
            beforeId: isset($payload['before_id']) ? (int) $payload['before_id'] : null,
        ));
    }

    /**
     * Return the response for a queued assistant request when it is ready.
     */
    public function response(Request $request, OwnerAssistantChatHistory $chatHistory, string $requestId): JsonResponse
    {
        $user = $request->user();

        abort_if($user === null, 401);
        abort_unless(Str::isUuid($requestId), 404);

        $payload = $request->validate([
            'branch_id' => ['nullable'],
            'include_all_branches' => ['nullable', 'boolean'],
        ]);

        $requestedBranch = $payload['branch_id'] ?? null;
        $includeAllBranches = (bool) ($payload['include_all_branches'] ?? false)
            || (is_string($requestedBranch) && strcasecmp(trim($requestedBranch), 'all') === 0);

        [$branchId, $includeAllBranches] = $this->resolveScope(
            user: $user,
            branchId: is_numeric($requestedBranch) ? (int) $requestedBranch : null,
            includeAllBranches: $includeAllBranches,
        );

        $response = $chatHistory->assistantResponseForRequest(
            user: $user,
            requestId: $requestId,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
        );

        return response()->json($response === null
            ? [
                'done' => false,
                'request_id' => $requestId,
            ]
            : [
                'done' => true,
                ...$response,
            ]);
    }

    private function broadcastAssistantResponseSafely(OwnerAssistantResponseReady $event): void
    {
        try {
            broadcast($event);
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    /**
     * Normalize assistant scope to an accessible branch or all accessible branches.
     *
     * @return array{0: ?int, 1: bool}
     */
    private function resolveScope(User $user, ?int $branchId, bool $includeAllBranches): array
    {
        if ($includeAllBranches) {
            return [null, true];
        }

        $branchIds = $user
            ->accessibleBranchesQuery()
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->values()
            ->all();

        if ($branchId !== null && in_array($branchId, $branchIds, true)) {
            return [$branchId, false];
        }

        return [$branchIds[0] ?? null, false];
    }

    /**
     * @param  array<string, mixed>  $result
     */
    private function toolResultMessage(array $result, string $prompt, string $responseLanguage): string
    {
        if (OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt)) {
            return $this->toolResultMessageInIndonesian($result);
        }

        $message = (string) ($result['message'] ?? 'The request was handled.');

        if (($result['ok'] ?? false) !== true) {
            return $message;
        }

        if (($result['resource'] ?? null) === 'menu_item') {
            return $message."\n\nAction plan:\n1. Review the Menu page for categories and starter prices.\n2. Upload menu images when they are ready.";
        }

        if (($result['resource'] ?? null) === 'promo') {
            return $message."\n\nAction plan:\n1. Review the Promos page for package details and validity.\n2. Make sure the bundled menu items are available before customers use the promo.";
        }

        if (($result['resource'] ?? null) !== 'dining_table') {
            return $message;
        }

        return $message."\n\nAction plan:\n1. Review the Tables page for the new QR codes.\n2. Print or download the QR codes when the tables are ready.";
    }

    private function pendingAssistantMessage(string $responseLanguage, string $prompt): string
    {
        if (OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt)) {
            return 'AI masih memproses pesan sebelumnya. Tunggu sampai jawabannya selesai dulu, lalu kirim instruksi berikutnya.';
        }

        return 'The AI assistant is still processing the previous message. Please wait for that reply before sending the next instruction.';
    }

    private function expiredAssistantMessage(string $responseLanguage, string $prompt): string
    {
        if (OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt)) {
            return 'Proses AI sebelumnya tidak selesai. Silakan kirim ulang instruksinya kalau masih ingin dilanjutkan.';
        }

        return 'The previous AI request did not finish. Please send the instruction again if you still want to continue.';
    }

    /**
     * @param  array<string, mixed>  $result
     */
    private function toolResultMessageInIndonesian(array $result): string
    {
        if (($result['ok'] ?? false) !== true) {
            if (($result['needs_clarification'] ?? false) === true
                && in_array('branch_id', (array) ($result['missing_fields'] ?? []), true)) {
                return 'Cabang mana yang mau dipakai? Pilih satu cabang dulu, lalu saya bisa lanjut membuat data di cabang tersebut.';
            }

            if (($result['forbidden'] ?? false) === true) {
                return 'Akses kamu belum cukup untuk menjalankan permintaan ini.';
            }

            return 'Permintaan belum bisa diproses. Cek detailnya, lalu coba lagi dengan instruksi yang lebih lengkap.';
        }

        if (($result['resource'] ?? null) === 'menu_item') {
            return $this->menuItemToolResultMessageInIndonesian($result);
        }

        if (($result['resource'] ?? null) === 'promo') {
            $name = (string) ($result['name'] ?? 'Promo');

            return "{$name} berhasil disimpan.\n\nRencana aksi:\n1. Cek halaman Promos untuk detail paket dan masa berlaku.\n2. Pastikan menu paket tersedia sebelum promo dipakai pelanggan.";
        }

        if (($result['resource'] ?? null) !== 'dining_table') {
            return 'Permintaan berhasil diproses.';
        }

        $details = (array) ($result['details'] ?? []);

        if (isset($details['branches']) && is_array($details['branches'])) {
            $createdCount = (int) ($details['created_count'] ?? 0);
            $branchSummaries = collect($details['branches'])
                ->map(function (mixed $branchDetails): ?string {
                    $branchDetails = (array) $branchDetails;
                    $branchName = $branchDetails['branch_name'] ?? null;
                    $tableCodes = collect((array) ($branchDetails['created_tables'] ?? []))
                        ->pluck('code')
                        ->filter()
                        ->map(fn (mixed $code): string => Str::upper((string) $code))
                        ->values()
                        ->all();

                    return is_string($branchName) && $branchName !== ''
                        ? $branchName.' ('.$this->summarizeCodes($tableCodes).')'
                        : null;
                })
                ->filter()
                ->values()
                ->all();
            $branchCount = (int) ($details['branch_count'] ?? count($branchSummaries));
            $message = "{$createdCount} meja berhasil dibuat di {$branchCount} cabang";

            if ($branchSummaries !== []) {
                $message .= ': '.implode('; ', $branchSummaries);
            }

            return $message.".\n\nRencana aksi:\n1. Cek halaman Tables untuk QR code baru.\n2. Cetak atau unduh QR code ketika meja sudah siap.";
        }

        $createdTables = collect((array) ($details['created_tables'] ?? []));
        $createdCount = (int) ($details['created_count'] ?? $createdTables->count());
        $branchName = (string) ($details['branch_name'] ?? 'cabang ini');
        $tableCodes = $createdTables
            ->pluck('code')
            ->filter()
            ->map(fn (mixed $code): string => Str::upper((string) $code))
            ->values()
            ->all();

        $message = $createdCount === 1
            ? 'Meja '.($tableCodes[0] ?? (string) ($result['name'] ?? '')).' berhasil dibuat di '.$branchName.'.'
            : "{$createdCount} meja berhasil dibuat di {$branchName}: ".$this->summarizeCodes($tableCodes).'.';

        return $message."\n\nRencana aksi:\n1. Cek halaman Tables untuk QR code baru.\n2. Cetak atau unduh QR code ketika meja sudah siap.";
    }

    /**
     * @param  array<string, mixed>  $result
     */
    private function menuItemToolResultMessageInIndonesian(array $result): string
    {
        $details = (array) ($result['details'] ?? []);

        if (isset($details['branches']) && is_array($details['branches'])) {
            $createdCount = (int) ($details['created_count'] ?? 0);
            $branchSummaries = collect($details['branches'])
                ->map(function (mixed $branchDetails): ?string {
                    $branchDetails = (array) $branchDetails;
                    $branchName = $branchDetails['branch_name'] ?? null;
                    $itemNames = collect((array) ($branchDetails['created_items'] ?? []))
                        ->pluck('name')
                        ->filter()
                        ->map(fn (mixed $name): string => (string) $name)
                        ->values()
                        ->all();

                    return is_string($branchName) && $branchName !== ''
                        ? $branchName.' ('.$this->summarizeNames($itemNames).')'
                        : null;
                })
                ->filter()
                ->values()
                ->all();
            $branchCount = (int) ($details['branch_count'] ?? count($branchSummaries));
            $message = "{$createdCount} menu berhasil dibuat di {$branchCount} cabang";

            if ($branchSummaries !== []) {
                $message .= ': '.implode('; ', $branchSummaries);
            }

            return $message.".\n\nRencana aksi:\n1. Cek halaman Menu untuk kategori dan harga awal.\n2. Upload gambar menu saat file sudah siap.";
        }

        $name = (string) ($result['name'] ?? 'Menu');

        return "{$name} berhasil dibuat.\n\nRencana aksi:\n1. Cek halaman Menu untuk kategori dan harga awal.\n2. Upload gambar menu saat file sudah siap.";
    }

    /**
     * @param  array<int, string>  $codes
     */
    private function summarizeCodes(array $codes): string
    {
        $codes = array_values(array_filter($codes));

        if (count($codes) <= 12) {
            return implode(', ', $codes);
        }

        return implode(', ', array_slice($codes, 0, 10)).', dan '.(count($codes) - 10).' lainnya';
    }

    /**
     * @param  array<int, string>  $names
     */
    private function summarizeNames(array $names): string
    {
        $names = array_values(array_filter($names));

        if (count($names) <= 6) {
            return implode(', ', $names);
        }

        return implode(', ', array_slice($names, 0, 4)).', dan '.(count($names) - 4).' lainnya';
    }

    /**
     * Compose owner prompt with user-scoped context.
     *
     * @param  array<string, mixed>  $context
     */
    private function composePrompt(string $question, array $context, string $responseLanguage): string
    {
        return app(OwnerAssistantPromptComposer::class)->compose($question, $context, $responseLanguage);
    }
}
