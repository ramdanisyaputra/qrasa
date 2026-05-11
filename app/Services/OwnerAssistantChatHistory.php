<?php

namespace App\Services;

use App\Models\OwnerAssistantMessage;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class OwnerAssistantChatHistory
{
    public const MESSAGE_LIMIT = 10;

    public const PENDING_RESPONSE_STALE_MINUTES = 15;

    private const EXPIRED_PENDING_RESPONSE = 'The AI assistant did not finish this request. Please send it again when you are ready.';

    /**
     * Store the user prompt and assistant response shown in the dashboard chat.
     */
    public function storeExchange(
        User $user,
        string $conversationId,
        ?string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
        string $period,
        string $prompt,
        string $response,
    ): void {
        $scopeBranchId = $includeAllBranches ? null : $branchId;
        $timestamp = now();

        OwnerAssistantMessage::query()->insert([
            [
                'user_id' => $user->id,
                'branch_id' => $scopeBranchId,
                'conversation_id' => $conversationId,
                'request_id' => $requestId,
                'include_all_branches' => $includeAllBranches,
                'period' => $period,
                'role' => 'user',
                'content' => $prompt,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ],
            [
                'user_id' => $user->id,
                'branch_id' => $scopeBranchId,
                'conversation_id' => $conversationId,
                'request_id' => $requestId,
                'include_all_branches' => $includeAllBranches,
                'period' => $period,
                'role' => 'assistant',
                'content' => $response,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ],
        ]);
    }

    /**
     * Store a visible queued prompt with an empty assistant placeholder.
     */
    public function storePendingExchange(
        User $user,
        string $conversationId,
        string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
        string $period,
        string $prompt,
    ): void {
        $scopeBranchId = $includeAllBranches ? null : $branchId;
        $timestamp = now();

        DB::transaction(function () use ($user, $conversationId, $requestId, $scopeBranchId, $includeAllBranches, $period, $prompt, $timestamp): void {
            $exists = OwnerAssistantMessage::query()
                ->where('user_id', $user->id)
                ->where('request_id', $requestId)
                ->whereIn('role', ['user', 'assistant'])
                ->exists();

            if ($exists) {
                return;
            }

            OwnerAssistantMessage::query()->insert([
                [
                    'user_id' => $user->id,
                    'branch_id' => $scopeBranchId,
                    'conversation_id' => $conversationId,
                    'request_id' => $requestId,
                    'include_all_branches' => $includeAllBranches,
                    'period' => $period,
                    'role' => 'user',
                    'content' => $prompt,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ],
                [
                    'user_id' => $user->id,
                    'branch_id' => $scopeBranchId,
                    'conversation_id' => $conversationId,
                    'request_id' => $requestId,
                    'include_all_branches' => $includeAllBranches,
                    'period' => $period,
                    'role' => 'assistant',
                    'content' => '',
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ],
            ]);
        });
    }

    /**
     * Fill the assistant placeholder for a queued prompt, falling back to a normal exchange if needed.
     */
    public function completePendingExchange(
        User $user,
        string $conversationId,
        string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
        string $period,
        string $prompt,
        string $response,
    ): void {
        $scopeBranchId = $includeAllBranches ? null : $branchId;
        $timestamp = now();

        $updated = OwnerAssistantMessage::query()
            ->where('user_id', $user->id)
            ->where('branch_id', $scopeBranchId)
            ->where('include_all_branches', $includeAllBranches)
            ->where('request_id', $requestId)
            ->where('role', 'assistant')
            ->update([
                'conversation_id' => $conversationId,
                'period' => $period,
                'content' => $response,
                'updated_at' => $timestamp,
            ]);

        if ($updated > 0) {
            return;
        }

        $this->storeExchange(
            user: $user,
            conversationId: $conversationId,
            requestId: $requestId,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            period: $period,
            prompt: $prompt,
            response: $response,
        );
    }

    public function touchPendingExchange(
        User $user,
        string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
    ): void {
        $scopeBranchId = $includeAllBranches ? null : $branchId;

        OwnerAssistantMessage::query()
            ->where('user_id', $user->id)
            ->where('branch_id', $scopeBranchId)
            ->where('include_all_branches', $includeAllBranches)
            ->where('request_id', $requestId)
            ->where('role', 'assistant')
            ->where('content', '')
            ->update(['updated_at' => now()]);
    }

    public function expireStalePendingResponses(
        User $user,
        ?int $branchId,
        bool $includeAllBranches,
        ?string $conversationId = null,
        ?string $requestId = null,
        ?string $message = null,
    ): int {
        $query = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('role', 'assistant')
            ->where('content', '')
            ->where('updated_at', '<', now()->subMinutes(self::PENDING_RESPONSE_STALE_MINUTES));

        if ($conversationId !== null) {
            $query->where('conversation_id', $conversationId);
        }

        if ($requestId !== null) {
            $query->where('request_id', $requestId);
        }

        return $query->update([
            'content' => $message ?? self::EXPIRED_PENDING_RESPONSE,
            'updated_at' => now(),
        ]);
    }

    /**
     * Load a page of messages for the latest or requested conversation in a dashboard scope.
     *
     * @return array{conversation_id: ?string, messages: array<int, array{id: string, role: string, content: string, pending?: bool, streaming?: bool, progressStep?: string, requestId?: string|null}>, has_more: bool, next_before_id: ?int}
     */
    public function latestForScope(
        User $user,
        ?int $branchId,
        bool $includeAllBranches,
        int $limit = self::MESSAGE_LIMIT,
        ?string $conversationId = null,
        ?int $beforeId = null,
    ): array {
        $scopeQuery = $this->scopeQuery($user, $branchId, $includeAllBranches);
        $limit = max(1, min($limit, 50));
        $conversationId ??= (clone $scopeQuery)
            ->whereNotNull('conversation_id')
            ->latest('id')
            ->value('conversation_id');

        if ($conversationId === null) {
            return [
                'conversation_id' => null,
                'messages' => [],
                'has_more' => false,
                'next_before_id' => null,
            ];
        }

        $this->expireStalePendingResponses(
            user: $user,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            conversationId: $conversationId,
        );

        $messageQuery = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('conversation_id', $conversationId)
            ->whereIn('role', ['user', 'assistant']);

        if ($beforeId !== null) {
            $messageQuery->where('id', '<', $beforeId);
        }

        $records = $messageQuery
            ->latest('id')
            ->limit($limit + 1)
            ->get(['id', 'role', 'content', 'request_id']);

        $hasMore = $records->count() > $limit;
        $pageRecords = $records->take($limit);
        $nextBeforeId = $hasMore ? (int) $pageRecords->last()?->id : null;
        $messages = $pageRecords
            ->reverse()
            ->values()
            ->map(function (OwnerAssistantMessage $message): array {
                $isPendingAssistant = $message->role === 'assistant' && $message->content === '';
                $payload = [
                    'id' => 'history-'.$message->id,
                    'role' => $message->role,
                    'content' => $message->content,
                ];

                if ($isPendingAssistant) {
                    $payload['pending'] = true;
                    $payload['streaming'] = true;
                    $payload['progressStep'] = 'processing';
                    $payload['requestId'] = $message->request_id;
                }

                return $payload;
            })
            ->all();

        return [
            'conversation_id' => $conversationId,
            'messages' => $messages,
            'has_more' => $hasMore,
            'next_before_id' => $nextBeforeId,
        ];
    }

    /**
     * Return recent user prompts from the same scoped conversation.
     *
     * @return array<int, string>
     */
    public function latestUserPromptsForConversation(
        User $user,
        string $conversationId,
        ?int $branchId,
        bool $includeAllBranches,
        int $limit = 4,
    ): array {
        return $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('conversation_id', $conversationId)
            ->where('role', 'user')
            ->latest('id')
            ->limit($limit)
            ->pluck('content')
            ->reverse()
            ->values()
            ->all();
    }

    /**
     * Return recent completed assistant replies from a scoped conversation.
     *
     * @return array<int, array{content: string, conversation_id: ?string, created_at: mixed}>
     */
    public function latestAssistantRepliesForConversation(
        User $user,
        ?string $conversationId,
        ?int $branchId,
        bool $includeAllBranches,
        int $limit = 8,
    ): array {
        $query = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('role', 'assistant')
            ->where('content', '!=', '');

        if ($conversationId !== null) {
            $query->where('conversation_id', $conversationId);
        }

        return $query
            ->latest('id')
            ->limit(max(1, min($limit, 20)))
            ->get(['content', 'conversation_id', 'created_at'])
            ->map(fn (OwnerAssistantMessage $message): array => [
                'content' => $message->content,
                'conversation_id' => $message->conversation_id,
                'created_at' => $message->created_at,
            ])
            ->all();
    }

    public function hasPendingAssistantResponse(
        User $user,
        ?int $branchId,
        bool $includeAllBranches,
        ?string $conversationId = null,
    ): bool {
        $this->expireStalePendingResponses(
            user: $user,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            conversationId: $conversationId,
        );

        $query = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('role', 'assistant')
            ->where('content', '');

        if ($conversationId !== null) {
            $query->where('conversation_id', $conversationId);
        }

        return $query->exists();
    }

    /**
     * Return the assistant response for a queued request in the same dashboard scope.
     *
     * @return array{request_id: string, conversation_id: ?string, message: string, generated_at: ?string}|null
     */
    public function assistantResponseForRequest(
        User $user,
        string $requestId,
        ?int $branchId,
        bool $includeAllBranches,
    ): ?array {
        $this->expireStalePendingResponses(
            user: $user,
            branchId: $branchId,
            includeAllBranches: $includeAllBranches,
            requestId: $requestId,
        );

        $message = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('request_id', $requestId)
            ->where('role', 'assistant')
            ->where('content', '!=', '')
            ->latest('id')
            ->first(['request_id', 'conversation_id', 'content', 'created_at']);

        if (! $message instanceof OwnerAssistantMessage) {
            return null;
        }

        return [
            'request_id' => (string) $message->request_id,
            'conversation_id' => $message->conversation_id,
            'message' => $message->content,
            'generated_at' => $message->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return Builder<OwnerAssistantMessage>
     */
    private function scopeQuery(User $user, ?int $branchId, bool $includeAllBranches): Builder
    {
        $query = OwnerAssistantMessage::query()
            ->where('user_id', $user->id)
            ->where('include_all_branches', $includeAllBranches);

        if ($includeAllBranches || $branchId === null) {
            return $query->whereNull('branch_id');
        }

        return $query->where('branch_id', $branchId);
    }
}
