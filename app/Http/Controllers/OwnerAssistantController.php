<?php

namespace App\Http\Controllers;

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Http\Requests\OwnerAssistantPromptRequest;
use App\Models\User;
use App\Services\OwnerAssistant\BulkDiningTablePromptParser;
use App\Services\OwnerAssistant\QrasaCrudOperator;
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
        BulkDiningTablePromptParser $bulkDiningTablePromptParser,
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
        $fastCrudPayload = $bulkDiningTablePromptParser->parse(
            prompt: (string) $payload['prompt'],
            branchId: $includeAllBranches ? null : $branchId,
        );

        if ($fastCrudPayload !== null) {
            $result = (new QrasaCrudOperator($user))->handle($fastCrudPayload);
            $message = $this->toolResultMessage($result);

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
    private function toolResultMessage(array $result): string
    {
        $message = (string) ($result['message'] ?? 'The request was handled.');

        if (($result['ok'] ?? false) !== true) {
            return $message;
        }

        if (($result['resource'] ?? null) !== 'dining_table') {
            return $message;
        }

        return $message."\n\nAction plan:\n1. Review the Tables page for the new QR codes.\n2. Print or download the QR codes when the tables are ready.";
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
Use the JSON below as the only source of truth.
- `feature_catalog` contains the QRasa features that are actually available right now.
- `scope` contains the active branch or all branches currently selected by the user in the dashboard.
- If the user asks to create/update branches, tables, menu, or promos, use the available tool and do not claim success until the tool returns success.
- If `scope.mode` is `all_accessible_branches`, combine data for report/chart/insight questions and pass `include_all_branches: true` to report tools.
- If `scope.mode` is `all_accessible_branches` and the user asks to create/update branch-scoped data, ask which branch first. Do not guess a branch.
- For delete requests, do not execute directly; ask for confirmation/manual action according to the tool result.
- Always answer in English. Translate any local-language operational wording into English, such as branch, dining table, data is not available yet, ingredient, recipe, report, chart, and delete. Preserve real saved branch/menu names exactly.
- Reply in practical restaurant-owner language. Do not mention raw JSON field names unless the user asks for technical detail.
- Distinguish paid revenue from unpaid order value.

QRasa operational context (JSON):
{$contextJson}

User question:
{$question}
PROMPT;
    }
}
