<?php

namespace App\Notifications;

use App\Models\Ingredient;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class LowStockAlertNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly Ingredient $ingredient,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $branch = $this->ingredient->branch;

        return [
            'title' => 'Stok bahan baku menipis',
            'message' => sprintf(
                '%s tinggal %s %s dan sudah menyentuh batas minimum.',
                $this->ingredient->name,
                rtrim(rtrim(number_format((float) $this->ingredient->stock_quantity, 3, '.', ''), '0'), '.'),
                $this->ingredient->unit,
            ),
            'ingredient_id' => (int) $this->ingredient->id,
            'ingredient_name' => $this->ingredient->name,
            'branch_id' => $branch?->id,
            'branch_name' => $branch?->name,
            'stock_quantity' => round((float) $this->ingredient->stock_quantity, 3),
            'min_stock_level' => round((float) $this->ingredient->min_stock_level, 3),
            'unit' => $this->ingredient->unit,
        ];
    }
}
