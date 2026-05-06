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
     * Load the most recent messages for the latest conversation in a dashboard scope.
     *
     * @return array{conversation_id: ?string, messages: array<int, array{id: string, role: string, content: string}>}
     */
    public function latestForScope(
        User $user,
        ?int $branchId,
        bool $includeAllBranches,
        int $limit = self::MESSAGE_LIMIT,
    ): array {
        $scopeQuery = $this->scopeQuery($user, $branchId, $includeAllBranches);
        $conversationId = (clone $scopeQuery)
            ->whereNotNull('conversation_id')
            ->latest('id')
            ->value('conversation_id');

        if ($conversationId === null) {
            return [
                'conversation_id' => null,
                'messages' => [],
            ];
        }

        $messages = $this->scopeQuery($user, $branchId, $includeAllBranches)
            ->where('conversation_id', $conversationId)
            ->whereIn('role', ['user', 'assistant'])
            ->latest('id')
            ->limit($limit)
            ->get(['id', 'role', 'content'])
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
