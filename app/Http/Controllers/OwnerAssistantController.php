<?php

namespace App\Http\Controllers;

use App\Ai\Agents\OwnerAssistant;
use App\Http\Requests\OwnerAssistantPromptRequest;
use App\Support\OwnerAssistantContextBuilder;
use Illuminate\Http\JsonResponse;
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

            return response()->json([
                'message' => $response->text,
                'conversation_id' => $response->conversationId,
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
