<?php

namespace App\Http\Requests\Branches;

use App\Enums\BranchRole;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveBranchMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'user_id' => [
                'required',
                'integer',
                'exists:team_members,user_id',
            ],
            'role' => ['required', 'string', Rule::in(array_column(BranchRole::assignable(), 'value'))],
        ];
    }
}
