<?php

namespace App\Http\Requests\Payments;

use App\Models\Team;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePaymentRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();
        $team = $this->route('current_team');

        return $user !== null && $team instanceof Team && $user->belongsToTeam($team);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Team|null $team */
        $team = $this->route('current_team');

        return [
            'order_id' => [
                'required',
                'integer',
                Rule::exists('orders', 'id')
                    ->where(fn ($query) => $query->where('team_id', $team?->id)),
            ],
            'method' => ['required', 'string', Rule::in(['cash', 'manual_transfer', 'qris', 'card', 'ewallet'])],
            'provider' => ['nullable', 'string', 'max:100'],
            'status' => ['required', 'string', Rule::in(['pending', 'paid', 'failed', 'refunded'])],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:999999999.99'],
            'reference' => ['nullable', 'string', 'max:120'],
            'meta' => ['nullable', 'array'],
            'meta.notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
