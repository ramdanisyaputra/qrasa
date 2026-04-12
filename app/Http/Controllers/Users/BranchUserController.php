<?php

namespace App\Http\Controllers\Users;

use App\Http\Controllers\Controller;
use App\Http\Requests\Users\InviteUserRequest;
use App\Http\Requests\Users\UpdateUserPermissionsRequest;
use App\Models\Branch;
use App\Models\User;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class BranchUserController extends Controller
{
    use AuthorizesRequests;

    /**
     * Display a listing of branch users with permissions.
     */
    public function index(Branch $branch): Response
    {
        $this->authorize('manageMembers', $branch);

        $users = $branch->members()->with('roles')->get()->map(function ($user) use ($branch) {
            $isOwner = $branch->user_id === $user->id;

            return [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_owner' => $isOwner,
                'roles' => $user->roles->pluck('name')->toArray(),
                'direct_permissions' => $user->permissions->pluck('name')->toArray(),
                'created_at' => $user->created_at,
            ];
        });

        // Get users that can be added to this branch
        $addableUsers = User::whereNotIn('id', $branch->members()->pluck('user_id'))
            ->where('id', '!=', auth()->id()) // Exclude current user
            ->get(['id', 'name', 'email'])
            ->toArray();

        $availableRoles = Role::where('guard_name', 'web')->get(['id', 'name'])->toArray();
        $availablePermissions = Permission::where('guard_name', 'web')->get(['id', 'name'])->toArray();

        return Inertia::render('branch-users/index', [
            'branch' => $branch->only('id', 'name', 'slug'),
            'users' => $users,
            'addable_users' => $addableUsers,
            'available_roles' => $availableRoles,
            'available_permissions' => $availablePermissions,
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

        // Attach user to branch
        $branch->members()->attach($user->id);

        // Assign roles
        foreach ($validated['roles'] ?? [] as $roleId) {
            $role = Role::findOrFail($roleId);
            $user->assignRole($role);
        }

        // Assign custom permissions
        foreach ($validated['permissions'] ?? [] as $permId) {
            $permission = Permission::findOrFail($permId);
            $user->givePermissionTo($permission);
        }

        return redirect()
            ->back()
            ->with('success', "User {$user->name} has been added to {$branch->name}.");
    }

    /**
     * Update user roles and permissions within a branch.
     */
    public function updatePermissions(
        Branch $branch,
        User $user,
        UpdateUserPermissionsRequest $request
    ): RedirectResponse {
        $this->authorize('manageMembers', $branch);

        // Verify user is a member of the branch
        if (! $branch->members()->where('user_id', $user->id)->exists()) {
            throw new ModelNotFoundException('User is not a member of this branch');
        }

        // Skip owner
        if ($branch->user_id === $user->id) {
            return redirect()
                ->back()
                ->with('error', 'Cannot modify the branch owner.');
        }

        // Sync roles
        $roles = collect($request->validated('roles', []))
            ->map(fn ($roleId) => Role::findOrFail($roleId)->name)
            ->toArray();

        $user->syncRoles($roles);

        // Sync permissions
        $permissions = collect($request->validated('permissions', []))
            ->map(fn ($permId) => Permission::findOrFail($permId)->name)
            ->toArray();

        $user->syncPermissions($permissions);

        return redirect()
            ->back()
            ->with('success', "Permissions for {$user->name} have been updated.");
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

        // Optionally revoke all roles/permissions from user globally
        // (comment out if you want to preserve them across branches)
        $user->syncRoles([]);
        $user->syncPermissions([]);

        return redirect()
            ->back()
            ->with('success', "{$user->name} has been removed from {$branch->name}.");
    }
}
