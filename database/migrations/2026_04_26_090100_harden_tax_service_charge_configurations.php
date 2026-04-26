<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $duplicateBranchIds = DB::table('tax_service_charge_configurations')
            ->select('branch_id')
            ->groupBy('branch_id')
            ->havingRaw('COUNT(*) > 1')
            ->pluck('branch_id');

        foreach ($duplicateBranchIds as $branchId) {
            $keepId = DB::table('tax_service_charge_configurations')
                ->where('branch_id', $branchId)
                ->orderByDesc('updated_at')
                ->orderByDesc('id')
                ->value('id');

            DB::table('tax_service_charge_configurations')
                ->where('branch_id', $branchId)
                ->where('id', '!=', $keepId)
                ->delete();
        }

        Schema::table('tax_service_charge_configurations', function (Blueprint $table) {
            $table->decimal('tax_rate', 12, 2)->default(0)->change();
            $table->decimal('service_charge_rate', 12, 2)->default(0)->change();
        });

        if (! $this->hasUniqueIndex('tax_service_charge_configurations', 'tax_service_charge_configurations_branch_id_unique')) {
            Schema::table('tax_service_charge_configurations', function (Blueprint $table) {
                $table->unique('branch_id');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if ($this->hasUniqueIndex('tax_service_charge_configurations', 'tax_service_charge_configurations_branch_id_unique')) {
            Schema::table('tax_service_charge_configurations', function (Blueprint $table) {
                $table->dropUnique('tax_service_charge_configurations_branch_id_unique');
            });
        }

        Schema::table('tax_service_charge_configurations', function (Blueprint $table) {
            $table->decimal('tax_rate', 5, 2)->default(0)->change();
            $table->decimal('service_charge_rate', 5, 2)->default(0)->change();
        });
    }

    private function hasUniqueIndex(string $table, string $indexName): bool
    {
        $driver = DB::getDriverName();

        if ($driver === 'sqlite') {
            $indexes = DB::select("PRAGMA index_list('{$table}')");

            return collect($indexes)->contains(fn ($index) => ($index->name ?? null) === $indexName);
        }

        if ($driver === 'mysql') {
            $indexes = DB::select('SHOW INDEX FROM '.$table);

            return collect($indexes)->contains(fn ($index) => ($index->Key_name ?? null) === $indexName);
        }

        return false;
    }
};
