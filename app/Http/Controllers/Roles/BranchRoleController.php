<?php

namespace App\Http\Controllers\Roles;

use App\Http\Controllers\Controller;
use App\Http\Requests\Roles\StoreBranchRoleRequest;
use App\Http\Requests\Roles\UpdateBranchRoleRequest;
use App\Models\Branch;
use App\Models\BranchRole;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;

class BranchRoleController extends Controller
{
    use AuthorizesRequests;

    /**
     * Store a branch-scoped role with permissions.
     */
    public function store(Branch $branch, StoreBranchRoleRequest $request): RedirectResponse
    {
        $this->authorize('manageMembers', $branch);

        $validated = $request->validated();

        $role = $branch->roles()->create([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
        ]);

        $role->permissions()->sync($validated['permission_ids'] ?? []);

        return redirect()
            ->back()
            ->with('success', "Role '{$role->name}' created for {$branch->name}.");
    }

    /**
     * Update a branch-scoped role with permissions.
     */
    public function update(Branch $branch, BranchRole $branchRole, UpdateBranchRoleRequest $request): RedirectResponse
    {
        $this->authorize('manageMembers', $branch);

        if ((int) $branchRole->branch_id !== (int) $branch->id) {
            abort(404);
        }

        $validated = $request->validated();

        $branchRole->update([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
        ]);

        $branchRole->permissions()->sync($validated['permission_ids'] ?? []);

        return redirect()
            ->back()
            ->with('success', "Role '{$branchRole->name}' updated.");
    }

    /**
     * Delete a branch-scoped role.
     */
    public function destroy(Branch $branch, BranchRole $branchRole): RedirectResponse
    {
        $this->authorize('manageMembers', $branch);

        if ((int) $branchRole->branch_id !== (int) $branch->id) {
            abort(404);
        }

        $name = $branchRole->name;

        $branch->memberships()
            ->where('branch_role_id', $branchRole->id)
            ->update(['branch_role_id' => null]);

        $branchRole->delete();

        return redirect()
            ->back()
            ->with('success', "Role '{$name}' deleted.");
    }
}
