<?php

namespace App\Http\Controllers\Users;

use App\Http\Controllers\Controller;
use App\Http\Requests\Users\InviteUserRequest;
use App\Http\Requests\Users\UpdateUserPermissionsRequest;
use App\Models\Branch;
use App\Models\BranchMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;

class BranchUserController extends Controller
{
    use AuthorizesRequests;

    /**
     * Display a listing of branch users with permissions.
     */
    public function index(Branch $branch): Response
    {
        $this->authorize('manageMembers', $branch);

        // Keep permissions aligned with actual app modules shown in sidebar and operational pages.
        $permissionCatalog = [
            'manage-branches',
            'view-branches',
            'manage-members',
            'view-members',
            'manage-menu',
            'view-menu',
            'manage-tables',
            'view-tables',
            'manage-orders',
            'view-orders',
            'view-kitchen',
            'manage-payments',
            'view-payments',
            'view-reports',
            'manage-tax-settings',
            'manage-supply-chain',
        ];

        $permissionOrder = array_flip($permissionCatalog);

        $availablePermissions = Permission::query()
            ->where('guard_name', 'web')
            ->whereIn('name', $permissionCatalog)
            ->get(['id', 'name'])
            ->sortBy(fn (Permission $permission) => $permissionOrder[$permission->name] ?? 999)
            ->values();

        $allAvailablePermissionIds = $availablePermissions
            ->pluck('id')
            ->map(fn ($permissionId): int => (int) $permissionId)
            ->all();

        $allAvailablePermissionNames = $availablePermissions
            ->pluck('name')
            ->values();

        $users = $branch->memberships()
            ->with(['user', 'role.permissions:id,name', 'extraPermissions:id,name'])
            ->get()
            ->map(function (BranchMembership $membership) use ($allAvailablePermissionNames, $branch) {
                $user = $membership->user;
                $isOwner = $branch->user_id === $user->id;
                $rolePermissionNames = $membership->role?->permissions->pluck('name')->values() ?? collect();
                $additionalPermissionNames = $membership->extraPermissions->pluck('name')->values();
                $effectivePermissionNames = $isOwner
                    ? $allAvailablePermissionNames
                    : $rolePermissionNames->merge($additionalPermissionNames)->unique()->values();

                return [
                    'id' => $user->id,
                    'membership_id' => $membership->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'is_owner' => $isOwner,
                    'branch_role_id' => $membership->branch_role_id,
                    'role' => $isOwner ? 'owner' : $membership->role?->name,
                    'role_permissions' => ($isOwner ? $allAvailablePermissionNames : $rolePermissionNames)->toArray(),
                    'additional_permission_ids' => $membership->extraPermissions->pluck('id')->toArray(),
                    'additional_permissions' => $additionalPermissionNames->toArray(),
                    'effective_permissions' => $effectivePermissionNames->toArray(),
                ];
            });

        // Get users that can be added to this branch
        $addableUsers = User::whereNotIn('id', $branch->members()->pluck('user_id'))
            ->where('id', '!=', auth()->id()) // Exclude current user
            ->get(['id', 'name', 'email'])
            ->toArray();

        $branchRoles = $branch->roles()
            ->with('permissions:id,name')
            ->orderBy('name')
            ->get()
            ->map(function ($role) use ($allAvailablePermissionIds, $allAvailablePermissionNames) {
                $isOwnerRole = str($role->name)->lower()->toString() === 'owner';

                return [
                    'id' => $role->id,
                    'name' => $role->name,
                    'description' => $role->description,
                    'permission_ids' => $isOwnerRole
                        ? $allAvailablePermissionIds
                        : $role->permissions->pluck('id')->toArray(),
                    'permissions' => $isOwnerRole
                        ? $allAvailablePermissionNames->toArray()
                        : $role->permissions->pluck('name')->toArray(),
                ];
            });

        return Inertia::render('branch-users/index', [
            'branch' => $branch->only('id', 'name', 'slug'),
            'users' => $users,
            'addable_users' => $addableUsers,
            'branch_roles' => $branchRoles,
            'available_roles' => $branchRoles->map(fn ($role) => [
                'id' => $role['id'],
                'name' => $role['name'],
            ])->values(),
            'available_permissions' => $availablePermissions->toArray(),
        ]);
    }

    /**
     * Add an existing user or create a new user and add to branch.
     */
    public function store(Branch $branch, InviteUserRequest $request): RedirectResponse
    {
        $this->authorize('manageMembers', $branch);

        $validated = $request->validated();

        // Create new user if email/name/password provided, otherwise use existing user_id
        if (! empty($validated['user_id'])) {
            $user = User::findOrFail($validated['user_id']);
        } else {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => bcrypt($validated['password']),
            ]);
        }

        // Skip if already a member
        if ($branch->members()->where('user_id', $user->id)->exists()) {
            return redirect()
                ->back()
                ->with('error', "User {$user->email} is already a member of this branch.");
        }

        $branchRoleId = $validated['branch_role_id'] ?? null;

        // If roles exist in this branch and no role is submitted, assign the first role as safe default.
        if ($branchRoleId === null) {
            $branchRoleId = $branch->roles()->orderBy('id')->value('id');
        }

        $this->ensureRoleBelongsToBranch($branch, $branchRoleId);

        // Attach user to branch
        $branch->members()->attach($user->id, [
            'branch_role_id' => $branchRoleId,
        ]);

        $membership = BranchMembership::query()
            ->where('branch_id', $branch->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $membership->extraPermissions()->sync($validated['additional_permissions'] ?? []);

        return redirect()
            ->back()
            ->with('success', "User {$user->name} has been added to {$branch->name}.");
    }

    /**
     * Update user roles and permissions within a branch.
     */
    public function update(
        Branch $branch,
        User $user,
        UpdateUserPermissionsRequest $request
    ): RedirectResponse {
        $this->authorize('manageMembers', $branch);

        $membership = BranchMembership::query()
            ->where('branch_id', $branch->id)
            ->where('user_id', $user->id)
            ->first();

        if (! $membership) {
            throw new ModelNotFoundException('User is not a member of this branch');
        }

        // Skip owner
        if ($branch->user_id === $user->id) {
            return redirect()
                ->back()
                ->with('error', 'Cannot modify the branch owner.');
        }

        $branchRoleId = $request->validated('branch_role_id');
        $this->ensureRoleBelongsToBranch($branch, $branchRoleId);

        $membership->update([
            'branch_role_id' => $branchRoleId,
        ]);

        $membership->extraPermissions()->sync($request->validated('additional_permissions', []));

        return redirect()
            ->back()
            ->with('success', "Access for {$user->name} has been updated.");
    }

    /**
     * Remove a user from the branch.
     */
    public function destroy(Branch $branch, User $user): RedirectResponse
    {
        $this->authorize('manageMembers', $branch);

        // Skip if owner
        if ($branch->user_id === $user->id) {
            return redirect()
                ->back()
                ->with('error', 'Cannot remove the branch owner.');
        }

        // Verify user is a member of the branch
        if (! $branch->members()->where('user_id', $user->id)->exists()) {
            throw new ModelNotFoundException('User is not a member of this branch');
        }

        $branch->members()->detach($user->id);

        return redirect()
            ->back()
            ->with('success', "{$user->name} has been removed from {$branch->name}.");
    }

    /**
     * Ensure selected role belongs to the same branch.
     */
    private function ensureRoleBelongsToBranch(Branch $branch, ?int $branchRoleId): void
    {
        if ($branchRoleId === null) {
            return;
        }

        if (! $branch->roles()->whereKey($branchRoleId)->exists()) {
            throw ValidationException::withMessages([
                'branch_role_id' => 'Selected role is not available in this branch.',
            ]);
        }
    }
}
