<?php

namespace App\Http\Controllers\Roles;

use App\Http\Controllers\Controller;
use App\Http\Requests\Roles\StoreRoleRequest;
use App\Http\Requests\Roles\UpdateRoleRequest;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class RoleController extends Controller
{
    use AuthorizesRequests;

    /**
     * Display a listing of roles with permissions.
     */
    public function index(): Response
    {
        $roles = Role::where('guard_name', 'web')
            ->with('permissions')
            ->get()
            ->map(function ($role) {
                return [
                    'id' => $role->id,
                    'name' => $role->name,
                    'permissions_count' => $role->permissions->count(),
                    'permissions' => $role->permissions->pluck('name')->toArray(),
                ];
            });

        $availablePermissions = Permission::where('guard_name', 'web')
            ->get(['id', 'name'])
            ->toArray();

        return Inertia::render('roles/index', [
            'roles' => $roles,
            'available_permissions' => $availablePermissions,
        ]);
    }

    /**
     * Show the form for creating a new role.
     */
    public function create(): Response
    {
        $availablePermissions = Permission::where('guard_name', 'web')
            ->get(['id', 'name'])
            ->toArray();

        return Inertia::render('roles/create', [
            'available_permissions' => $availablePermissions,
        ]);
    }

    /**
     * Store a newly created role in database.
     */
    public function store(StoreRoleRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $role = Role::create([
            'name' => $validated['name'],
            'guard_name' => 'web',
        ]);

        foreach ($validated['permissions'] ?? [] as $permissionId) {
            $permission = Permission::findOrFail($permissionId);
            $role->givePermissionTo($permission);
        }

        return redirect()
            ->route('roles.index')
            ->with('success', "Role '{$role->name}' created successfully.");
    }

    /**
     * Display the specified role.
     */
    public function show(Role $role): Response
    {
        $roleData = [
            'id' => $role->id,
            'name' => $role->name,
            'permissions_count' => $role->permissions->count(),
            'permissions' => $role->permissions->pluck('name')->toArray(),
        ];

        $availablePermissions = Permission::where('guard_name', 'web')
            ->get(['id', 'name'])
            ->toArray();

        return Inertia::render('roles/show', [
            'role' => $roleData,
            'available_permissions' => $availablePermissions,
        ]);
    }

    /**
     * Show the form for editing the specified role.
     */
    public function edit(Role $role): Response
    {
        $roleData = [
            'id' => $role->id,
            'name' => $role->name,
            'permissions_count' => $role->permissions->count(),
            'permissions' => $role->permissions->pluck('id')->toArray(),
        ];

        $availablePermissions = Permission::where('guard_name', 'web')
            ->get(['id', 'name'])
            ->toArray();

        return Inertia::render('roles/edit', [
            'role' => $roleData,
            'available_permissions' => $availablePermissions,
        ]);
    }

    /**
     * Update the specified role in database.
     */
    public function update(UpdateRoleRequest $request, Role $role): RedirectResponse
    {
        $validated = $request->validated();

        $role->update([
            'name' => $validated['name'],
        ]);

        $permissionIds = [];
        foreach ($validated['permissions'] ?? [] as $permissionId) {
            $permission = Permission::findOrFail($permissionId);
            $permissionIds[] = $permission->id;
        }

        $role->syncPermissions($permissionIds);

        return redirect()
            ->route('roles.index')
            ->with('success', "Role '{$role->name}' updated successfully.");
    }

    /**
     * Remove the specified role from database.
     */
    public function destroy(Role $role): RedirectResponse
    {
        $name = $role->name;

        if (in_array($role->name, ['owner', 'manager', 'staff', 'cashier'])) {
            return redirect()
                ->back()
                ->with('error', "Cannot delete system role '{$role->name}'.");
        }

        $role->delete();

        return redirect()
            ->route('roles.index')
            ->with('success', "Role '{$name}' deleted successfully.");
    }
}
