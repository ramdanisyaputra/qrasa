<?php

namespace App\Http\Requests\Users;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserPermissionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'branch_role_id' => ['nullable', 'integer', 'exists:branch_roles,id'],
            'additional_permissions' => ['nullable', 'array'],
            'additional_permissions.*' => ['integer', 'exists:permissions,id'],
        ];
    }
}
