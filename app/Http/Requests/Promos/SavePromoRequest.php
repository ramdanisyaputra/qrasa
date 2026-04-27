<?php

namespace App\Http\Requests\Promos;

use App\Enums\OrderSource;
use App\Enums\PromoCampaignType;
use App\Models\Branch;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SavePromoRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $campaignType = $this->input('campaign_type', PromoCampaignType::Voucher->value);

        $this->merge([
            'campaign_type' => $campaignType,
            'code' => is_string($this->input('code')) ? strtoupper((string) $this->input('code')) : null,
            'channel_scopes' => collect($this->input('channel_scopes', []))
                ->filter(fn ($value): bool => is_string($value) && $value !== '')
                ->values()
                ->all(),
            'required_items' => collect($this->input('required_items', []))
                ->map(fn ($item): array => [
                    'menu_item_id' => data_get($item, 'menu_item_id'),
                    'quantity' => data_get($item, 'quantity'),
                ])
                ->values()
                ->all(),
            'discount_value' => $this->normalizeLocalizedNumber($this->input('discount_value')),
            'max_discount_amount' => $this->normalizeLocalizedNumber($this->input('max_discount_amount')),
            'min_order_amount' => $this->normalizeLocalizedNumber($this->input('min_order_amount')),
            'bundle_price' => $this->normalizeLocalizedNumber($this->input('bundle_price')),
            'reward_discount_percent' => $this->normalizeLocalizedNumber($this->input('reward_discount_percent')),
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $promoId = $this->route('promo')?->id;
        $branchId = (int) $this->input('branch_id');
        $ownerUserId = (int) Branch::query()->whereKey($branchId)->value('user_id');
        $campaignType = PromoCampaignType::tryFrom((string) $this->input('campaign_type')) ?? PromoCampaignType::Voucher;

        return [
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'campaign_type' => ['required', Rule::enum(PromoCampaignType::class)],
            'code' => [
                Rule::requiredIf($campaignType === PromoCampaignType::Voucher),
                'nullable',
                'string',
                'max:50',
                'alpha_num',
                Rule::unique('promo_vouchers', 'code')
                    ->where('user_id', $ownerUserId)
                    ->ignore($promoId),
            ],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'channel_scopes' => ['nullable', 'array', 'min:1'],
            'channel_scopes.*' => ['required', Rule::enum(OrderSource::class)],
            'type' => [
                Rule::requiredIf(in_array($campaignType, [PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit], true)),
                'nullable',
                Rule::in(['nominal', 'percent']),
            ],
            'discount_value' => [
                Rule::requiredIf(in_array($campaignType, [PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit], true)),
                'nullable',
                'numeric',
                'min:0',
                'max:999999.99',
            ],
            'max_discount_amount' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'usage_limit' => ['nullable', 'integer', 'min:1', 'max:999999'],
            'per_customer_limit' => ['nullable', 'integer', 'min:1', 'max:999'],
            'valid_from' => ['required', 'date'],
            'valid_until' => ['required', 'date', 'after:valid_from'],
            'priority' => ['nullable', 'integer', 'min:1', 'max:999'],
            'is_active' => ['nullable', 'boolean'],
            'required_items' => [
                Rule::requiredIf(in_array($campaignType, [PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY], true)),
                'nullable',
                'array',
                'min:1',
                'max:10',
            ],
            'required_items.*.menu_item_id' => [
                Rule::requiredIf(in_array($campaignType, [PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY], true)),
                'nullable',
                'integer',
                Rule::exists('menu_items', 'id')
                    ->where(fn ($query) => $query->where('branch_id', $branchId)),
            ],
            'required_items.*.quantity' => [
                Rule::requiredIf(in_array($campaignType, [PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY], true)),
                'nullable',
                'integer',
                'min:1',
                'max:99',
            ],
            'bundle_price' => [
                Rule::requiredIf($campaignType === PromoCampaignType::BundlePrice),
                'nullable',
                'numeric',
                'min:0',
                'max:999999.99',
            ],
            'reward_menu_item_id' => [
                Rule::requiredIf($campaignType === PromoCampaignType::BuyXGetY),
                'nullable',
                'integer',
                Rule::exists('menu_items', 'id')
                    ->where(fn ($query) => $query->where('branch_id', $branchId)),
            ],
            'reward_quantity' => [
                Rule::requiredIf($campaignType === PromoCampaignType::BuyXGetY),
                'nullable',
                'integer',
                'min:1',
                'max:99',
            ],
            'reward_discount_percent' => [
                Rule::requiredIf($campaignType === PromoCampaignType::BuyXGetY),
                'nullable',
                'numeric',
                'min:1',
                'max:100',
            ],
            'required_completed_orders' => [
                Rule::requiredIf($campaignType === PromoCampaignType::RepeatVisit),
                'nullable',
                'integer',
                'min:1',
                'max:999',
            ],
            'lookback_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
        ];
    }

    private function normalizeLocalizedNumber(mixed $value): mixed
    {
        if (! is_string($value)) {
            return $value;
        }

        $normalizedValue = trim(str_ireplace('rp', '', $value));

        if ($normalizedValue === '') {
            return null;
        }

        $normalizedValue = preg_replace('/\s+/', '', $normalizedValue) ?? $normalizedValue;

        if (preg_match('/^\d{1,3}(\.\d{3})+(,\d+)?$/', $normalizedValue) === 1) {
            return str_replace(',', '.', str_replace('.', '', $normalizedValue));
        }

        if (preg_match('/^\d{1,3}(,\d{3})+(\.\d+)?$/', $normalizedValue) === 1) {
            return str_replace(',', '', $normalizedValue);
        }

        if (str_contains($normalizedValue, ',') && ! str_contains($normalizedValue, '.')) {
            return str_replace(',', '.', $normalizedValue);
        }

        return $normalizedValue;
    }
}
