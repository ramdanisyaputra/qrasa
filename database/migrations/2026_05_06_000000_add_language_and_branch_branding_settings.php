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
        Schema::table('users', function (Blueprint $table): void {
            $table->string('preferred_language', 2)->default('en');
        });

        Schema::table('branches', function (Blueprint $table): void {
            $table->string('primary_color', 7)->nullable();
            $table->string('secondary_color', 7)->nullable();
            $table->string('logo_path')->nullable();
            $table->string('receipt_logo_path')->nullable();
            $table->string('guest_language', 2)->default('en');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('branches', function (Blueprint $table): void {
            $table->dropColumn([
                'primary_color',
                'secondary_color',
                'logo_path',
                'receipt_logo_path',
                'guest_language',
            ]);
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('preferred_language');
        });
    }
};
