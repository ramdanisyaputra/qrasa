<?php

namespace App\Http\Controllers;

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Http\Requests\OwnerAssistantPromptRequest;
use App\Models\User;
use App\Services\OwnerAssistant\BulkDiningTablePromptParser;
use App\Services\OwnerAssistant\BulkMenuPromptParser;
use App\Services\OwnerAssistant\QrasaCrudOperator;
use App\Services\OwnerAssistantChatHistory;
use App\Support\OwnerAssistantContextBuilder;
use App\Support\OwnerAssistantLanguage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Laravel\Ai\Responses\StreamedAgentResponse;
use Laravel\Ai\Streaming\Events\TextDelta;
use Symfony\Component\HttpFoundation\StreamedResponse;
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
    ): JsonResponse|StreamedResponse {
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

        if ($request->prefers(['text/event-stream', 'application/json']) === 'text/event-stream') {
            return $this->streamResponse(
                agent: $agent,
                user: $user,
                payload: $payload,
                context: $context,
                requestId: $requestId,
                branchId: $branchId,
                includeAllBranches: $includeAllBranches,
                chatHistory: $chatHistory,
            );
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

            broadcast(new OwnerAssistantResponseReady(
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
            report($exception);

            return response()->json([
                'message' => 'AI assistant is not available right now. Make sure the provider configuration is correct.',
            ], 503);
        }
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
     * Stream an owner assistant answer over SSE while still persisting the full exchange.
     *
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $context
     */
    private function streamResponse(
        OwnerAssistant $agent,
        User $user,
        array $payload,
        array $context,
        string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
        OwnerAssistantChatHistory $chatHistory,
    ): StreamedResponse {
        return response()->stream(function () use (
            $agent,
            $user,
            $payload,
            $context,
            $requestId,
            $branchId,
            $includeAllBranches,
            $chatHistory,
        ): void {
            $send = function (string $event, array $data): void {
                echo "event: {$event}\n";
                echo 'data: '.json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n\n";

                if (ob_get_level() > 0) {
                    @ob_flush();
                }

                flush();
            };

            $fullResponse = '';
            $conversationId = $payload['conversation_id'] ?? null;

            $send('start', [
                'request_id' => $requestId,
                'conversation_id' => $conversationId,
            ]);

            try {
                $stream = $agent->stream(
                    $this->composePrompt(
                        question: (string) $payload['prompt'],
                        context: $context,
                        responseLanguage: OwnerAssistantLanguage::normalize($payload['response_language'] ?? null),
                    )
                );

                $stream->then(function (StreamedAgentResponse $response) use (
                    $user,
                    $payload,
                    $requestId,
                    $branchId,
                    $includeAllBranches,
                    $chatHistory,
                    &$conversationId,
                ): void {
                    $conversationId = $response->conversationId ?? ($payload['conversation_id'] ?? null);

                    if ($conversationId !== null) {
                        $chatHistory->storeExchange(
                            user: $user,
                            conversationId: $conversationId,
                            requestId: $requestId,
                            branchId: $branchId,
                            includeAllBranches: $includeAllBranches,
                            period: $payload['period'] ?? '7d',
                            prompt: (string) $payload['prompt'],
                            response: $response->text,
                        );

                        broadcast(new OwnerAssistantResponseReady(
                            userId: (int) $user->id,
                            requestId: $requestId,
                            message: $response->text,
                            conversationId: $conversationId,
                        ));
                    }
                });

                foreach ($stream as $event) {
                    if (! $event instanceof TextDelta) {
                        continue;
                    }

                    $fullResponse .= $event->delta;

                    $send('delta', [
                        'request_id' => $requestId,
                        'delta' => $event->delta,
                    ]);
                }

                $send('done', [
                    'request_id' => $requestId,
                    'message' => $fullResponse,
                    'conversation_id' => $conversationId,
                    'generated_at' => now()->toIso8601String(),
                ]);
            } catch (Throwable $exception) {
                report($exception);

                $send('error', [
                    'request_id' => $requestId,
                    'message' => 'AI assistant is not available right now. Make sure the provider configuration is correct.',
                ]);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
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
        $contextJson = json_encode($context, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $languageInstruction = OwnerAssistantLanguage::promptInstruction($responseLanguage);

        return <<<PROMPT
Use the JSON below as the only source of truth.
- `feature_catalog` contains the QRasa features that are actually available right now.
- `scope` contains the active branch or all branches currently selected by the user in the dashboard.
- If the user asks to create/update branches, tables, menu, or promos, use the available tool and do not claim success until the tool returns success.
- If `scope.mode` is `all_accessible_branches`, combine data for report/chart/insight questions and pass `include_all_branches: true` to report tools.
- If `scope.mode` is `all_accessible_branches` and the user asks to create/update branch-scoped data, ask which branch first. Do not guess a branch.
- For delete requests, do not execute directly; ask for confirmation/manual action according to the tool result.
- Response language: {$languageInstruction}
- Use natural operational terms for the response language, such as branch/table/report in English or cabang/meja/laporan in Bahasa Indonesia. Preserve real saved branch/menu/supplier/item names exactly.
- Reply in practical restaurant-owner language. Do not mention raw JSON field names unless the user asks for technical detail.
- Distinguish paid revenue from unpaid order value.
- Use each branch's `currency_code` when discussing money. If all-branch scope contains multiple currencies, do not imply currency conversion; explain totals as combined nominal amounts by branch currency when needed.

QRasa operational context (JSON):
{$contextJson}

User question:
{$question}
PROMPT;
    }
}
