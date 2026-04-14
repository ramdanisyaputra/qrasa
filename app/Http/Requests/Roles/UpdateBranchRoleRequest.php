<?php

namespace App\Http\Requests\Roles;

use App\Models\Branch;
use App\Models\BranchRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateBranchRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $branch = $this->route('branch');
        $branchRole = $this->route('branchRole');

        $branchId = $branch instanceof Branch ? $branch->id : null;
        $branchRoleId = $branchRole instanceof BranchRole ? $branchRole->id : null;

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('branch_roles', 'name')
                    ->where(fn ($query) => $query->where('branch_id', $branchId))
                    ->ignore($branchRoleId),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'permission_ids' => ['nullable', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ];
    }
}
