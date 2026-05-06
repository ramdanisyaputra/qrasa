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
        return (string) __('ui.promo_campaign_type.'.$this->value);
    }

    /**
     * Determine whether the promo is applied automatically.
     */
    public function isAutoApplied(): bool
    {
        return $this !== self::Voucher;
    }
}
