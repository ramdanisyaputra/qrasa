<?php

namespace App\Models;

use App\Enums\OrderSource;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

#[Fillable([
    'branch_id',
    'dining_table_id',
    'order_number',
    'public_token',
    'channel',
    'order_source',
    'customer_name',
    'customer_phone',
    'customer_phone_normalized',
    'notes',
    'status',
    'subtotal',
    'tax_amount',
    'service_amount',
    'discount_amount',
    'promo_voucher_id',
    'applied_promo_code',
    'applied_promo_name',
    'applied_promo_campaign_type',
    'applied_promo_summary',
    'applied_promo_snapshot',
    'total_amount',
    'placed_at',
    'paid_at',
    'ingredient_inventory_deducted_at',
])]
class Order extends Model
{
    protected static function booted(): void
    {
        static::creating(function (self $order): void {
            if (blank($order->public_token)) {
                $order->public_token = self::generatePublicToken();
            }

            if (blank($order->order_source)) {
                $order->order_source = self::resolveDefaultOrderSource($order->channel);
            }
        });
    }

    private static function generatePublicToken(): string
    {
        do {
            $token = Str::lower(Str::random(40));
        } while (self::query()->where('public_token', $token)->exists());

        return $token;
    }

    private static function resolveDefaultOrderSource(?string $channel): string
    {
        return match ($channel) {
            'qr' => OrderSource::QrMenu->value,
            'cashier' => OrderSource::Manual->value,
            default => filled($channel) ? (string) $channel : OrderSource::Manual->value,
        };
    }

    /**
     * Get the branch where the order was placed.
     *
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * Get the dining table related to the order.
     *
     * @return BelongsTo<DiningTable, $this>
     */
    public function diningTable(): BelongsTo
    {
        return $this->belongsTo(DiningTable::class);
    }

    /**
     * Get the promo applied to the order, when available.
     *
     * @return BelongsTo<PromoVoucher, $this>
     */
    public function promoVoucher(): BelongsTo
    {
        return $this->belongsTo(PromoVoucher::class);
    }

    /**
     * Get all order items for this order.
     *
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * Get all payment records for this order.
     *
     * @return HasMany<Payment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Get all status transition logs for this order.
     *
     * @return HasMany<OrderStatusLog, $this>
     */
    public function statusLogs(): HasMany
    {
        return $this->hasMany(OrderStatusLog::class)->orderBy('changed_at');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'order_source' => OrderSource::class,
            'subtotal' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'service_amount' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'applied_promo_snapshot' => 'array',
            'total_amount' => 'decimal:2',
            'placed_at' => 'datetime',
            'paid_at' => 'datetime',
            'ingredient_inventory_deducted_at' => 'datetime',
        ];
    }
}
