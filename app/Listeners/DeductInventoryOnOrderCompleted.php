<?php

namespace App\Listeners;

use App\Enums\OrderStatus;
use App\Events\OrderStatusUpdated;
use App\Services\InventoryLedgerService;

class DeductInventoryOnOrderCompleted
{
    public function __construct(
        private readonly InventoryLedgerService $inventoryLedgerService,
    ) {}

    /**
     * Deduct ingredient stock when an order reaches the completed state.
     */
    public function handle(OrderStatusUpdated $event): void
    {
        if ($event->newStatus !== OrderStatus::Completed) {
            return;
        }

        $this->inventoryLedgerService->recordOrderDeduction($event->order);
    }
}
