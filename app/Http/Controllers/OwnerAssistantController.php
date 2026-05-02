<?php

namespace App\Http\Controllers;

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Http\Requests\OwnerAssistantPromptRequest;
use App\Models\User;
use App\Services\OwnerAssistantChatHistory;
use App\Support\OwnerAssistantContextBuilder;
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
        $context = $contextBuilder->build(
            user: $user,
            period: $payload['period'] ?? '7d',
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
        );
        $requestId = $payload['request_id'] ?? (string) Str::uuid();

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
                'message' => 'AI assistant belum bisa dipakai sekarang. Pastikan konfigurasi provider sudah benar.',
            ], 503);
        }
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
                    'message' => 'AI assistant belum bisa dipakai sekarang. Pastikan konfigurasi provider sudah benar.',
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
     * Compose owner prompt with user-scoped context.
     *
     * @param  array<string, mixed>  $context
     */
    private function composePrompt(string $question, array $context): string
    {
        $contextJson = json_encode($context, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        return <<<PROMPT
Gunakan JSON berikut sebagai satu-satunya sumber kebenaran.
- `feature_catalog` berisi fitur QRasa yang benar-benar tersedia saat ini.
- `scope` berisi cabang aktif atau semua cabang yang sedang dipilih user di dashboard.
- Jika user meminta aksi create/update cabang, meja, menu, atau promo, gunakan tool yang tersedia dan jangan mengaku berhasil sebelum tool mengembalikan sukses.
- Untuk delete/hapus, jangan eksekusi langsung; minta konfirmasi/manual action sesuai hasil tool.
- Jawab dengan bahasa owner restoran yang praktis. Jangan sebut nama field JSON mentah kecuali user meminta detail teknis.
- Bedakan pendapatan yang sudah terbayar dari nilai order yang masih belum dibayar.

Konteks operasional QRasa (JSON):
{$contextJson}

Pertanyaan user:
{$question}
PROMPT;
    }
}
