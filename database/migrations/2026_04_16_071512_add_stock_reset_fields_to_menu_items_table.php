<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('menu_items', function (Blueprint $table) {
            $table->string('stock_reset_frequency')->nullable()->after('stock_quantity');
            $table->unsignedInteger('stock_reset_quantity')->nullable()->after('stock_reset_frequency');
            $table->timestamp('last_stock_reset_at')->nullable()->after('stock_reset_quantity');

            $table->index(['track_inventory', 'stock_reset_frequency']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('menu_items', function (Blueprint $table) {
            $table->dropIndex(['track_inventory', 'stock_reset_frequency']);
            $table->dropColumn([
                'stock_reset_frequency',
                'stock_reset_quantity',
                'last_stock_reset_at',
            ]);
        });
    }
};
