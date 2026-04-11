<?php

namespace App\Http\Requests\Menu;

use App\Models\MenuItem;
use App\Models\Team;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveMenuItemRequest extends FormRequest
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
        /** @var MenuItem|null $menuItem */
        $menuItem = $this->route('menu_item');

        return [
            'branch_id' => [
                'required',
                'integer',
                Rule::exists('branches', 'id')->where(fn ($query) => $query->where('team_id', $team?->id)),
            ],
            'menu_category_id' => [
                'required',
                'integer',
                Rule::exists('menu_categories', 'id')
                    ->where(fn ($query) => $query->where('branch_id', (int) $this->input('branch_id'))),
            ],
            'name' => [
                'required',
                'string',
                'max:140',
                Rule::unique('menu_items', 'name')
                    ->where(fn ($query) => $query->where('branch_id', (int) $this->input('branch_id')))
                    ->ignore($menuItem?->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'price' => ['required', 'numeric', 'min:0', 'max:999999999.99'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'is_available' => ['nullable', 'boolean'],
            'track_inventory' => ['nullable', 'boolean'],
            'stock_quantity' => [
                Rule::requiredIf(fn (): bool => $this->boolean('track_inventory')),
                'integer',
                'min:0',
                'max:999999',
            ],
            'customization_options' => ['nullable', 'string', 'max:4000'],
        ];
    }
}
