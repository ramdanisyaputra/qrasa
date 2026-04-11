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
        Schema::create('promo_vouchers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('code')->unique(); // e.g., PROMO10, SAVE20
            $table->string('name'); // e.g., "10% Off Nasi Goreng"
            $table->text('description')->nullable();
            $table->enum('type', ['nominal', 'percent']); // fixed nominal or percentage discount
            $table->decimal('discount_value', 12, 2); // IDR amount or percentage
            $table->decimal('max_discount_amount', 12, 2)->nullable(); // cap for percentage discounts
            $table->decimal('min_order_amount', 12, 2)->default(0); // minimum order to qualify
            $table->integer('usage_limit')->nullable(); // null = unlimited
            $table->integer('usage_count')->default(0); // how many times used
            $table->integer('per_customer_limit')->default(1); // how many times per customer
            $table->timestamp('valid_from');
            $table->timestamp('valid_until');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index('code');
            $table->index(['team_id', 'is_active']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('promo_vouchers');
    }
};
