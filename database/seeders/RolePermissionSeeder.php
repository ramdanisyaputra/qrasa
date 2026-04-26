<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class RolePermissionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Reset cached roles and permissions
        app()['cache']->forget('spatie.permission.cache');

        // Create permissions
        $permissions = [
            // Branch management
            'manage-branches',
            'view-branches',

            // Member management
            'manage-members',
            'view-members',

            // Menu management
            'manage-menu',
            'view-menu',

            // Table management
            'manage-tables',
            'view-tables',

            // Order management
            'manage-orders',
            'view-orders',
            'view-kitchen',

            // Payment management
            'manage-payments',
            'view-payments',

            // Reports
            'view-reports',

            // Tax & service charge settings
            'manage-tax-settings',

            // Supply chain
            'manage-supply-chain',
        ];

        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['name' => $permission, 'guard_name' => 'web']);
        }

        // Create roles
        $ownerRole = Role::firstOrCreate(['name' => 'owner', 'guard_name' => 'web']);
        $managerRole = Role::firstOrCreate(['name' => 'manager', 'guard_name' => 'web']);
        $staffRole = Role::firstOrCreate(['name' => 'staff', 'guard_name' => 'web']);
        $cashierRole = Role::firstOrCreate(['name' => 'cashier', 'guard_name' => 'web']);

        // Assign permissions to roles
        $ownerRole->syncPermissions($permissions);

        $managerRole->syncPermissions([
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
        ]);

        $staffRole->syncPermissions([
            'view-branches',
            'view-members',
            'view-menu',
            'view-tables',
            'view-orders',
            'view-kitchen',
            'view-payments',
        ]);

        $cashierRole->syncPermissions([
            'view-branches',
            'view-orders',
            'manage-payments',
            'view-payments',
        ]);
    }
}
