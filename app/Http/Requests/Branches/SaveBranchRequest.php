<?php

namespace App\Http\Requests\Branches;

use App\Models\Branch;
use App\Models\Team;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveBranchRequest extends FormRequest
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
        /** @var Branch|null $branch */
        $branch = $this->route('branch');

        return [
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('branches', 'name')
                    ->where(fn ($query) => $query->where('team_id', $team?->id))
                    ->ignore($branch?->id),
            ],
            'phone' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string', 'max:500'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
