<?php

namespace App\Http\Controllers;

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Http\Requests\OwnerAssistantPromptRequest;
use App\Support\OwnerAssistantContextBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;
use Throwable;

class OwnerAssistantController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(
        OwnerAssistantPromptRequest $request,
        OwnerAssistantContextBuilder $contextBuilder,
    ): JsonResponse {
        $user = $request->user();

        abort_if($user === null, 401);

        $payload = $request->validated();
        $context = $contextBuilder->build($user, $payload['period'] ?? '7d');
        $requestId = $payload['request_id'] ?? (string) Str::uuid();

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
                )
            );

            broadcast(new OwnerAssistantResponseReady(
                userId: (int) $user->id,
                requestId: $requestId,
                message: $response->text,
                conversationId: $response->conversationId,
            ));

            return response()->json([
                'message' => $response->text,
                'conversation_id' => $response->conversationId,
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
     * Compose owner prompt with user-scoped context.
     *
     * @param  array<string, mixed>  $context
     */
    private function composePrompt(string $question, array $context): string
    {
        $contextJson = json_encode($context, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        return <<<PROMPT
Konteks pengguna saat ini (JSON):
{$contextJson}

Pertanyaan owner:
{$question}
PROMPT;
    }
}
