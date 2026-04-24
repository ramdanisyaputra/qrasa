<?php

namespace App\Events;

use App\Models\Branch;
use App\Models\BranchMembership;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OperationsUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public int $branchId,
        public string $reason = 'updated',
        public ?int $orderId = null,
    ) {}

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        $ownerId = Branch::query()
            ->whereKey($this->branchId)
            ->value('user_id');

        if ($ownerId === null) {
            return [];
        }

        $memberIds = BranchMembership::query()
            ->where('branch_id', $this->branchId)
            ->pluck('user_id');

        return collect([(int) $ownerId])
            ->merge($memberIds->map(fn ($userId): int => (int) $userId))
            ->unique()
            ->values()
            ->map(fn (int $userId): PrivateChannel => new PrivateChannel('users.'.$userId))
            ->all();
    }

    /**
     * The event's broadcast name.
     */
    public function broadcastAs(): string
    {
        return 'operations.updated';
    }

    /**
     * The data to broadcast.
     *
     * @return array<string, int|string|null>
     */
    public function broadcastWith(): array
    {
        return [
            'branch_id' => $this->branchId,
            'order_id' => $this->orderId,
            'reason' => $this->reason,
            'updated_at' => now()->toIso8601String(),
        ];
    }
}
