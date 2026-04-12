<?php

namespace App\Services;

use App\Models\PromoVoucher;
use App\Models\User;

class PromoService
{
    /**
     * Validate and apply promo code for checkout context.
     */
    public function validateAndApply(User $user, string $code, int $subtotalCents): ?array
    {
        $promo = PromoVoucher::query()
            ->where('user_id', $user->id)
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
