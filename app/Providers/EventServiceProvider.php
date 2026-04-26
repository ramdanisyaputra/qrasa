<?php

namespace App\Providers;

use App\Events\LowStockDetected;
use App\Events\OrderStatusUpdated;
use App\Listeners\DeductInventoryOnOrderCompleted;
use App\Listeners\SendLowStockAlert;
use Illuminate\Foundation\Support\Providers\EventServiceProvider as ServiceProvider;

class EventServiceProvider extends ServiceProvider
{
    /**
     * The event to listener mappings for the application.
     *
     * @var array<class-string, array<int, class-string>>
     */
    protected $listen = [
        OrderStatusUpdated::class => [
            DeductInventoryOnOrderCompleted::class,
        ],
        LowStockDetected::class => [
            SendLowStockAlert::class,
        ],
    ];
}
