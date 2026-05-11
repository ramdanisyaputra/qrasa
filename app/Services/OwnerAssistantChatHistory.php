<?php

namespace App\Services;

use App\Models\OwnerAssistantMessage;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class OwnerAssistantChatHistory
{
    public const MESSAGE_LIMIT = 10;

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
     * Load a page of messages for the latest or requested conversation in a dashboard scope.
     *
     * @return array{conversation_id: ?string, messages: array<int, array{id: string, role: string, content: string}>, has_more: bool, next_before_id: ?int}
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

        $messageQuery = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('conversation_id', $conversationId)
            ->whereIn('role', ['user', 'assistant']);

        if ($beforeId !== null) {
            $messageQuery->where('id', '<', $beforeId);
        }

        $records = $messageQuery
            ->latest('id')
            ->limit($limit + 1)
            ->get(['id', 'role', 'content']);

        $hasMore = $records->count() > $limit;
        $pageRecords = $records->take($limit);
        $nextBeforeId = $hasMore ? (int) $pageRecords->last()?->id : null;
        $messages = $pageRecords
            ->reverse()
            ->values()
            ->map(fn (OwnerAssistantMessage $message): array => [
                'id' => 'history-'.$message->id,
                'role' => $message->role,
                'content' => $message->content,
            ])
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
        $message = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('request_id', $requestId)
            ->where('role', 'assistant')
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
