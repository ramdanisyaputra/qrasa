<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branch_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['branch_id', 'user_id']);
            $table->index(['branch_id']);
        });
    }

    public function down(): void
    {
        // Disable foreign key constraints for SQLite rollback
        Schema::disableForeignKeyConstraints();
        Schema::dropIfExists('branch_members');
        Schema::enableForeignKeyConstraints();
    }
};
