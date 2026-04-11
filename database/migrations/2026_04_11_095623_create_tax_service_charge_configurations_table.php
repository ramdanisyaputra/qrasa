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
        Schema::create('tax_service_charge_configurations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('tax_type')->default('percent'); // 'percent' or 'nominal'
            $table->decimal('tax_rate', 5, 2)->default(0); // percentage (e.g., 10.00) or nominal amount
            $table->string('service_charge_type')->default('percent'); // 'percent' or 'nominal'
            $table->decimal('service_charge_rate', 5, 2)->default(0); // percentage or nominal amount
            $table->boolean('is_tax_active')->default(true);
            $table->boolean('is_service_charge_active')->default(false);
            $table->timestamps();

            $table->unique(['branch_id', 'team_id']);
            $table->index('team_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tax_service_charge_configurations');
    }
};
