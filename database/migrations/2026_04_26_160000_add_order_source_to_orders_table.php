<?php

use App\Enums\OrderSource;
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
        if (! Schema::hasColumn('orders', 'order_source')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->string('order_source', 40)->nullable()->after('channel');
                $table->index(['branch_id', 'order_source']);
            });
        }

        DB::table('orders')
            ->whereNull('order_source')
            ->update([
                'order_source' => DB::raw(sprintf(
                    "CASE WHEN channel = 'qr' THEN '%s' WHEN channel = 'cashier' THEN '%s' ELSE NULL END",
                    OrderSource::QrMenu->value,
                    OrderSource::Manual->value,
                )),
            ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasColumn('orders', 'order_source')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex(['branch_id', 'order_source']);
            $table->dropColumn('order_source');
        });
    }
};
