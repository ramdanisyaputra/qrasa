import { Head, router, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Building2,
    ReceiptText,
    Table2,
    Timer,
    TrendingUp,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useMemo } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ComposedChart,
    Legend,
    Line,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { buildBrandChartColors } from '@/lib/brand-chart';
import { formatCurrency, useCurrencyFormatter } from '@/lib/currency';
import type { CurrencyContext } from '@/lib/currency';
import { getEcho } from '@/lib/echo';
import { dashboard } from '@/routes';
import type { BranchBranding } from '@/types';

type MoneyByCurrencyPoint = {
    currency_code: string;
    amount: number;
};

type DashboardMetrics = {
    incoming_orders: number;
    incoming_delta_percent: number | null;
    kitchen_queue: number;
    critical_ready_orders: number;
    active_tables: number;
    total_tables: number;
    gross_today: number;
    gross_today_by_currency: MoneyByCurrencyPoint[];
    order_value_today: number;
    order_value_today_by_currency: MoneyByCurrencyPoint[];
    unpaid_order_value_today: number;
    unpaid_order_value_today_by_currency: MoneyByCurrencyPoint[];
    is_mixed_currency_scope: boolean;
    order_sla_percent: number | null;
    sla_target_minutes: number;
};

type BranchOption = {
    id: number;
    name: string;
    slug?: string | null;
    currency_code: string;
};

type SelectedBranch = {
    id: number;
    name: string;
    slug?: string | null;
    currency_code: string;
} | null;

type DashboardFilters = {
    branch_id: number | null;
    show_all_branches: boolean;
};

type OverviewTrendPoint = {
    date: string;
    label: string;
    gross_revenue: number;
    gross_revenue_by_currency: MoneyByCurrencyPoint[];
    orders_count: number;
};

type HourlyOrderPoint = {
    hour: string;
    label: string;
    orders_count: number;
};

type ChannelBreakdownPoint = {
    channel: string;
    label: string;
    orders_count: number;
    gross_revenue: number;
    gross_revenue_by_currency: MoneyByCurrencyPoint[];
};

type BranchPerformancePoint = {
    branch_id: number;
    branch_name: string;
    currency_code: string;
    orders_count: number;
    gross_revenue: number;
};

type LiveOrder = {
    id: number;
    order_number: string;
    branch_name: string | null;
    table_code: string | null;
    channel: string;
    status: string;
    status_label: string;
    items_summary: string;
    placed_at: string | null;
};

type StatusProgress = {
    status: string;
    label: string;
    count: number;
    percentage: number;
};

type PageProps = {
    branches: BranchOption[];
    selectedBranch: SelectedBranch;
    filters: DashboardFilters;
    metrics: DashboardMetrics;
    overviewTrend: OverviewTrendPoint[];
    hourlyOrders: HourlyOrderPoint[];
    channelBreakdown: ChannelBreakdownPoint[];
    branchPerformance: BranchPerformancePoint[];
    liveOrders: LiveOrder[];
    statusProgress: StatusProgress[];
};

type SharedProps = {
    auth: {
        user: {
            id: number;
        };
    };
    branding: BranchBranding;
    currency: CurrencyContext;
};

type OperationsUpdatedPayload = {
    branch_id: number;
    order_id: number | null;
    reason: string;
    updated_at: string;
};

const numberFormatter = new Intl.NumberFormat('id-ID');

const statusBadgeClass: Record<string, string> = {
    new: 'bg-sky-600 text-white',
    confirmed: 'bg-indigo-600 text-white',
    preparing: 'bg-amber-500 text-white',
    ready: 'bg-violet-600 text-white',
    served: 'bg-emerald-600 text-white',
    completed: 'bg-emerald-700 text-white',
    cancelled: 'bg-rose-600 text-white',
};

const visibleMoneyBreakdown = (
    amounts: MoneyByCurrencyPoint[],
): MoneyByCurrencyPoint[] => amounts.filter((point) => point.amount !== 0);

function MoneyBreakdown({
    amounts,
    formatMoney,
    valueClassName = 'text-2xl font-semibold text-[#1d1d1d]',
    emptyLabel = 'No money recorded',
}: {
    amounts: MoneyByCurrencyPoint[];
    formatMoney: (amount: number, currencyCode?: string | null) => string;
    valueClassName?: string;
    emptyLabel?: string;
}) {
    const visibleAmounts = visibleMoneyBreakdown(amounts);

    if (visibleAmounts.length === 0) {
        return <p className={valueClassName}>{emptyLabel}</p>;
    }

    return (
        <div className="mt-2 space-y-1">
            {visibleAmounts.map((point) => (
                <p key={point.currency_code} className={valueClassName}>
                    {formatMoney(point.amount, point.currency_code)}
                </p>
            ))}
            {visibleAmounts.length > 1 ? (
                <p className="text-xs font-medium text-neutral-500">
                    Separated by branch currency
                </p>
            ) : null}
        </div>
    );
}

function MetricCard({
    icon,
    title,
    value,
    caption,
}: {
    icon: ReactNode;
    title: string;
    value: string;
    caption: string;
}) {
    return (
        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                        {title}
                    </p>
                    <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                        {value}
                    </p>
                    <p className="mt-2 text-xs text-neutral-600">{caption}</p>
                </div>
                <div className="rounded-2xl border border-[#f3dce0] bg-[#fff7f8] p-3 text-[#8f1e31]">
                    {icon}
                </div>
            </div>
        </article>
    );
}

function ChartCard({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
            <div className="mb-4">
                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                    {title}
                </h2>
                <p className="mt-1 text-sm text-neutral-500">{description}</p>
            </div>
            {children}
        </article>
    );
}

function ChartEmptyState({ message }: { message: string }) {
    return (
        <div className="grid h-[320px] place-items-center rounded-2xl border border-dashed border-[#efd3d8] bg-[#fff9fa] px-6 text-center text-sm text-neutral-500">
            {message}
        </div>
    );
}

export default function DashboardPage() {
    const currencyFormatter = useCurrencyFormatter();
    const currencyCompactFormatter = useCurrencyFormatter(undefined, {
        notation: 'compact',
        maximumFractionDigits: 1,
    });
    const {
        branches,
        selectedBranch,
        filters,
        metrics,
        overviewTrend,
        hourlyOrders,
        channelBreakdown,
        branchPerformance,
        liveOrders,
        statusProgress,
        branding,
        currency,
        auth: {
            user: { id: userId },
        },
    } = usePage<PageProps & SharedProps>().props;
    const formatScopedMoney = useMemo(
        () =>
            (amount: number, currencyCode?: string | null): string =>
                formatCurrency(
                    amount,
                    currencyCode ?? currency?.code,
                    currency?.locale,
                ),
        [currency?.code, currency?.locale],
    );
    const formatMoneyBreakdown = useMemo(
        () =>
            (amounts: MoneyByCurrencyPoint[]): string => {
                const visibleAmounts = visibleMoneyBreakdown(amounts);

                if (visibleAmounts.length === 0) {
                    return '0';
                }

                return visibleAmounts
                    .map((point) =>
                        formatScopedMoney(point.amount, point.currency_code),
                    )
                    .join(' + ');
            },
        [formatScopedMoney],
    );
    const chartColors = useMemo(
        () =>
            buildBrandChartColors(
                branding.primary_color,
                branding.secondary_color,
            ),
        [branding.primary_color, branding.secondary_color],
    );
    const chartPalette = chartColors.palette;
    const primaryChartColor = chartColors.primary;
    const secondaryChartColor = chartColors.secondary;
    const revenueBarColor = chartColors.mutedPrimary;
    const chartGridColor = chartColors.grid;
    const progressTrackColor = chartColors.track;
    const isMixedCurrencyScope = metrics.is_mixed_currency_scope;

    useEffect(() => {
        const echo = getEcho();

        if (echo === null) {
            return;
        }

        const channel = echo.private(`users.${userId}`);

        const handleOperationsUpdated = (
            payload: OperationsUpdatedPayload,
        ): void => {
            if (
                !filters.show_all_branches &&
                typeof filters.branch_id === 'number' &&
                payload.branch_id !== filters.branch_id
            ) {
                return;
            }

            router.reload({
                only: [
                    'metrics',
                    'overviewTrend',
                    'hourlyOrders',
                    'channelBreakdown',
                    'branchPerformance',
                    'liveOrders',
                    'statusProgress',
                ],
            });
        };

        channel.listen('.operations.updated', handleOperationsUpdated);

        return () => {
            channel.stopListening(
                '.operations.updated',
                handleOperationsUpdated,
            );
        };
    }, [filters.branch_id, filters.show_all_branches, userId]);

    const occupancyPercent = useMemo(() => {
        if (metrics.total_tables === 0) {
            return 0;
        }

        return Math.round((metrics.active_tables / metrics.total_tables) * 100);
    }, [metrics.active_tables, metrics.total_tables]);

    const activeScopeLabel = useMemo(() => {
        if (filters.show_all_branches) {
            return 'All branches';
        }

        return selectedBranch?.name ?? branches[0]?.name ?? 'Active branch';
    }, [branches, filters.show_all_branches, selectedBranch]);

    const incomingDeltaText = useMemo(() => {
        if (metrics.incoming_delta_percent === null) {
            return 'No comparison with yesterday yet';
        }

        const prefix = metrics.incoming_delta_percent > 0 ? '+' : '';

        return `${prefix}${metrics.incoming_delta_percent}% vs yesterday`;
    }, [metrics.incoming_delta_percent]);

    const topChannel = useMemo(
        () => channelBreakdown[0] ?? null,
        [channelBreakdown],
    );

    const topBranch = useMemo(
        () => branchPerformance[0] ?? null,
        [branchPerformance],
    );

    const showBranchComparison =
        filters.show_all_branches && branchPerformance.length > 1;

    const topPerformanceCaption = useMemo(() => {
        if (showBranchComparison && topBranch) {
            if (isMixedCurrencyScope) {
                return `${numberFormatter.format(topBranch.orders_count)} orders in 7 days • ${formatScopedMoney(topBranch.gross_revenue, topBranch.currency_code)}`;
            }

            return `${currencyFormatter.format(topBranch.gross_revenue)} in 7 days`;
        }

        if (topChannel) {
            const channelValue = isMixedCurrencyScope
                ? formatMoneyBreakdown(topChannel.gross_revenue_by_currency)
                : currencyFormatter.format(topChannel.gross_revenue);

            return `${numberFormatter.format(topChannel.orders_count)} orders • value ${channelValue} in 7 days`;
        }

        return 'No dominant transactions';
    }, [
        currencyFormatter,
        formatMoneyBreakdown,
        formatScopedMoney,
        isMixedCurrencyScope,
        showBranchComparison,
        topBranch,
        topChannel,
    ]);

    const totalOrdersLastTwelveHours = useMemo(
        () => hourlyOrders.reduce((sum, point) => sum + point.orders_count, 0),
        [hourlyOrders],
    );

    const totalActiveOrders = useMemo(
        () => statusProgress.reduce((sum, point) => sum + point.count, 0),
        [statusProgress],
    );

    const hasOverviewTrend = overviewTrend.some(
        (point) =>
            (isMixedCurrencyScope ? point.orders_count : point.gross_revenue) >
                0 || point.orders_count > 0,
    );
    const hasHourlyOrders = hourlyOrders.some(
        (point) => point.orders_count > 0,
    );
    const hasChannelData = channelBreakdown.some(
        (point) => point.orders_count > 0,
    );
    const hasBranchPerformance = branchPerformance.some(
        (point) => point.gross_revenue > 0 || point.orders_count > 0,
    );

    return (
        <>
            <Head title="Operations Dashboard" />

            <div className="flex h-full flex-1 flex-col gap-6 overflow-x-auto rounded-xl p-4 md:p-6">
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_68%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="grid gap-6 xl:grid-cols-[1.35fr_0.95fr]">
                        <div>
                            <p className="text-xs tracking-[0.16em] text-[#8f1e31] uppercase">
                                Operational Overview
                            </p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Restaurant Operations Dashboard
                            </h1>
                            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">
                                Monitor incoming orders, sales, branch
                                performance, and kitchen flow in one concise
                                view.
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="rounded-full border border-[#f0d3d8] bg-white px-3 py-1 text-xs font-medium text-[#8f1e31]">
                                    {activeScopeLabel}
                                </span>
                                <span className="rounded-full border border-[#f0d3d8] bg-white px-3 py-1 text-xs font-medium text-neutral-600">
                                    Real-time operations
                                </span>
                                <span className="rounded-full border border-[#f0d3d8] bg-white px-3 py-1 text-xs font-medium text-neutral-600">
                                    7-day summary + last 12 hours
                                </span>
                            </div>

                            <p className="mt-5 text-sm text-neutral-500">
                                Dashboard data is scoped to {activeScopeLabel}.
                            </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    Paid revenue today
                                </p>
                                {isMixedCurrencyScope ? (
                                    <>
                                        <MoneyBreakdown
                                            amounts={
                                                metrics.gross_today_by_currency
                                            }
                                            formatMoney={formatScopedMoney}
                                            valueClassName="text-xl font-semibold text-[#1d1d1d]"
                                            emptyLabel="No paid revenue"
                                        />
                                        <p className="mt-2 text-xs leading-5 text-neutral-500">
                                            Order value{' '}
                                            {formatMoneyBreakdown(
                                                metrics.order_value_today_by_currency,
                                            )}
                                            ; unpaid{' '}
                                            {formatMoneyBreakdown(
                                                metrics.unpaid_order_value_today_by_currency,
                                            )}
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">
                                            {currencyFormatter.format(
                                                metrics.gross_today,
                                            )}
                                        </p>
                                        <p className="mt-1 text-xs text-neutral-500">
                                            Order value today{' '}
                                            {currencyFormatter.format(
                                                metrics.order_value_today,
                                            )}{' '}
                                            • unpaid{' '}
                                            {currencyFormatter.format(
                                                metrics.unpaid_order_value_today,
                                            )}
                                        </p>
                                    </>
                                )}
                            </div>

                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    SLA orders
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-[#b11226]">
                                    {metrics.order_sla_percent !== null
                                        ? `${metrics.order_sla_percent}%`
                                        : '-'}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    Target completion under{' '}
                                    {metrics.sla_target_minutes} minutes
                                </p>
                            </div>

                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    12-hour traffic
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">
                                    {numberFormatter.format(
                                        totalOrdersLastTwelveHours,
                                    )}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    Total orders recorded in the last 12 hours
                                </p>
                            </div>

                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    {showBranchComparison
                                        ? 'Leading branch'
                                        : 'Top channel'}
                                </p>
                                <p className="mt-2 text-lg font-semibold text-[#1d1d1d]">
                                    {showBranchComparison
                                        ? (topBranch?.branch_name ?? 'No data')
                                        : (topChannel?.label ?? 'No data')}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    {topPerformanceCaption}
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        icon={<ReceiptText className="size-5" />}
                        title="Order In"
                        value={numberFormatter.format(metrics.incoming_orders)}
                        caption={incomingDeltaText}
                    />
                    <MetricCard
                        icon={<BarChart3 className="size-5" />}
                        title="Kitchen Queue"
                        value={numberFormatter.format(metrics.kitchen_queue)}
                        caption={`${numberFormatter.format(metrics.critical_ready_orders)} orders ready to serve`}
                    />
                    <MetricCard
                        icon={<Table2 className="size-5" />}
                        title="Active Tables"
                        value={`${numberFormatter.format(metrics.active_tables)} / ${numberFormatter.format(metrics.total_tables)}`}
                        caption={`${occupancyPercent}% table occupancy`}
                    />
                    <MetricCard
                        icon={<Timer className="size-5" />}
                        title="Active Statuses"
                        value={numberFormatter.format(totalActiveOrders)}
                        caption="Total orders still in progress"
                    />
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.45fr_0.95fr]">
                    <ChartCard
                        title={
                            isMixedCurrencyScope
                                ? 'Orders Over the Last 7 Days'
                                : 'Paid Revenue and Orders Over the Last 7 Days'
                        }
                        description={
                            isMixedCurrencyScope
                                ? `Revenue is separated by branch currency, so this chart uses order count for ${activeScopeLabel.toLowerCase()}.`
                                : `Bar shows payments that already paid, line shows incoming orders for ${activeScopeLabel.toLowerCase()}.`
                        }
                    >
                        {hasOverviewTrend ? (
                            isMixedCurrencyScope ? (
                                <ResponsiveContainer width="100%" height={320}>
                                    <BarChart
                                        data={overviewTrend}
                                        margin={{
                                            top: 8,
                                            right: 12,
                                            left: 0,
                                            bottom: 8,
                                        }}
                                    >
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            stroke={chartGridColor}
                                            vertical={false}
                                        />
                                        <XAxis
                                            dataKey="label"
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                            allowDecimals={false}
                                        />
                                        <Tooltip
                                            formatter={(value) => [
                                                `${numberFormatter.format(Number(value))} orders`,
                                                'Order count',
                                            ]}
                                            labelFormatter={(_, payload) =>
                                                payload?.[0]?.payload?.date ??
                                                ''
                                            }
                                        />
                                        <Bar
                                            dataKey="orders_count"
                                            name="Order count"
                                            radius={[10, 10, 0, 0]}
                                            fill={primaryChartColor}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <ResponsiveContainer width="100%" height={320}>
                                    <ComposedChart
                                        data={overviewTrend}
                                        margin={{
                                            top: 8,
                                            right: 12,
                                            left: 0,
                                            bottom: 8,
                                        }}
                                    >
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            stroke={chartGridColor}
                                            vertical={false}
                                        />
                                        <XAxis
                                            dataKey="label"
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            yAxisId="left"
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                            tickFormatter={(value) =>
                                                currencyCompactFormatter.format(
                                                    Number(value),
                                                )
                                            }
                                        />
                                        <YAxis
                                            yAxisId="right"
                                            orientation="right"
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                            allowDecimals={false}
                                        />
                                        <Tooltip
                                            formatter={(value, name) => {
                                                if (name === 'Paid revenue') {
                                                    return [
                                                        currencyFormatter.format(
                                                            Number(value),
                                                        ),
                                                        name,
                                                    ];
                                                }

                                                return [
                                                    `${numberFormatter.format(Number(value))} order`,
                                                    name,
                                                ];
                                            }}
                                            labelFormatter={(_, payload) =>
                                                payload?.[0]?.payload?.date ??
                                                ''
                                            }
                                        />
                                        <Legend />
                                        <Bar
                                            yAxisId="left"
                                            dataKey="gross_revenue"
                                            name="Paid revenue"
                                            radius={[10, 10, 0, 0]}
                                            fill={revenueBarColor}
                                        />
                                        <Line
                                            yAxisId="right"
                                            type="monotone"
                                            dataKey="orders_count"
                                            name="Order count"
                                            stroke={primaryChartColor}
                                            strokeWidth={3}
                                            dot={{
                                                r: 4,
                                                fill: primaryChartColor,
                                            }}
                                            activeDot={{
                                                r: 6,
                                                fill: primaryChartColor,
                                            }}
                                        />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            )
                        ) : (
                            <ChartEmptyState message="No orders or paid payments in the last 7 days." />
                        )}
                    </ChartCard>

                    <ChartCard
                        title="Order Channel Mix"
                        description="See whether sales are driven more by QR Menu or cashier input."
                    >
                        {hasChannelData ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <PieChart>
                                    <Pie
                                        data={channelBreakdown}
                                        dataKey="orders_count"
                                        nameKey="label"
                                        cx="50%"
                                        cy="48%"
                                        innerRadius={62}
                                        outerRadius={98}
                                        paddingAngle={3}
                                    >
                                        {channelBreakdown.map(
                                            (entry, index) => (
                                                <Cell
                                                    key={entry.channel}
                                                    fill={
                                                        chartPalette[
                                                            index %
                                                                chartPalette.length
                                                        ]
                                                    }
                                                />
                                            ),
                                        )}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value, _, payload) => [
                                            `${numberFormatter.format(Number(value))} orders`,
                                            (
                                                payload?.payload as
                                                    | ChannelBreakdownPoint
                                                    | undefined
                                            )?.label ?? 'Channel',
                                        ]}
                                    />
                                    <Legend
                                        verticalAlign="bottom"
                                        height={36}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No channel distribution to display." />
                        )}
                    </ChartCard>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                    <ChartCard
                        title="Order Traffic Over the Last 12 Hours"
                        description="Quickly spot busy hours for today's operation needs."
                    >
                        {hasHourlyOrders ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={hourlyOrders}
                                    margin={{
                                        top: 8,
                                        right: 8,
                                        left: 0,
                                        bottom: 8,
                                    }}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke={chartGridColor}
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                        interval={1}
                                    />
                                    <YAxis
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                        allowDecimals={false}
                                    />
                                    <Tooltip
                                        formatter={(value) => [
                                            `${numberFormatter.format(Number(value))} orders`,
                                            'Traffic',
                                        ]}
                                        labelFormatter={(_, payload) =>
                                            payload?.[0]?.payload?.hour ?? ''
                                        }
                                    />
                                    <Bar
                                        dataKey="orders_count"
                                        radius={[10, 10, 0, 0]}
                                        fill={primaryChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No incoming orders in the last 12 hours." />
                        )}
                    </ChartCard>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="size-4 text-[#8f1e31]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Active Operation Status
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            A snapshot of queues currently in progress.
                        </p>

                        <div className="mt-5 space-y-4">
                            {statusProgress.map((progress, index) => (
                                <div key={progress.status}>
                                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="block size-2.5 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        chartPalette[
                                                            index %
                                                                chartPalette.length
                                                        ],
                                                }}
                                            />
                                            <span className="text-neutral-700">
                                                {progress.label}
                                            </span>
                                        </div>
                                        <span className="font-medium text-[#1d1d1d]">
                                            {numberFormatter.format(
                                                progress.count,
                                            )}{' '}
                                            orders
                                        </span>
                                    </div>
                                    <div
                                        className="h-2 rounded-full"
                                        style={{
                                            backgroundColor: progressTrackColor,
                                        }}
                                    >
                                        <div
                                            className="h-2 rounded-full"
                                            style={{
                                                backgroundColor:
                                                    chartPalette[
                                                        index %
                                                            chartPalette.length
                                                    ],
                                                width: `${progress.percentage}%`,
                                            }}
                                        />
                                    </div>
                                    <p className="mt-1 text-[11px] text-neutral-500">
                                        {progress.percentage}% of active orders
                                    </p>
                                </div>
                            ))}

                            {statusProgress.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-[#efd3d8] bg-[#fff9fa] px-4 py-5 text-sm text-neutral-500">
                                    No active order statuses to display.
                                </p>
                            ) : null}
                        </div>
                    </article>
                </section>

                {showBranchComparison ? (
                    <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
                        <ChartCard
                            title={
                                isMixedCurrencyScope
                                    ? 'Branch Orders Over the Last 7 Days'
                                    : 'Branch Performance Over the Last 7 Days'
                            }
                            description={
                                isMixedCurrencyScope
                                    ? 'Branches use different currencies, so the chart compares order volume.'
                                    : 'Quickly compare branches to see which ones are most active.'
                            }
                        >
                            {hasBranchPerformance ? (
                                <ResponsiveContainer width="100%" height={320}>
                                    <BarChart
                                        data={branchPerformance}
                                        layout="vertical"
                                        margin={{
                                            top: 8,
                                            right: 16,
                                            left: 12,
                                            bottom: 8,
                                        }}
                                    >
                                        <CartesianGrid
                                            strokeDasharray="3 3"
                                            stroke={chartGridColor}
                                            horizontal={false}
                                        />
                                        <XAxis
                                            type="number"
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                            tickFormatter={(value) =>
                                                isMixedCurrencyScope
                                                    ? numberFormatter.format(
                                                          Number(value),
                                                      )
                                                    : currencyCompactFormatter.format(
                                                          Number(value),
                                                      )
                                            }
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="branch_name"
                                            width={120}
                                            tick={{
                                                fill: '#6b7280',
                                                fontSize: 12,
                                            }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <Tooltip
                                            formatter={(value, name) => {
                                                if (
                                                    name === 'Revenue' &&
                                                    !isMixedCurrencyScope
                                                ) {
                                                    return [
                                                        currencyFormatter.format(
                                                            Number(value),
                                                        ),
                                                        name,
                                                    ];
                                                }

                                                return [
                                                    `${numberFormatter.format(Number(value))} order`,
                                                    'Orders',
                                                ];
                                            }}
                                        />
                                        <Legend />
                                        <Bar
                                            dataKey={
                                                isMixedCurrencyScope
                                                    ? 'orders_count'
                                                    : 'gross_revenue'
                                            }
                                            name={
                                                isMixedCurrencyScope
                                                    ? 'Orders'
                                                    : 'Revenue'
                                            }
                                            radius={[0, 10, 10, 0]}
                                            fill={secondaryChartColor}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <ChartEmptyState message="No branch performance to compare." />
                            )}
                        </ChartCard>

                        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                            <div className="flex items-center gap-2">
                                <Building2 className="size-4 text-[#2754c5]" />
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    Branch Overview
                                </h2>
                            </div>
                            <p className="mt-1 text-sm text-neutral-500">
                                Short highlights to help owners set priorities.
                            </p>

                            <div className="mt-5 space-y-3">
                                {branchPerformance.map((branch) => (
                                    <div
                                        key={branch.branch_id}
                                        className="rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-medium text-[#1d1d1d]">
                                                    {branch.branch_name}
                                                </p>
                                                <p className="text-sm text-neutral-500">
                                                    {numberFormatter.format(
                                                        branch.orders_count,
                                                    )}{' '}
                                                    orders in 7 days
                                                </p>
                                            </div>
                                            <p className="text-sm font-semibold text-[#1d1d1d]">
                                                {formatScopedMoney(
                                                    branch.gross_revenue,
                                                    branch.currency_code,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </article>
                    </section>
                ) : null}

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Latest Active Orders
                            </h2>
                            <p className="mt-1 text-sm text-neutral-500">
                                A quick focus view for orders still moving
                                through operations.
                            </p>
                        </div>
                        <span className="rounded-full border border-[#e9c3cb] px-3 py-1 text-xs font-medium text-neutral-600">
                            Real-time
                        </span>
                    </div>

                    {liveOrders.length > 0 ? (
                        <div className="grid gap-3 lg:grid-cols-2">
                            {liveOrders.map((order) => (
                                <article
                                    key={order.id}
                                    className="rounded-xl border border-[#f2d7dc] bg-[#fffcfc] px-4 py-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-semibold text-[#202020]">
                                                {order.branch_name ??
                                                    activeScopeLabel}{' '}
                                                • Table{' '}
                                                {order.table_code ?? '-'}
                                            </p>
                                            <p className="mt-1 text-xs text-neutral-600">
                                                {order.items_summary}
                                            </p>
                                            <p className="mt-2 text-[11px] text-neutral-500">
                                                #{order.order_number} •{' '}
                                                {order.channel.toUpperCase()} •{' '}
                                                {order.placed_at
                                                    ? new Date(
                                                          order.placed_at,
                                                      ).toLocaleString('id-ID')
                                                    : '-'}
                                            </p>
                                        </div>
                                        <span
                                            className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusBadgeClass[order.status] ?? 'bg-neutral-600 text-white'}`}
                                        >
                                            {order.status_label}
                                        </span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border border-dashed border-[#efd3d8] bg-[#fff9fa] px-4 py-6 text-sm text-neutral-500">
                            No active orders right now.
                        </p>
                    )}
                </section>
            </div>
        </>
    );
}

DashboardPage.layout = () => ({
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
});
