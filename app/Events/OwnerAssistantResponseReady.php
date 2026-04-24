<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OwnerAssistantResponseReady implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public int $userId,
        public string $requestId,
        public string $message,
        public ?string $conversationId = null,
    ) {}

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [new PrivateChannel('users.'.$this->userId)];
    }

    /**
     * The event's broadcast name.
     */
    public function broadcastAs(): string
    {
        return 'assistant.response';
    }

    /**
     * The data to broadcast.
     *
     * @return array<string, string|null>
     */
    public function broadcastWith(): array
    {
        return [
            'request_id' => $this->requestId,
            'message' => $this->message,
            'conversation_id' => $this->conversationId,
            'generated_at' => now()->toIso8601String(),
        ];
    }
}
