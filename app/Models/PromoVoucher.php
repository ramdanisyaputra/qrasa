<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PromoVoucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'code',
        'name',
        'description',
        'type',
        'discount_value',
        'max_discount_amount',
        'min_order_amount',
        'usage_limit',
        'usage_count',
        'per_customer_limit',
        'valid_from',
        'valid_until',
        'is_active',
    ];

    protected $casts = [
        'discount_value' => 'decimal:2',
        'max_discount_amount' => 'decimal:2',
        'min_order_amount' => 'decimal:2',
        'valid_from' => 'datetime',
        'valid_until' => 'datetime',
        'is_active' => 'boolean',
    ];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Check if promo is valid at given time and for given order.
     */
    public function isValid(): bool
    {
        if (! $this->is_active) {
            return false;
        }

        $now = now();
        if ($now->isBefore($this->valid_from) || $now->isAfter($this->valid_until)) {
            return false;
        }

        if ($this->usage_limit !== null && $this->usage_count >= $this->usage_limit) {
            return false;
        }

        return true;
    }

    /**
     * Calculate discount amount for given subtotal.
     */
    public function calculateDiscount(int $subtotal): int
    {
        if ($this->type === 'nominal') {
            return min((int) round($this->discount_value * 100), $subtotal);
        }

        // percent type
        $discountAmount = (int) round($subtotal * ($this->discount_value / 100));

        if ($this->max_discount_amount !== null) {
            $discountAmount = min($discountAmount, (int) round($this->max_discount_amount * 100));
        }

        return $discountAmount;
    }

    /**
     * Check if order amount qualifies.
     */
    public function qualifiesForDiscount(int $subtotal): bool
    {
        return $subtotal >= (int) round($this->min_order_amount * 100);
    }
}
