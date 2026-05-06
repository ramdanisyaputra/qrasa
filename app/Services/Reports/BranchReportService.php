<?php

namespace App\Services\Reports;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\User;
use App\Services\TaxServiceChargeService;
use App\Support\CurrencyFormatter;
use App\Support\PreferredBranchResolver;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Throwable;

class BranchReportService
{
    public function __construct(
        private readonly TaxServiceChargeService $taxServiceChargeService,
        private readonly PreferredBranchResolver $preferredBranchResolver,
    ) {}

    /**
     * Build a report payload for the given branch and period.
     *
     * @return array<string, mixed>
     */
    public function buildReportPayload(
        User $user,
        Request $request,
        string $dateFromValue = '',
        string $dateToValue = '',
        bool $includeOrderDetails = false,
    ): array {
        $branches = $this->accessibleBranches($user);

        abort_if($branches->isEmpty(), 403);
        $selectedBranchId = $this->preferredBranchResolver->resolve($request, $branches);

        /** @var Branch $selectedBranch */
        $selectedBranch = $branches->firstWhere('id', $selectedBranchId);

        $dateFrom = $this->resolveDate($dateFromValue, now()->subDays(29)->startOfDay());
        $dateTo = $this->resolveDate($dateToValue, now()->endOfDay(), false);

        if ($dateFrom->gt($dateTo)) {
            [$dateFrom, $dateTo] = [$dateTo->copy()->startOfDay(), $dateFrom->copy()->endOfDay()];
        }

        $ordersAllQuery = Order::query()
            ->where('branch_id', $selectedBranchId)
            ->whereBetween('placed_at', [$dateFrom, $dateTo]);

        $ordersPlacedQuery = Order::query()
            ->where('branch_id', $selectedBranchId)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween('placed_at', [$dateFrom, $dateTo]);

        $paidOrdersQuery = Order::query()
            ->where('branch_id', $selectedBranchId)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$dateFrom, $dateTo]);

        $grossRevenue = round((float) (clone $paidOrdersQuery)->sum('total_amount'), 2);
        $placedOrderValue = round((float) (clone $ordersPlacedQuery)->sum('total_amount'), 2);
        $unpaidOrderValue = round((float) (clone $ordersPlacedQuery)
            ->whereNull('paid_at')
            ->sum('total_amount'), 2);
        $paidOrdersCount = (clone $paidOrdersQuery)->count();
        $totalOrdersCount = (clone $ordersPlacedQuery)->count();
        $cancelledOrdersCount = (clone $ordersAllQuery)
            ->where('status', OrderStatus::Cancelled->value)
            ->count();

        $summary = [
            'gross_revenue' => $grossRevenue,
            'placed_order_value' => $placedOrderValue,
            'unpaid_order_value' => $unpaidOrderValue,
            'total_orders' => $totalOrdersCount,
            'paid_orders' => $paidOrdersCount,
            'cancelled_orders' => $cancelledOrdersCount,
            'total_transactions' => Payment::query()
                ->where('status', 'paid')
                ->whereHas('order', fn (Builder $query) => $query->where('branch_id', $selectedBranchId))
                ->whereBetween('paid_at', [$dateFrom, $dateTo])
                ->count(),
            'average_order_value' => $paidOrdersCount > 0
                ? round($grossRevenue / $paidOrdersCount, 2)
                : 0.0,
            'payment_rate' => $totalOrdersCount > 0
                ? round(($paidOrdersCount / $totalOrdersCount) * 100, 1)
                : 0.0,
            'tax_collected' => round((float) (clone $paidOrdersQuery)->sum('tax_amount'), 2),
            'service_collected' => round((float) (clone $paidOrdersQuery)->sum('service_amount'), 2),
        ];

        $trendRows = Order::query()
            ->selectRaw('DATE(paid_at) as report_date, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue')
            ->where('branch_id', $selectedBranchId)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$dateFrom, $dateTo])
            ->groupBy(DB::raw('DATE(paid_at)'))
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $trend = collect();
        $cursor = $dateFrom->copy()->startOfDay();

        while ($cursor->lte($dateTo)) {
            $key = $cursor->toDateString();
            $row = $trendRows->get($key);

            $trend->push([
                'date' => $key,
                'label' => $cursor->translatedFormat('d M'),
                'orders_count' => (int) ($row->orders_count ?? 0),
                'gross_revenue' => round((float) ($row->gross_revenue ?? 0), 2),
            ]);

            $cursor = $cursor->addDay();
        }

        $channelBreakdown = (clone $ordersPlacedQuery)
            ->selectRaw('channel, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue')
            ->groupBy('channel')
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($totalOrdersCount) {
                $ordersCount = (int) $row->orders_count;

                return [
                    'channel' => $row->channel,
                    'label' => $this->channelLabel($row->channel),
                    'orders_count' => $ordersCount,
                    'gross_revenue' => round((float) $row->gross_revenue, 2),
                    'share_percent' => $totalOrdersCount > 0
                        ? round(($ordersCount / $totalOrdersCount) * 100, 1)
                        : 0.0,
                ];
            })
            ->values();

        $resolvedOrderSourceExpression = $this->resolvedOrderSourceExpression();

        $orderSourceBreakdown = (clone $ordersPlacedQuery)
            ->selectRaw("{$resolvedOrderSourceExpression} as order_source_key, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue")
            ->groupBy(DB::raw($resolvedOrderSourceExpression))
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($totalOrdersCount) {
                $ordersCount = (int) $row->orders_count;

                return [
                    'order_source' => (string) $row->order_source_key,
                    'label' => $this->orderSourceLabel((string) $row->order_source_key),
                    'orders_count' => $ordersCount,
                    'gross_revenue' => round((float) $row->gross_revenue, 2),
                    'share_percent' => $totalOrdersCount > 0
                        ? round(($ordersCount / $totalOrdersCount) * 100, 1)
                        : 0.0,
                ];
            })
            ->values();

        $paidAmountTotal = round((float) Payment::query()
            ->where('status', 'paid')
            ->whereBetween('paid_at', [$dateFrom, $dateTo])
            ->whereHas('order', fn (Builder $query) => $query->where('branch_id', $selectedBranchId))
            ->sum('amount'), 2);

        $paymentMethods = Payment::query()
            ->selectRaw('method, COUNT(*) as transactions_count, SUM(amount) as total_amount')
            ->where('status', 'paid')
            ->whereBetween('paid_at', [$dateFrom, $dateTo])
            ->whereHas('order', fn (Builder $query) => $query->where('branch_id', $selectedBranchId))
            ->groupBy('method')
            ->orderByDesc('total_amount')
            ->get()
            ->map(function ($row) use ($paidAmountTotal) {
                $totalAmount = round((float) $row->total_amount, 2);

                return [
                    'method' => $row->method,
                    'label' => $this->paymentMethodLabel($row->method),
                    'transactions_count' => (int) $row->transactions_count,
                    'total_amount' => $totalAmount,
                    'share_percent' => $paidAmountTotal > 0
                        ? round(($totalAmount / $paidAmountTotal) * 100, 1)
                        : 0.0,
                ];
            })
            ->values();

        $ordersAllCount = (clone $ordersAllQuery)->count();

        $statusBreakdown = (clone $ordersAllQuery)
            ->selectRaw('status, COUNT(*) as orders_count')
            ->groupBy('status')
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($ordersAllCount) {
                $ordersCount = (int) $row->orders_count;

                return [
                    'status' => $row->status,
                    'label' => $this->statusLabel($row->status),
                    'orders_count' => $ordersCount,
                    'share_percent' => $ordersAllCount > 0
                        ? round(($ordersCount / $ordersAllCount) * 100, 1)
                        : 0.0,
                ];
            })
            ->values();

        $topItems = OrderItem::query()
            ->selectRaw('item_name, SUM(quantity) as total_quantity, SUM(line_subtotal) as total_revenue')
            ->whereHas('order', function (Builder $query) use ($selectedBranchId, $dateFrom, $dateTo) {
                $query->where('branch_id', $selectedBranchId)
                    ->where('status', '!=', OrderStatus::Cancelled->value)
                    ->whereBetween('placed_at', [$dateFrom, $dateTo]);
            })
            ->groupBy('item_name')
            ->orderByDesc('total_quantity')
            ->orderByDesc('total_revenue')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'item_name' => $row->item_name,
                'total_quantity' => (int) $row->total_quantity,
                'total_revenue' => round((float) $row->total_revenue, 2),
            ])
            ->values();

        $orderDetails = $includeOrderDetails
            ? $this->buildOrderDetails($selectedBranchId, $dateFrom, $dateTo)
            : collect();

        $taxConfiguration = $this->taxServiceChargeService->getConfiguration($selectedBranch);
        $canManageTaxSettings = $user->hasBranchPermission($selectedBranch, 'manage-tax-settings');

        $topChannel = $channelBreakdown->first();
        $topOrderSource = $orderSourceBreakdown->first();
        $topPaymentMethod = $paymentMethods->first();
        $topItem = $topItems->first();

        return [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                    'currency_code' => $branch->currency_code,
                ])
                ->values()
                ->all(),
            'selectedBranch' => [
                'id' => (int) $selectedBranch->id,
                'name' => $selectedBranch->name,
                'slug' => $selectedBranch->slug,
                'currency_code' => $selectedBranch->currency_code,
            ],
            'filters' => [
                'branch_id' => $selectedBranchId,
                'date_from' => $dateFrom->toDateString(),
                'date_to' => $dateTo->toDateString(),
            ],
            'period_label' => sprintf('%s - %s', $dateFrom->translatedFormat('d M Y'), $dateTo->translatedFormat('d M Y')),
            'generated_at' => now()->translatedFormat('d M Y H:i'),
            'summary' => $summary,
            'trend' => $trend->all(),
            'channelBreakdown' => $channelBreakdown->all(),
            'orderSourceBreakdown' => $orderSourceBreakdown->all(),
            'paymentMethods' => $paymentMethods->all(),
            'statusBreakdown' => $statusBreakdown->all(),
            'topItems' => $topItems->all(),
            'orderDetails' => $orderDetails->all(),
            'insights' => [
                'top_channel' => $topChannel === null
                    ? null
                    : [
                        'label' => $topChannel['label'],
                        'share_percent' => $topChannel['share_percent'],
                        'gross_revenue' => $topChannel['gross_revenue'],
                    ],
                'top_order_source' => $topOrderSource === null
                    ? null
                    : [
                        'label' => $topOrderSource['label'],
                        'share_percent' => $topOrderSource['share_percent'],
                        'gross_revenue' => $topOrderSource['gross_revenue'],
                    ],
                'top_payment_method' => $topPaymentMethod === null
                    ? null
                    : [
                        'label' => $topPaymentMethod['label'],
                        'share_percent' => $topPaymentMethod['share_percent'],
                        'total_amount' => $topPaymentMethod['total_amount'],
                    ],
                'best_selling_item' => $topItem === null
                    ? null
                    : [
                        'item_name' => $topItem['item_name'],
                        'total_quantity' => $topItem['total_quantity'],
                        'total_revenue' => $topItem['total_revenue'],
                    ],
            ],
            'taxConfiguration' => [
                'tax_label' => $taxConfiguration->is_tax_active
                    ? ($taxConfiguration->tax_type === 'percent'
                        ? sprintf('Tax %s%%', rtrim(rtrim(number_format((float) $taxConfiguration->tax_rate, 2, '.', ''), '0'), '.'))
                        : 'Fixed tax '.CurrencyFormatter::format($taxConfiguration->tax_rate, $selectedBranch->currency_code))
                    : 'Tax inactive',
                'service_label' => $taxConfiguration->is_service_charge_active
                    ? ($taxConfiguration->service_charge_type === 'percent'
                        ? sprintf('Service %s%%', rtrim(rtrim(number_format((float) $taxConfiguration->service_charge_rate, 2, '.', ''), '0'), '.'))
                        : 'Fixed service charge '.CurrencyFormatter::format($taxConfiguration->service_charge_rate, $selectedBranch->currency_code))
                    : 'Service charge inactive',
                'is_tax_active' => $taxConfiguration->is_tax_active,
                'is_service_charge_active' => $taxConfiguration->is_service_charge_active,
                'can_manage' => $canManageTaxSettings,
                'settings_url' => $canManageTaxSettings
                    ? route('tax-service-charge.index', ['branch' => $selectedBranch->slug])
                    : null,
            ],
        ];
    }

    /**
     * Get branches with reports access.
     *
     * @return Collection<int, Branch>
     */
    public function accessibleBranches(User $user): Collection
    {
        return $user->allAccessibleBranches()
            ->filter(fn (Branch $branch) => $user->hasBranchPermission((int) $branch->id, 'view-reports'))
            ->sortBy('name')
            ->values();
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function buildOrderDetails(int $selectedBranchId, CarbonInterface $dateFrom, CarbonInterface $dateTo): Collection
    {
        return Order::query()
            ->with([
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity,unit_price,line_subtotal',
                'payments:id,order_id,method,status,reference,amount,paid_at',
            ])
            ->where('branch_id', $selectedBranchId)
            ->whereBetween('placed_at', [$dateFrom, $dateTo])
            ->orderByDesc('placed_at')
            ->get()
            ->map(function (Order $order) {
                $payment = $order->payments
                    ->firstWhere('status', 'paid')
                    ?? $order->payments->sortByDesc('paid_at')->first();

                return [
                    'order_number' => $order->order_number,
                    'placed_at' => $order->placed_at?->format('d-m-Y H:i') ?? '-',
                    'paid_at' => $order->paid_at?->format('d-m-Y H:i') ?? '-',
                    'channel' => $this->channelLabel($order->channel),
                    'order_source' => $this->orderSourceLabel(
                        $order->order_source instanceof OrderSource ? $order->order_source->value : $order->order_source,
                        $order->channel,
                    ),
                    'status' => $this->statusLabel($order->status),
                    'customer_name' => $order->customer_name ?: '-',
                    'customer_phone' => $order->customer_phone ?: '-',
                    'table_code' => $order->diningTable?->code ?: '-',
                    'items_count' => (int) $order->items->sum('quantity'),
                    'items_summary' => $order->items
                        ->map(fn ($item) => sprintf('%sx %s', (int) $item->quantity, $item->item_name))
                        ->implode("\n"),
                    'subtotal' => round((float) $order->subtotal, 2),
                    'tax_amount' => round((float) $order->tax_amount, 2),
                    'service_amount' => round((float) $order->service_amount, 2),
                    'discount_amount' => round((float) $order->discount_amount, 2),
                    'promo_name' => $order->applied_promo_name ?: '-',
                    'promo_summary' => $order->applied_promo_summary ?: '-',
                    'total_amount' => round((float) $order->total_amount, 2),
                    'payment_method' => $payment === null ? '-' : $this->paymentMethodLabel($payment->method),
                    'payment_reference' => $payment?->reference ?: '-',
                    'notes' => $order->notes ?: '-',
                ];
            })
            ->values();
    }

    private function channelLabel(?string $channel): string
    {
        return match ($channel) {
            'qr' => 'QR Menu',
            'cashier' => 'Kasir',
            default => str((string) $channel)->headline()->toString(),
        };
    }

    private function orderSourceLabel(?string $orderSource, ?string $channel = null): string
    {
        $resolvedValue = $orderSource ?: $this->fallbackOrderSource($channel);
        $enum = OrderSource::tryFrom($resolvedValue);

        return $enum?->label() ?? str((string) $resolvedValue)->headline()->toString();
    }

    private function paymentMethodLabel(?string $method): string
    {
        return match ($method) {
            'cash' => 'Tunai',
            'manual_transfer' => 'Transfer Manual',
            'qris' => 'QRIS',
            'card' => 'Kartu',
            'ewallet' => 'E-Wallet',
            default => str((string) $method)->headline()->toString(),
        };
    }

    private function statusLabel(?string $status): string
    {
        return match ($status) {
            OrderStatus::New->value => 'Baru',
            OrderStatus::Confirmed->value => 'Dikonfirmasi',
            OrderStatus::Preparing->value => 'Sedang Disiapkan',
            OrderStatus::Ready->value => 'Siap Diantar',
            OrderStatus::Served->value => 'Sudah Diantar',
            OrderStatus::Completed->value => 'Selesai',
            OrderStatus::Cancelled->value => 'Dibatalkan',
            default => str((string) $status)->headline()->toString(),
        };
    }

    private function resolvedOrderSourceExpression(): string
    {
        return sprintf(
            "COALESCE(order_source, CASE WHEN channel = 'qr' THEN '%s' WHEN channel = 'cashier' THEN '%s' ELSE '%s' END)",
            OrderSource::QrMenu->value,
            OrderSource::Manual->value,
            OrderSource::Manual->value,
        );
    }

    private function fallbackOrderSource(?string $channel): string
    {
        return match ($channel) {
            'qr' => OrderSource::QrMenu->value,
            'cashier' => OrderSource::Manual->value,
            default => OrderSource::Manual->value,
        };
    }

    private function resolveDate(string $value, CarbonInterface $fallback, bool $startOfDay = true): CarbonInterface
    {
        if ($value === '') {
            return $startOfDay ? $fallback->copy()->startOfDay() : $fallback->copy()->endOfDay();
        }

        try {
            $parsed = Carbon::createFromFormat('Y-m-d', $value);
        } catch (Throwable) {
            return $startOfDay ? $fallback->copy()->startOfDay() : $fallback->copy()->endOfDay();
        }

        if ($parsed === false) {
            return $startOfDay ? $fallback->copy()->startOfDay() : $fallback->copy()->endOfDay();
        }

        return $startOfDay ? $parsed->startOfDay() : $parsed->endOfDay();
    }
}
