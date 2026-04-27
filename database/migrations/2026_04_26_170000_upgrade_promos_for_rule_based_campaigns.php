<?php

use App\Enums\PromoCampaignType;
use App\Support\CustomerPhoneNormalizer;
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
        Schema::table('promo_vouchers', function (Blueprint $table): void {
            $table->foreignId('user_id')->nullable()->after('id')->constrained()->nullOnDelete();
            $table->foreignId('branch_id')->nullable()->after('user_id')->constrained()->nullOnDelete();
            $table->string('campaign_type')->default(PromoCampaignType::Voucher->value)->after('description');
            $table->json('channel_scopes')->nullable()->after('valid_until');
            $table->json('trigger_config')->nullable()->after('channel_scopes');
            $table->json('reward_config')->nullable()->after('trigger_config');
            $table->unsignedSmallInteger('priority')->default(100)->after('reward_config');

            $table->index(['branch_id', 'is_active', 'campaign_type'], 'promo_vouchers_branch_active_campaign_idx');
        });

        DB::table('promo_vouchers')
            ->select(['id', 'branch_id'])
            ->orderBy('id')
            ->chunkById(200, function ($promos): void {
                foreach ($promos as $promo) {
                    $ownerId = null;

                    if ($promo->branch_id !== null) {
                        $ownerId = DB::table('branches')
                            ->where('id', $promo->branch_id)
                            ->value('user_id');
                    }

                    DB::table('promo_vouchers')
                        ->where('id', $promo->id)
                        ->update([
                            'user_id' => $ownerId,
                        ]);
                }
            });

        Schema::table('orders', function (Blueprint $table): void {
            $table->string('customer_phone_normalized')->nullable()->after('customer_phone');
            $table->foreignId('promo_voucher_id')->nullable()->after('discount_amount')->constrained('promo_vouchers')->nullOnDelete();
            $table->string('applied_promo_code')->nullable()->after('promo_voucher_id');
            $table->string('applied_promo_name')->nullable()->after('applied_promo_code');
            $table->string('applied_promo_campaign_type')->nullable()->after('applied_promo_name');
            $table->string('applied_promo_summary')->nullable()->after('applied_promo_campaign_type');
            $table->json('applied_promo_snapshot')->nullable()->after('applied_promo_summary');

            $table->index('customer_phone_normalized');
        });

        DB::table('orders')
            ->select(['id', 'customer_phone'])
            ->orderBy('id')
            ->chunkById(200, function ($orders): void {
                foreach ($orders as $order) {
                    DB::table('orders')
                        ->where('id', $order->id)
                        ->update([
                            'customer_phone_normalized' => CustomerPhoneNormalizer::normalize($order->customer_phone),
                        ]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('promo_voucher_id');
            $table->dropColumn([
                'customer_phone_normalized',
                'applied_promo_code',
                'applied_promo_name',
                'applied_promo_campaign_type',
                'applied_promo_summary',
                'applied_promo_snapshot',
            ]);
        });

        Schema::table('promo_vouchers', function (Blueprint $table): void {
            $table->dropIndex('promo_vouchers_branch_active_campaign_idx');
            $table->dropConstrainedForeignId('user_id');
            $table->dropConstrainedForeignId('branch_id');
            $table->dropColumn([
                'campaign_type',
                'channel_scopes',
                'trigger_config',
                'reward_config',
                'priority',
            ]);
        });
    }
};
