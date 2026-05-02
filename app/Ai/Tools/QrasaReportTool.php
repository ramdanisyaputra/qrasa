<?php

namespace App\Ai\Tools;

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\JsonSchema\Types\Type as SchemaType;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class QrasaReportTool implements Tool
{
    public function __construct(
        private readonly User $user,
    ) {}

    public function description(): Stringable|string
    {
        return 'Summarize QRasa owner reports and optionally return a qrasa-chart JSON block for revenue trends, branch comparison, top menu items, order sources, or payment methods.';
    }

    public function handle(Request $request): Stringable|string
    {
        $result = $this->buildReport($request->all());

        return json_encode($result, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';
    }

    public function schema(JsonSchema $schema): array
    {
        $optional = static fn (SchemaType $type): SchemaType => $type->nullable()->required();
        $nullableEnum = static fn (array $values): array => [...array_values($values), null];

        return [
            'period' => $optional($schema->string()->enum($nullableEnum(['today', '7d', '30d'])))
                ->description('Report period. Defaults to 7d.'),
            'branch_id' => $optional($schema->integer())
                ->description('Branch id for a single-branch report.'),
            'branch_name' => $optional($schema->string())
                ->description('Branch name when branch_id is unknown.'),
            'include_all_branches' => $optional($schema->boolean())
                ->description('True when the owner asks for all accessible/reportable branches.'),
            'chart' => $optional($schema->string()->enum($nullableEnum(['none', 'auto', 'revenue_trend', 'branch_revenue', 'top_items', 'order_source', 'payment_methods'])))
                ->description('Chart to generate. Use auto when the owner asks for grafik/chart without specifying a chart type.'),
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function buildReport(array $input): array
    {
        $period = in_array(($input['period'] ?? null), ['today', '7d', '30d'], true)
            ? (string) $input['period']
            : '7d';
        $chartKey = in_array(($input['chart'] ?? null), ['none', 'auto', 'revenue_trend', 'branch_revenue', 'top_items', 'order_source', 'payment_methods'], true)
            ? (string) $input['chart']
            : 'auto';

        [$start, $end, $periodLabel] = $this->periodWindow($period);
        $branches = $this->resolveScopedBranches($input);

        if (! $branches instanceof Collection) {
            return $branches;
        }

        $branchIds = $branches->pluck('id')->map(fn ($id): int => (int) $id)->values()->all();

        if ($branchIds === []) {
            return [
                'ok' => false,
                'forbidden' => true,
                'message' => 'Tidak ada cabang dengan akses view-reports untuk dibuatkan laporan.',
            ];
        }

        $ordersPlacedQuery = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$start, $end]);

        $paidOrdersQuery = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$start, $end]);

        $paidRevenue = round((float) (clone $paidOrdersQuery)->sum('total_amount'), 2);
        $totalOrders = (clone $ordersPlacedQuery)->count();
        $paidOrders = (clone $paidOrdersQuery)->count();
        $unpaidValue = round((float) (clone $ordersPlacedQuery)
            ->whereNull('paid_at')
            ->sum('total_amount'), 2);

        $dailyTrend = $this->dailyTrend($branchIds, $start, $end);
        $branchComparison = $this->branchComparison($branches, $branchIds, $start, $end);
        $topItems = $this->topItems($branchIds, $start, $end);
        $orderSources = $this->orderSources($branchIds, $start, $end, $totalOrders);
        $paymentMethods = $this->paymentMethods($branchIds, $start, $end);

        $chart = $chartKey === 'none'
            ? null
            : $this->chartPayload(
                chartKey: $chartKey,
                branchCount: $branches->count(),
                dailyTrend: $dailyTrend,
                branchComparison: $branchComparison,
                topItems: $topItems,
                orderSources: $orderSources,
                paymentMethods: $paymentMethods,
            );

        return [
            'ok' => true,
            'period' => [
                'key' => $period,
                'label' => $periodLabel,
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
            ],
            'scope' => [
                'mode' => $branches->count() > 1 ? 'all_accessible_branches' : 'single_branch',
                'label' => $branches->count() > 1 ? 'Semua cabang dengan akses laporan' : (string) $branches->first()?->name,
                'branches' => $branches
                    ->map(fn (Branch $branch): array => [
                        'id' => (int) $branch->id,
                        'name' => $branch->name,
                    ])
                    ->values()
                    ->all(),
            ],
            'summary' => [
                'paid_revenue' => $paidRevenue,
                'total_orders' => $totalOrders,
                'paid_orders' => $paidOrders,
                'unpaid_order_value' => $unpaidValue,
                'average_paid_order_value' => $paidOrders > 0 ? round($paidRevenue / $paidOrders, 2) : 0.0,
                'payment_rate_percent' => $totalOrders > 0 ? round(($paidOrders / $totalOrders) * 100, 1) : 0.0,
            ],
            'branch_comparison' => $branchComparison,
            'top_items' => $topItems,
            'order_sources' => $orderSources,
            'payment_methods' => $paymentMethods,
            'chart' => $chart,
            'chart_block' => $chart === null
                ? null
                : "```qrasa-chart\n".json_encode($chart, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n```",
            'assistant_instruction' => 'Jelaskan ringkas dalam Bahasa Indonesia. Kalau chart_block tidak null dan user meminta grafik/chart/visual, sertakan chart_block itu persis satu kali di akhir jawaban.',
        ];
    }

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: string}
     */
    private function periodWindow(string $period): array
    {
        $today = CarbonImmutable::now()->startOfDay();

        $start = match ($period) {
            'today' => $today,
            '30d' => $today->subDays(29),
            default => $today->subDays(6),
        };

        return [
            $start,
            CarbonImmutable::now()->endOfDay(),
            match ($period) {
                'today' => 'Hari ini',
                '30d' => '30 hari terakhir',
                default => '7 hari terakhir',
            },
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return Collection<int, Branch>|array<string, mixed>
     */
    private function resolveScopedBranches(array $input): Collection|array
    {
        $branches = $this->reportBranches();

        if ($branches->isEmpty()) {
            return [
                'ok' => false,
                'forbidden' => true,
                'message' => 'Tidak ada cabang dengan akses view-reports.',
            ];
        }

        $includeAllBranches = $this->booleanValue($input['include_all_branches'] ?? false);

        if ($includeAllBranches) {
            return $branches;
        }

        $branchId = $this->positiveInteger($input['branch_id'] ?? null);
        $branchName = $this->nullableString($input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? collect([$branch])
                : [
                    'ok' => false,
                    'forbidden' => true,
                    'message' => 'Cabang laporan yang dipilih tidak bisa diakses.',
                ];
        }

        if ($branchName !== null) {
            $lookup = str($branchName)->lower()->trim()->toString();
            $branch = $branches->first(fn (Branch $branch): bool => str($branch->name)->lower()->trim()->toString() === $lookup
                || str($branch->slug)->lower()->trim()->toString() === $lookup);

            return $branch instanceof Branch
                ? collect([$branch])
                : [
                    'ok' => false,
                    'needs_clarification' => true,
                    'message' => "Cabang {$branchName} tidak ditemukan di akses laporan kamu.",
                    'missing_fields' => ['branch_id'],
                ];
        }

        if ($branches->count() === 1) {
            return $branches;
        }

        return [
            'ok' => false,
            'needs_clarification' => true,
            'message' => 'Mau laporan cabang tertentu atau semua cabang?',
            'missing_fields' => ['branch_id', 'include_all_branches'],
            'available_branches' => $branches
                ->map(fn (Branch $branch): array => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @return Collection<int, Branch>
     */
    private function reportBranches(): Collection
    {
        return $this->user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get()
            ->filter(fn (Branch $branch): bool => $this->user->hasBranchPermission((int) $branch->id, 'view-reports'))
            ->values();
    }

    /**
     * @param  array<int, int>  $branchIds
     * @return array<int, array{date: string, label: string, value: float, orders_count: int}>
     */
    private function dailyTrend(array $branchIds, CarbonImmutable $start, CarbonImmutable $end): array
    {
        $rows = Order::query()
            ->selectRaw('DATE(paid_at) as report_date, COUNT(*) as orders_count, SUM(total_amount) as paid_revenue')
            ->whereIn('branch_id', $branchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$start, $end])
            ->groupBy(DB::raw('DATE(paid_at)'))
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $trend = [];
        $cursor = $start->startOfDay();

        while ($cursor->lessThanOrEqualTo($end)) {
            $key = $cursor->toDateString();
            $row = $rows->get($key);

            $trend[] = [
                'date' => $key,
                'label' => $cursor->translatedFormat('d M'),
                'value' => round((float) ($row->paid_revenue ?? 0), 2),
                'orders_count' => (int) ($row->orders_count ?? 0),
            ];

            $cursor = $cursor->addDay();
        }

        return $trend;
    }

    /**
     * @param  Collection<int, Branch>  $branches
     * @param  array<int, int>  $branchIds
     * @return array<int, array{branch_id: int, branch_name: string, orders_count: int, paid_revenue: float}>
     */
    private function branchComparison(Collection $branches, array $branchIds, CarbonImmutable $start, CarbonImmutable $end): array
    {
        $orderRows = Order::query()
            ->selectRaw('branch_id, COUNT(*) as orders_count')
            ->whereIn('branch_id', $branchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$start, $end])
            ->groupBy('branch_id')
            ->pluck('orders_count', 'branch_id');

        $revenueRows = Order::query()
            ->selectRaw('branch_id, SUM(total_amount) as paid_revenue')
            ->whereIn('branch_id', $branchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$start, $end])
            ->groupBy('branch_id')
            ->pluck('paid_revenue', 'branch_id');

        return $branches
            ->map(fn (Branch $branch): array => [
                'branch_id' => (int) $branch->id,
                'branch_name' => $branch->name,
                'orders_count' => (int) ($orderRows[$branch->id] ?? 0),
                'paid_revenue' => round((float) ($revenueRows[$branch->id] ?? 0), 2),
            ])
            ->sortByDesc('paid_revenue')
            ->values()
            ->all();
    }

    /**
     * @param  array<int, int>  $branchIds
     * @return array<int, array{item_name: string, total_quantity: int, total_revenue: float}>
     */
    private function topItems(array $branchIds, CarbonImmutable $start, CarbonImmutable $end): array
    {
        return OrderItem::query()
            ->selectRaw('item_name, SUM(quantity) as total_quantity, SUM(line_subtotal) as total_revenue')
            ->whereHas('order', function (Builder $query) use ($branchIds, $start, $end): void {
                $query->whereIn('branch_id', $branchIds)
                    ->where('status', '!=', OrderStatus::Cancelled->value)
                    ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$start, $end]);
            })
            ->groupBy('item_name')
            ->orderByDesc('total_quantity')
            ->orderByDesc('total_revenue')
            ->limit(8)
            ->get()
            ->map(fn ($row): array => [
                'item_name' => (string) $row->item_name,
                'total_quantity' => (int) $row->total_quantity,
                'total_revenue' => round((float) $row->total_revenue, 2),
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<int, int>  $branchIds
     * @return array<int, array{order_source: string, label: string, orders_count: int, paid_revenue: float, share_percent: float}>
     */
    private function orderSources(array $branchIds, CarbonImmutable $start, CarbonImmutable $end, int $totalOrders): array
    {
        return Order::query()
            ->selectRaw("COALESCE(NULLIF(order_source, ''), CASE WHEN channel = 'qr' THEN 'qr_menu' ELSE 'manual' END) as source_key, COUNT(*) as orders_count, SUM(total_amount) as paid_revenue")
            ->whereIn('branch_id', $branchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$start, $end])
            ->groupBy(DB::raw("COALESCE(NULLIF(order_source, ''), CASE WHEN channel = 'qr' THEN 'qr_menu' ELSE 'manual' END)"))
            ->orderByDesc('orders_count')
            ->get()
            ->map(fn ($row): array => [
                'order_source' => (string) $row->source_key,
                'label' => str((string) $row->source_key)->replace('_', ' ')->headline()->toString(),
                'orders_count' => (int) $row->orders_count,
                'paid_revenue' => round((float) $row->paid_revenue, 2),
                'share_percent' => $totalOrders > 0 ? round(((int) $row->orders_count / $totalOrders) * 100, 1) : 0.0,
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<int, int>  $branchIds
     * @return array<int, array{method: string, label: string, transactions_count: int, total_amount: float}>
     */
    private function paymentMethods(array $branchIds, CarbonImmutable $start, CarbonImmutable $end): array
    {
        return Payment::query()
            ->selectRaw('method, COUNT(*) as transactions_count, SUM(amount) as total_amount')
            ->where('status', 'paid')
            ->whereBetween(DB::raw('COALESCE(paid_at, created_at)'), [$start, $end])
            ->whereHas('order', fn (Builder $query) => $query->whereIn('branch_id', $branchIds))
            ->groupBy('method')
            ->orderByDesc('total_amount')
            ->get()
            ->map(fn ($row): array => [
                'method' => (string) $row->method,
                'label' => str((string) $row->method)->replace('_', ' ')->headline()->toString(),
                'transactions_count' => (int) $row->transactions_count,
                'total_amount' => round((float) $row->total_amount, 2),
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<int, array<string, mixed>>  $dailyTrend
     * @param  array<int, array<string, mixed>>  $branchComparison
     * @param  array<int, array<string, mixed>>  $topItems
     * @param  array<int, array<string, mixed>>  $orderSources
     * @param  array<int, array<string, mixed>>  $paymentMethods
     * @return array<string, mixed>|null
     */
    private function chartPayload(
        string $chartKey,
        int $branchCount,
        array $dailyTrend,
        array $branchComparison,
        array $topItems,
        array $orderSources,
        array $paymentMethods,
    ): ?array {
        if ($chartKey === 'auto') {
            $chartKey = $branchCount > 1 ? 'branch_revenue' : 'revenue_trend';
        }

        return match ($chartKey) {
            'branch_revenue' => [
                'type' => 'bar',
                'title' => 'Pendapatan Terbayar per Cabang',
                'description' => 'Perbandingan revenue yang sudah dibayar pada periode laporan.',
                'value_kind' => 'currency',
                'data' => collect($branchComparison)
                    ->map(fn (array $row): array => [
                        'label' => (string) $row['branch_name'],
                        'value' => (float) $row['paid_revenue'],
                        'secondary' => (int) $row['orders_count'],
                    ])
                    ->values()
                    ->all(),
            ],
            'top_items' => [
                'type' => 'bar',
                'title' => 'Menu Terlaris',
                'description' => 'Diurutkan dari jumlah item terjual.',
                'value_kind' => 'number',
                'data' => collect($topItems)
                    ->map(fn (array $row): array => [
                        'label' => (string) $row['item_name'],
                        'value' => (int) $row['total_quantity'],
                        'secondary' => (float) $row['total_revenue'],
                    ])
                    ->values()
                    ->all(),
            ],
            'order_source' => [
                'type' => 'bar',
                'title' => 'Order Berdasarkan Sumber',
                'description' => 'Jumlah order per sumber pesanan.',
                'value_kind' => 'number',
                'data' => collect($orderSources)
                    ->map(fn (array $row): array => [
                        'label' => (string) $row['label'],
                        'value' => (int) $row['orders_count'],
                        'secondary' => (float) $row['paid_revenue'],
                    ])
                    ->values()
                    ->all(),
            ],
            'payment_methods' => [
                'type' => 'bar',
                'title' => 'Metode Pembayaran',
                'description' => 'Nominal pembayaran sukses per metode.',
                'value_kind' => 'currency',
                'data' => collect($paymentMethods)
                    ->map(fn (array $row): array => [
                        'label' => (string) $row['label'],
                        'value' => (float) $row['total_amount'],
                        'secondary' => (int) $row['transactions_count'],
                    ])
                    ->values()
                    ->all(),
            ],
            default => [
                'type' => 'line',
                'title' => 'Tren Pendapatan Harian',
                'description' => 'Revenue dari order yang sudah dibayar.',
                'value_kind' => 'currency',
                'data' => collect($dailyTrend)
                    ->map(fn (array $row): array => [
                        'label' => (string) $row['label'],
                        'value' => (float) $row['value'],
                        'secondary' => (int) $row['orders_count'],
                    ])
                    ->values()
                    ->all(),
            ],
        };
    }

    private function nullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $string = trim((string) $value);

        return $string === '' ? null : $string;
    }

    private function positiveInteger(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        $integer = (int) $value;

        return $integer > 0 ? $integer : null;
    }

    private function booleanValue(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_numeric($value)) {
            return (int) $value === 1;
        }

        return in_array(strtolower(trim((string) $value)), ['1', 'true', 'yes', 'ya', 'semua', 'all'], true);
    }
}
