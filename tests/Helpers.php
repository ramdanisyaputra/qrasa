<?php

use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Models\Team;

function createOrderForTeam(Team $team, string $status = 'new', ?Branch $branch = null): Order
{
    if (! $branch) {
        $branch = Branch::factory()->create([
            'team_id' => $team->id,
        ]);
    }

    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'occupied',
    ]);

    $order = Order::query()->create([
        'team_id' => $team->id,
        'branch_id' => $branch->id,
        'dining_table_id' => $table->id,
        'order_number' => 'ORD-'.now()->format('Ymd').'-'.str_pad(Order::count() + 1, 4, '0', STR_PAD_LEFT),
        'channel' => 'qr',
        'customer_name' => 'Guest',
        'notes' => 'Tanpa bawang',
        'status' => $status,
        'subtotal' => 50000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 50000,
        'placed_at' => now(),
    ]);

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => null,
        'item_name' => 'Nasi Goreng',
        'quantity' => 1,
        'unit_price' => 50000,
        'line_subtotal' => 50000,
        'notes' => null,
    ]);

    OrderStatusLog::query()->create([
        'order_id' => $order->id,
        'from_status' => null,
        'to_status' => $status,
        'changed_by_user_id' => null,
        'changed_at' => now(),
    ]);

    return $order->refresh();
}
