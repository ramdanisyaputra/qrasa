<?php

namespace App\Console\Commands;

use App\Enums\StockResetFrequency;
use App\Models\MenuItem;
use Carbon\CarbonInterface;
use Illuminate\Console\Command;

class ResetMenuItemStockCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'stock:reset-menu-items';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Reset menu item stock based on configured reset frequency.';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $now = now();
        $resetCount = 0;

        MenuItem::query()
            ->where('track_inventory', true)
            ->whereNotNull('stock_reset_frequency')
            ->whereNotNull('stock_reset_quantity')
            ->orderBy('id')
            ->chunkById(200, function ($menuItems) use (&$resetCount, $now): void {
                foreach ($menuItems as $menuItem) {
                    if (! $this->shouldResetNow($menuItem, $now)) {
                        continue;
                    }

                    $resetQuantity = (int) ($menuItem->stock_reset_quantity ?? 0);

                    $menuItem->update([
                        'stock_quantity' => $resetQuantity,
                        'is_available' => $resetQuantity > 0,
                        'last_stock_reset_at' => $now,
                    ]);

                    $resetCount++;
                }
            });

        $this->info("Menu stock reset completed. Updated {$resetCount} item(s).");

        return self::SUCCESS;
    }

    /**
     * Determine whether stock should be reset right now for the given item.
     */
    private function shouldResetNow(MenuItem $menuItem, CarbonInterface $now): bool
    {
        $frequency = StockResetFrequency::tryFrom((string) $menuItem->stock_reset_frequency);

        if ($frequency === null) {
            return false;
        }

        $lastResetAt = $menuItem->last_stock_reset_at;

        return match ($frequency) {
            StockResetFrequency::Daily => $lastResetAt === null || ! $lastResetAt->isSameDay($now),
            StockResetFrequency::Weekly => $lastResetAt === null || $lastResetAt->copy()->addWeek()->lte($now),
            StockResetFrequency::Monthly => $lastResetAt === null || $lastResetAt->copy()->addMonth()->lte($now),
        };
    }
}
