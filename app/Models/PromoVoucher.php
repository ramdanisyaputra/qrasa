<?php

namespace App\Models;

use App\Enums\PromoCampaignType;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PromoVoucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'branch_id',
        'code',
        'name',
        'description',
        'campaign_type',
        'type',
        'discount_value',
        'max_discount_amount',
        'min_order_amount',
        'usage_limit',
        'usage_count',
        'per_customer_limit',
        'valid_from',
        'valid_until',
        'channel_scopes',
        'trigger_config',
        'reward_config',
        'priority',
        'is_active',
    ];

    protected $casts = [
        'campaign_type' => PromoCampaignType::class,
        'discount_value' => 'decimal:2',
        'max_discount_amount' => 'decimal:2',
        'min_order_amount' => 'decimal:2',
        'valid_from' => 'datetime',
        'valid_until' => 'datetime',
        'channel_scopes' => 'array',
        'trigger_config' => 'array',
        'reward_config' => 'array',
        'priority' => 'integer',
        'is_active' => 'boolean',
    ];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * Check if promo is valid at given time and for given order.
     */
    public function isValid(?CarbonInterface $checkedAt = null): bool
    {
        if (! $this->is_active) {
            return false;
        }

        $now = $checkedAt ?? now();
        if ($this->valid_from !== null && $now->isBefore($this->valid_from)) {
            return false;
        }

        if ($this->valid_until !== null && $now->isAfter($this->valid_until)) {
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
    public function calculateDiscount(float $subtotal): float
    {
        if ($this->type === 'nominal') {
            return min((float) $this->discount_value, $subtotal);
        }

        $discountAmount = round($subtotal * ((float) $this->discount_value / 100), 2);

        if ($this->max_discount_amount !== null) {
            $discountAmount = min($discountAmount, (float) $this->max_discount_amount);
        }

        return min($discountAmount, $subtotal);
    }

    /**
     * Check if order amount qualifies.
     */
    public function qualifiesForDiscount(float $subtotal): bool
    {
        return $subtotal >= (float) $this->min_order_amount;
    }

    public function supportsOrderSource(?string $orderSource): bool
    {
        $scopes = collect($this->channel_scopes ?? [])
            ->filter(fn ($scope): bool => is_string($scope) && $scope !== '')
            ->values();

        if ($scopes->isEmpty()) {
            return true;
        }

        return $orderSource !== null && $scopes->contains($orderSource);
    }
}
