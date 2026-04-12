<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Schema;

class OwnerAssistantContextBuilder
{
    /**
     * Build user-scoped context for owner assistant prompts.
     */
    public function build(User $user, string $period = '7d'): array
    {
        $today = CarbonImmutable::today();

        $startDate = match ($period) {
            'today' => $today,
            '30d' => $today->subDays(29),
            default => $today->subDays(6),
        };

        $branches = Branch::query()
            ->where(function ($query) use ($user) {
                $query->where('user_id', $user->id)
                    ->orWhereHas('members', fn ($q) => $q->where('user_id', $user->id));
            })
            ->pluck('id')
            ->all();

        $context = [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'generated_at' => now()->toIso8601String(),
            'period' => [
                'label' => $period,
                'start_date' => $startDate->toDateString(),
                'end_date' => $today->toDateString(),
            ],
            'summary' => [
                'branches' => [
                    'total' => 0,
                    'active' => 0,
                ],
                'orders' => [
                    'today' => 0,
                    'period_total' => 0,
                    'period_gross' => 0.0,
                    'status_breakdown' => [],
                ],
                'payments' => [
                    'paid_count' => 0,
                    'paid_amount' => 0.0,
                    'by_method' => [],
                ],
            ],
            'notes' => [],
        ];

        if ($this->tableHasColumns('branches', ['user_id', 'is_active'])) {
            $context['summary']['branches']['total'] = count($branches);

            $context['summary']['branches']['active'] = Branch::query()
                ->whereIn('id', $branches)
                ->where('is_active', true)
                ->count();
        } else {
            $context['notes'][] = 'Data cabang belum tersedia.';
        }

        if ($this->tableHasColumns('orders', ['branch_id', 'status', 'total_amount', 'created_at'])) {
            $ordersInPeriod = Order::query()
                ->whereIn('branch_id', $branches)
                ->whereDate('created_at', '>=', $startDate);

            $context['summary']['orders']['period_total'] = (clone $ordersInPeriod)->count();

            $context['summary']['orders']['period_gross'] = round((float) (clone $ordersInPeriod)->sum('total_amount'), 2);

            $context['summary']['orders']['today'] = Order::query()
                ->whereIn('branch_id', $branches)
                ->whereDate('created_at', $today)
                ->count();

            $context['summary']['orders']['status_breakdown'] = (clone $ordersInPeriod)
                ->selectRaw('status, COUNT(*) as total')
                ->groupBy('status')
                ->pluck('total', 'status')
                ->map(fn (int $total) => $total)
                ->all();
        } else {
            $context['notes'][] = 'Data order belum tersedia.';
        }

        if ($this->tableHasColumns('payments', ['branch_id', 'status', 'amount', 'method', 'created_at'])) {
            $paidPayments = Payment::query()
                ->whereIn('branch_id', $branches)
                ->where('status', 'paid')
                ->whereDate('created_at', '>=', $startDate);

            $context['summary']['payments']['paid_count'] = (clone $paidPayments)->count();

            $context['summary']['payments']['paid_amount'] = round((float) (clone $paidPayments)->sum('amount'), 2);

            $context['summary']['payments']['by_method'] = (clone $paidPayments)
                ->selectRaw('method, COUNT(*) as total')
                ->groupBy('method')
                ->pluck('total', 'method')
                ->map(fn (int $total) => $total)
                ->all();
        } else {
            $context['notes'][] = 'Data pembayaran belum tersedia.';
        }

        if ($context['summary']['orders']['period_total'] === 0) {
            $context['notes'][] = 'Belum ada order pada periode yang dipilih.';
        }

        return $context;
    }

    /**
     * Check if table exists and contains all expected columns.
     *
     * @param  list<string>  $columns
     */
    private function tableHasColumns(string $table, array $columns): bool
    {
        if (! Schema::hasTable($table)) {
            return false;
        }

        foreach ($columns as $column) {
            if (! Schema::hasColumn($table, $column)) {
                return false;
            }
        }

        return true;
    }
}
