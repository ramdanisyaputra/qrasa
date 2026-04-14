<?php

namespace App\Http\Requests\Users;

use Illuminate\Foundation\Http\FormRequest;

class InviteUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // Either user_id for existing user OR email+name+password for new user
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'email' => ['required_without:user_id', 'nullable', 'email', 'unique:users,email'],
            'name' => ['required_without:user_id', 'nullable', 'string', 'max:255'],
            'password' => ['required_without:user_id', 'nullable', 'string', 'min:8', 'confirmed'],
            'branch_role_id' => ['nullable', 'integer', 'exists:branch_roles,id'],
            'additional_permissions' => ['nullable', 'array'],
            'additional_permissions.*' => ['integer', 'exists:permissions,id'],
        ];
    }
}
