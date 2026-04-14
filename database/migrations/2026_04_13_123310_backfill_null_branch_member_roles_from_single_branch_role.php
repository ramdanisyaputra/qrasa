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
        $branchesWithSingleRole = DB::table('branch_roles')
            ->select('branch_id', DB::raw('MIN(id) as role_id'))
            ->groupBy('branch_id')
            ->havingRaw('COUNT(*) = 1')
            ->get();

        foreach ($branchesWithSingleRole as $branchWithSingleRole) {
            DB::table('branch_members')
                ->where('branch_id', $branchWithSingleRole->branch_id)
                ->whereNull('branch_role_id')
                ->update([
                    'branch_role_id' => $branchWithSingleRole->role_id,
                ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // No safe down migration because original null-role memberships cannot be identified with certainty.
    }
};
