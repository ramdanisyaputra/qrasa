<?php

namespace App\Enums;

enum PromoCampaignType: string
{
    case Voucher = 'voucher';
    case BundlePrice = 'bundle_price';
    case BuyXGetY = 'buy_x_get_y';
    case RepeatVisit = 'repeat_visit';

    /**
     * Get a user-facing label for the campaign type.
     */
    public function label(): string
    {
        return match ($this) {
            self::Voucher => 'Manual Voucher',
            self::BundlePrice => 'Bundle / Combo',
            self::BuyXGetY => 'Buy X Get Y',
            self::RepeatVisit => 'Repeat Order',
        };
    }

    /**
     * Determine whether the promo is applied automatically.
     */
    public function isAutoApplied(): bool
    {
        return $this !== self::Voucher;
    }
}
