<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;

class BranchRoleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Create roles for branch management
        $roles = [
            'manager' => 'Branch Manager - Full branch management access',
            'cashier' => 'Cashier - Process payments and orders',
            'kitchen' => 'Kitchen Staff - Manage kitchen orders',
        ];

        foreach ($roles as $name => $description) {
            Role::firstOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                ['description' => $description]
            );
        }
    }
}
