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
        // Remove current_team_id from users table first
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'current_team_id')) {
                $table->dropColumn('current_team_id');
            }
        });

        // Drop team-related tables if they exist
        Schema::dropIfExists('team_members');
        Schema::dropIfExists('team_invitations');
        Schema::dropIfExists('teams');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // This is a destructive migration that cannot be properly reversed.
        // Use `php artisan migrate:fresh` for a clean slate instead.
    }
};
