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
        if (DB::getDriverName() === 'sqlite') {
            $this->removeTeamColumnsForSqlite();

            return;
        }

        $this->dropLegacyTeamColumn('orders');
        $this->dropLegacyTeamColumn('payments');
        $this->dropLegacyTeamColumn('promo_vouchers');
        $this->dropLegacyTeamColumn('tax_service_charge_configurations');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Team support has been removed and these columns should not be recreated.
    }

    private function dropLegacyTeamColumn(string $tableName): void
    {
        if (! Schema::hasTable($tableName) || ! Schema::hasColumn($tableName, 'team_id')) {
            return;
        }

        Schema::table($tableName, function (Blueprint $table) {
            $table->dropConstrainedForeignId('team_id');
        });
    }

    private function removeTeamColumnsForSqlite(): void
    {
        Schema::disableForeignKeyConstraints();

        try {
            $this->rebuildTableWithoutTeamColumn(
                'orders',
                function (Blueprint $table): void {
                    $table->id();
                    $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
                    $table->foreignId('dining_table_id')->nullable()->constrained()->nullOnDelete();
                    $table->string('order_number');
                    $table->string('channel')->default('qr');
                    $table->string('customer_name')->nullable();
                    $table->string('customer_phone', 30)->nullable();
                    $table->text('notes')->nullable();
                    $table->string('status')->default('new');
                    $table->decimal('subtotal', 12, 2);
                    $table->decimal('tax_amount', 12, 2)->default(0);
                    $table->decimal('service_amount', 12, 2)->default(0);
                    $table->decimal('discount_amount', 12, 2)->default(0);
                    $table->decimal('total_amount', 12, 2);
                    $table->timestamp('placed_at')->nullable();
                    $table->timestamp('paid_at')->nullable();
                    $table->timestamps();

                    $table->unique(['branch_id', 'order_number']);
                    $table->index(['branch_id', 'created_at']);
                },
                [
                    'id',
                    'branch_id',
                    'dining_table_id',
                    'order_number',
                    'channel',
                    'customer_name',
                    'customer_phone',
                    'notes',
                    'status',
                    'subtotal',
                    'tax_amount',
                    'service_amount',
                    'discount_amount',
                    'total_amount',
                    'placed_at',
                    'paid_at',
                    'created_at',
                    'updated_at',
                ]
            );

            $this->rebuildTableWithoutTeamColumn(
                'payments',
                function (Blueprint $table): void {
                    $table->id();
                    $table->foreignId('order_id')->constrained()->cascadeOnDelete();
                    $table->string('method')->default('cash');
                    $table->string('provider')->nullable();
                    $table->string('status')->default('pending');
                    $table->string('reference')->nullable();
                    $table->decimal('amount', 12, 2);
                    $table->timestamp('paid_at')->nullable();
                    $table->json('meta')->nullable();
                    $table->timestamps();

                    $table->index(['order_id', 'created_at']);
                },
                [
                    'id',
                    'order_id',
                    'method',
                    'provider',
                    'status',
                    'reference',
                    'amount',
                    'paid_at',
                    'meta',
                    'created_at',
                    'updated_at',
                ]
            );

            $this->rebuildTableWithoutTeamColumn(
                'promo_vouchers',
                function (Blueprint $table): void {
                    $table->id();
                    $table->string('code')->unique();
                    $table->string('name');
                    $table->text('description')->nullable();
                    $table->enum('type', ['nominal', 'percent']);
                    $table->decimal('discount_value', 12, 2);
                    $table->decimal('max_discount_amount', 12, 2)->nullable();
                    $table->decimal('min_order_amount', 12, 2)->default(0);
                    $table->integer('usage_limit')->nullable();
                    $table->integer('usage_count')->default(0);
                    $table->integer('per_customer_limit')->default(1);
                    $table->timestamp('valid_from');
                    $table->timestamp('valid_until');
                    $table->boolean('is_active')->default(true);
                    $table->timestamps();

                    $table->index('code');
                },
                [
                    'id',
                    'code',
                    'name',
                    'description',
                    'type',
                    'discount_value',
                    'max_discount_amount',
                    'min_order_amount',
                    'usage_limit',
                    'usage_count',
                    'per_customer_limit',
                    'valid_from',
                    'valid_until',
                    'is_active',
                    'created_at',
                    'updated_at',
                ]
            );

            $this->rebuildTableWithoutTeamColumn(
                'tax_service_charge_configurations',
                function (Blueprint $table): void {
                    $table->id();
                    $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
                    $table->string('tax_type')->default('percent');
                    $table->decimal('tax_rate', 5, 2)->default(0);
                    $table->string('service_charge_type')->default('percent');
                    $table->decimal('service_charge_rate', 5, 2)->default(0);
                    $table->boolean('is_tax_active')->default(true);
                    $table->boolean('is_service_charge_active')->default(false);
                    $table->timestamps();
                },
                [
                    'id',
                    'branch_id',
                    'tax_type',
                    'tax_rate',
                    'service_charge_type',
                    'service_charge_rate',
                    'is_tax_active',
                    'is_service_charge_active',
                    'created_at',
                    'updated_at',
                ]
            );
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }

    /**
     * @param  array<int, string>  $columnsToCopy
     */
    private function rebuildTableWithoutTeamColumn(string $tableName, Closure $createTable, array $columnsToCopy): void
    {
        if (! Schema::hasTable($tableName) || ! Schema::hasColumn($tableName, 'team_id')) {
            return;
        }

        $temporaryTable = $tableName.'_without_team_id';

        Schema::dropIfExists($temporaryTable);
        Schema::create($temporaryTable, $createTable);

        $availableColumns = array_values(array_filter(
            $columnsToCopy,
            static fn (string $column): bool => Schema::hasColumn($tableName, $column) && Schema::hasColumn($temporaryTable, $column)
        ));

        if ($availableColumns !== []) {
            DB::table($temporaryTable)->insertUsing(
                $availableColumns,
                DB::table($tableName)->select($availableColumns)
            );
        }

        Schema::drop($tableName);
        Schema::rename($temporaryTable, $tableName);
    }
};
