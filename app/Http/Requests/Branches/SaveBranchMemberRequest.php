<?php

namespace App\Http\Requests\Branches;

use App\Enums\BranchRole;
use App\Models\Team;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveBranchMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        $team = $this->route('team');

        return $team instanceof Team && $this->user()?->belongsToTeam($team) ?? false;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $team = $this->route('team');

        return [
            'user_id' => [
                'required',
                'integer',
                Rule::exists('team_members', 'user_id')->where('team_id', $team?->id),
            ],
            'role' => ['required', 'string', Rule::in(array_column(BranchRole::assignable(), 'value'))],
        ];
    }
}
