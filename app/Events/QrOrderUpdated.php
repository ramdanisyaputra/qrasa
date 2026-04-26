<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class QrOrderUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public string $orderPublicToken,
        public string $tableToken,
        public string $reason = 'updated',
    ) {}

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new Channel("qr-orders.{$this->tableToken}.{$this->orderPublicToken}"),
        ];
    }

    /**
     * The event's broadcast name.
     */
    public function broadcastAs(): string
    {
        return 'qr-order.updated';
    }

    /**
     * The data to broadcast.
     *
     * @return array<string, int|string>
     */
    public function broadcastWith(): array
    {
        return [
            'order_public_token' => $this->orderPublicToken,
            'reason' => $this->reason,
            'updated_at' => now()->toIso8601String(),
        ];
    }
}
