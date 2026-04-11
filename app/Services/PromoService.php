<?php

namespace App\Services;

use App\Models\PromoVoucher;
use App\Models\Team;

class PromoService
{
    /**
     * Validate and apply promo code for checkout context.
     */
    public function validateAndApply(Team $team, string $code, int $subtotalCents): ?array
    {
        $promo = PromoVoucher::query()
            ->where('team_id', $team->id)
            ->where('code', strtoupper($code))
            ->first();

        if (! $promo) {
            return null; // code not found for this team
        }

        if (! $promo->isValid()) {
            return null; // expired or inactive
        }

        if (! $promo->qualifiesForDiscount($subtotalCents)) {
            return null; // does not meet minimum order
        }

        $discountAmount = $promo->calculateDiscount($subtotalCents);

        return [
            'promo_id' => $promo->id,
            'code' => $promo->code,
            'name' => $promo->name,
            'type' => $promo->type,
            'discount_amount' => $discountAmount,
        ];
    }

    /**
     * Record promo usage after order completion.
     */
    public function recordUsage(PromoVoucher $promo): void
    {
        $promo->increment('usage_count');
    }
}
