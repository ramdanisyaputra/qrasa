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
        if (! Schema::hasTable('promo_vouchers')) {
            return;
        }

        if (! Schema::hasColumn('promo_vouchers', 'user_id')) {
            Schema::table('promo_vouchers', function (Blueprint $table): void {
                $table->unsignedBigInteger('user_id')->nullable()->after('id');
                $table->index('user_id');
            });
        }

        DB::table('promo_vouchers')
            ->select(['id', 'branch_id'])
            ->orderBy('id')
            ->chunkById(200, function ($promos): void {
                foreach ($promos as $promo) {
                    $ownerId = null;

                    if ($promo->branch_id !== null) {
                        $ownerId = DB::table('branches')
                            ->where('id', $promo->branch_id)
                            ->value('user_id');
                    }

                    DB::table('promo_vouchers')
                        ->where('id', $promo->id)
                        ->update([
                            'user_id' => $ownerId,
                        ]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('promo_vouchers') || ! Schema::hasColumn('promo_vouchers', 'user_id')) {
            return;
        }

        Schema::table('promo_vouchers', function (Blueprint $table): void {
            $table->dropIndex(['user_id']);
            $table->dropColumn('user_id');
        });
    }
};
