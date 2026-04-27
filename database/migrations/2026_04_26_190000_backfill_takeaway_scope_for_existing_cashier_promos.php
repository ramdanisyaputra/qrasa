<?php

use App\Enums\OrderSource;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('promo_vouchers') || ! Schema::hasColumn('promo_vouchers', 'channel_scopes')) {
            return;
        }

        DB::table('promo_vouchers')
            ->whereNotNull('channel_scopes')
            ->select(['id', 'channel_scopes'])
            ->orderBy('id')
            ->chunkById(200, function ($promos): void {
                foreach ($promos as $promo) {
                    $scopes = $promo->channel_scopes;

                    if (is_string($scopes)) {
                        $scopes = json_decode($scopes, true);
                    }

                    if (! is_array($scopes)) {
                        continue;
                    }

                    $normalizedScopes = collect($scopes)
                        ->filter(fn ($scope): bool => is_string($scope) && $scope !== '')
                        ->values();

                    if (
                        ! $normalizedScopes->contains(OrderSource::Manual->value)
                        || $normalizedScopes->contains(OrderSource::TakeAway->value)
                    ) {
                        continue;
                    }

                    DB::table('promo_vouchers')
                        ->where('id', $promo->id)
                        ->update([
                            'channel_scopes' => json_encode([
                                ...$normalizedScopes->all(),
                                OrderSource::TakeAway->value,
                            ]),
                        ]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Data backfill intentionally left as-is.
    }
};
