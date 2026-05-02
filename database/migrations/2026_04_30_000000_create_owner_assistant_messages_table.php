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
        Schema::create('owner_assistant_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('conversation_id', 36)->nullable()->index();
            $table->string('request_id', 36)->nullable()->index();
            $table->boolean('include_all_branches')->default(false);
            $table->string('period', 16)->default('7d');
            $table->string('role', 20);
            $table->text('content');
            $table->timestamps();

            $table->index(
                ['user_id', 'include_all_branches', 'branch_id', 'id'],
                'owner_assistant_scope_index'
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('owner_assistant_messages');
    }
};
