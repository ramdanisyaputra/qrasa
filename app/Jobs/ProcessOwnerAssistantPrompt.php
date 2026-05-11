<?php

namespace App\Jobs;

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Models\User;
use App\Services\OwnerAssistantChatHistory;
use App\Support\OwnerAssistantContextBuilder;
use App\Support\OwnerAssistantLanguage;
use App\Support\OwnerAssistantPromptComposer;
use App\Support\OwnerAssistantProviderErrors;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class ProcessOwnerAssistantPrompt implements ShouldQueue
{
    use Queueable;

    public int $timeout = 240;

    public int $tries = 5;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(
        public int $userId,
        public array $payload,
        public string $requestId,
        public string $conversationId,
        public ?int $branchId,
        public bool $includeAllBranches,
    ) {}

    public function handle(
        OwnerAssistantContextBuilder $contextBuilder,
        OwnerAssistantPromptComposer $promptComposer,
        OwnerAssistantChatHistory $chatHistory,
    ): void {
        if (function_exists('set_time_limit')) {
            @set_time_limit($this->timeout);
        }

        $user = User::query()->find($this->userId);

        if (! $user instanceof User) {
            return;
        }

        $prompt = (string) ($this->payload['prompt'] ?? '');
        $period = (string) ($this->payload['period'] ?? '7d');

        try {
            $this->ensureAgentConversation($user, $prompt);

            $context = $contextBuilder->build(
                user: $user,
                period: $period,
                branchId: $this->branchId,
                includeAllBranches: $this->includeAllBranches,
            );

            $agent = OwnerAssistant::make(user: $user);
            $agent->continue($this->conversationId, as: $user);

            $response = $agent->prompt(
                $promptComposer->compose(
                    question: $prompt,
                    context: $context,
                    responseLanguage: OwnerAssistantLanguage::normalize($this->payload['response_language'] ?? null),
                ),
                timeout: 180,
            );

            $conversationId = $response->conversationId ?? $this->conversationId;
            $message = $response->text;
        } catch (Throwable $exception) {
            $conversationId = $this->conversationId;

            $responseLanguage = OwnerAssistantLanguage::normalize($this->payload['response_language'] ?? null);

            if (OwnerAssistantProviderErrors::isRateLimit($exception)) {
                if (! OwnerAssistantProviderErrors::happenedAfterToolExecution($exception) && $this->attempts() < $this->tries) {
                    $delay = OwnerAssistantProviderErrors::rateLimitReleaseDelay($exception, $this->attempts());

                    $chatHistory->touchPendingExchange(
                        user: $user,
                        requestId: $this->requestId,
                        branchId: $this->branchId,
                        includeAllBranches: $this->includeAllBranches,
                    );

                    Log::warning('Owner assistant provider rate limited; queued prompt will retry.', [
                        'request_id' => $this->requestId,
                        'conversation_id' => $this->conversationId,
                        'attempt' => $this->attempts(),
                        'delay_seconds' => $delay,
                    ]);

                    $this->release($delay);

                    return;
                }

                Log::warning('Owner assistant provider rate limited; completing queued prompt with a visible message.', [
                    'request_id' => $this->requestId,
                    'conversation_id' => $this->conversationId,
                    'attempt' => $this->attempts(),
                    'after_tool_execution' => OwnerAssistantProviderErrors::happenedAfterToolExecution($exception),
                ]);

                $message = OwnerAssistantProviderErrors::rateLimitMessage($responseLanguage, $prompt);
            } else {
                report($exception);

                $message = OwnerAssistantProviderErrors::unavailableMessage($responseLanguage, $prompt);
            }
        }

        $chatHistory->completePendingExchange(
            user: $user,
            conversationId: $conversationId,
            requestId: $this->requestId,
            branchId: $this->branchId,
            includeAllBranches: $this->includeAllBranches,
            period: $period,
            prompt: $prompt,
            response: $message,
        );

        $this->broadcastAssistantResponseSafely(new OwnerAssistantResponseReady(
            userId: (int) $user->id,
            requestId: $this->requestId,
            message: $message,
            conversationId: $conversationId,
        ));
    }

    private function ensureAgentConversation(User $user, string $prompt): void
    {
        $now = now();
        $conversationExists = DB::table('agent_conversations')
            ->where('id', $this->conversationId)
            ->exists();

        if ($conversationExists) {
            DB::table('agent_conversations')
                ->where('id', $this->conversationId)
                ->update(['updated_at' => $now]);

            return;
        }

        DB::table('agent_conversations')->insert([
            'id' => $this->conversationId,
            'user_id' => (int) $user->id,
            'title' => Str::limit($prompt, 100, preserveWords: true),
            'created_at' => $now,
            'updated_at' => $now,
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
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return OwnerAssistantProviderErrors::RATE_LIMIT_BACKOFF_SECONDS;
    }

    public function failed(?Throwable $exception): void
    {
        $user = User::query()->find($this->userId);

        if (! $user instanceof User) {
            return;
        }

        $prompt = (string) ($this->payload['prompt'] ?? '');
        $period = (string) ($this->payload['period'] ?? '7d');
        $responseLanguage = OwnerAssistantLanguage::normalize($this->payload['response_language'] ?? null);
        $message = $exception !== null && OwnerAssistantProviderErrors::isRateLimit($exception)
            ? OwnerAssistantProviderErrors::rateLimitMessage($responseLanguage, $prompt)
            : OwnerAssistantProviderErrors::unavailableMessage($responseLanguage, $prompt);

        app(OwnerAssistantChatHistory::class)->completePendingExchange(
            user: $user,
            conversationId: $this->conversationId,
            requestId: $this->requestId,
            branchId: $this->branchId,
            includeAllBranches: $this->includeAllBranches,
            period: $period,
            prompt: $prompt,
            response: $message,
        );

        $this->broadcastAssistantResponseSafely(new OwnerAssistantResponseReady(
            userId: (int) $user->id,
            requestId: $this->requestId,
            message: $message,
            conversationId: $this->conversationId,
        ));
    }
}
