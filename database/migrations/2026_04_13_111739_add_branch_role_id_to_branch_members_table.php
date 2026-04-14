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
        Schema::table('branch_members', function (Blueprint $table) {
            $table->foreignId('branch_role_id')
                ->nullable()
                ->after('user_id')
                ->constrained('branch_roles')
                ->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('branch_members', function (Blueprint $table) {
            $table->dropConstrainedForeignId('branch_role_id');
        });
    }
};
