<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $legacyId = DB::table('permissions')->where('name', 'manage_branches')->value('id');
        $normalizedId = DB::table('permissions')->where('name', 'manage-branches')->value('id');

        if ($legacyId && $normalizedId) {
            DB::table('role_has_permissions')
                ->where('permission_id', $legacyId)
                ->update(['permission_id' => $normalizedId]);

            DB::table('model_has_permissions')
                ->where('permission_id', $legacyId)
                ->update(['permission_id' => $normalizedId]);

            DB::table('permissions')->where('id', $legacyId)->delete();

            return;
        }

        if ($legacyId && ! $normalizedId) {
            DB::table('permissions')
                ->where('id', $legacyId)
                ->update(['name' => 'manage-branches']);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $normalizedId = DB::table('permissions')->where('name', 'manage-branches')->value('id');

        if ($normalizedId) {
            DB::table('permissions')
                ->where('id', $normalizedId)
                ->update(['name' => 'manage_branches']);
        }
    }
};
