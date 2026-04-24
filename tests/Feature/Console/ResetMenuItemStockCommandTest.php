<?php

use App\Enums\StockResetFrequency;
use App\Models\MenuItem;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('stock reset command updates due menu items by configured frequency', function () {
    $dailyDueItem = MenuItem::factory()->create([
        'track_inventory' => true,
        'stock_quantity' => 0,
        'is_available' => false,
        'stock_reset_frequency' => StockResetFrequency::Daily->value,
        'stock_reset_quantity' => 18,
        'last_stock_reset_at' => now()->subDay(),
    ]);

    $weeklyNotDueItem = MenuItem::factory()->create([
        'track_inventory' => true,
        'stock_quantity' => 2,
        'is_available' => true,
        'stock_reset_frequency' => StockResetFrequency::Weekly->value,
        'stock_reset_quantity' => 25,
        'last_stock_reset_at' => now()->subDays(3),
    ]);

    $monthlyDueItem = MenuItem::factory()->create([
        'track_inventory' => true,
        'stock_quantity' => 1,
        'is_available' => true,
        'stock_reset_frequency' => StockResetFrequency::Monthly->value,
        'stock_reset_quantity' => 40,
        'last_stock_reset_at' => now()->subDays(32),
    ]);

    $notTrackedItem = MenuItem::factory()->create([
        'track_inventory' => false,
        'stock_quantity' => null,
        'stock_reset_frequency' => StockResetFrequency::Daily->value,
        'stock_reset_quantity' => 10,
        'last_stock_reset_at' => now()->subDay(),
    ]);

    $this->artisan('stock:reset-menu-items')
        ->assertSuccessful();

    expect((int) ($dailyDueItem->fresh()?->stock_quantity ?? 0))->toBe(18);
    expect((bool) $dailyDueItem->fresh()?->is_available)->toBeTrue();

    expect((int) ($weeklyNotDueItem->fresh()?->stock_quantity ?? 0))->toBe(2);

    expect((int) ($monthlyDueItem->fresh()?->stock_quantity ?? 0))->toBe(40);
    expect((bool) $monthlyDueItem->fresh()?->is_available)->toBeTrue();

    expect($notTrackedItem->fresh()?->stock_quantity)->toBeNull();
});
