<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $timestamp = now();

        $permissionId = DB::table('permissions')
            ->where('name', 'manage-tax-settings')
            ->value('id');

        if ($permissionId === null) {
            $permissionId = DB::table('permissions')->insertGetId([
                'name' => 'manage-tax-settings',
                'guard_name' => 'web',
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ]);
        }

        $roleIds = DB::table('roles')
            ->whereIn('name', ['owner', 'manager'])
            ->pluck('id');

        foreach ($roleIds as $roleId) {
            $alreadyAssigned = DB::table('role_has_permissions')
                ->where('permission_id', $permissionId)
                ->where('role_id', $roleId)
                ->exists();

            if ($alreadyAssigned) {
                continue;
            }

            DB::table('role_has_permissions')->insert([
                'permission_id' => $permissionId,
                'role_id' => $roleId,
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $permissionId = DB::table('permissions')
            ->where('name', 'manage-tax-settings')
            ->value('id');

        if ($permissionId === null) {
            return;
        }

        if (Schema::hasTable('role_has_permissions')) {
            DB::table('role_has_permissions')->where('permission_id', $permissionId)->delete();
        }

        if (Schema::hasTable('model_has_permissions')) {
            DB::table('model_has_permissions')->where('permission_id', $permissionId)->delete();
        }

        if (Schema::hasTable('branch_role_permissions')) {
            DB::table('branch_role_permissions')->where('permission_id', $permissionId)->delete();
        }

        if (Schema::hasTable('branch_member_permissions')) {
            DB::table('branch_member_permissions')->where('permission_id', $permissionId)->delete();
        }

        DB::table('permissions')->where('id', $permissionId)->delete();
    }
};
