import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    CreditCard,
    Download,
    DollarSign,
    FileText,
    Percent,
    PieChart as PieChartIcon,
    ShoppingBag,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buildBrandChartColors } from '@/lib/brand-chart';
import { useCurrencyFormatter } from '@/lib/currency';
import reports, { index as reportsIndex } from '@/routes/reports';
import type { BranchBranding } from '@/types';

type BranchOption = {
    id: number;
    name: string;
    slug: string;
};

type SelectedBranch = {
    id: number;
    name: string;
    slug: string;
};

type Filters = {
    branch_id: number | null;
    date_from: string;
    date_to: string;
};

type Summary = {
    gross_revenue: number;
    placed_order_value: number;
    unpaid_order_value: number;
    total_orders: number;
    paid_orders: number;
    cancelled_orders: number;
    total_transactions: number;
    average_order_value: number;
    payment_rate: number;
    tax_collected: number;
    service_collected: number;
};

type TrendPoint = {
    date: string;
    label: string;
    orders_count: number;
    gross_revenue: number;
};

type ChannelPoint = {
    channel: string;
    label: string;
    orders_count: number;
    gross_revenue: number;
    share_percent: number;
};

type OrderSourcePoint = {
    order_source: string;
    label: string;
    orders_count: number;
    gross_revenue: number;
    share_percent: number;
};

type PaymentMethodPoint = {
    method: string;
    label: string;
    transactions_count: number;
    total_amount: number;
    share_percent: number;
};

type StatusPoint = {
    status: string;
    label: string;
    orders_count: number;
    share_percent: number;
};

type TopItem = {
    item_name: string;
    total_quantity: number;
    total_revenue: number;
};

type TaxConfiguration = {
    tax_label: string;
    service_label: string;
    is_tax_active: boolean;
    is_service_charge_active: boolean;
    can_manage: boolean;
    settings_url: string | null;
};

type InsightValue = {
    label?: string;
    item_name?: string;
    share_percent?: number;
    gross_revenue?: number;
    total_amount?: number;
    total_quantity?: number;
    total_revenue?: number;
} | null;

type Insights = {
    top_channel: InsightValue;
    top_order_source: InsightValue;
    top_payment_method: InsightValue;
    best_selling_item: InsightValue;
};

type Props = {
    branches: BranchOption[];
    selectedBranch: SelectedBranch;
    filters: Filters;
    period_label: string;
    summary: Summary;
    trend: TrendPoint[];
    channelBreakdown: ChannelPoint[];
    orderSourceBreakdown: OrderSourcePoint[];
    paymentMethods: PaymentMethodPoint[];
    statusBreakdown: StatusPoint[];
    topItems: TopItem[];
    insights: Insights;
    taxConfiguration: TaxConfiguration;
};

type SharedProps = {
    branding: BranchBranding;
};

const numberFormatter = new Intl.NumberFormat('id-ID');

export default function ReportsIndex({
    selectedBranch,
    filters,
    period_label,
    summary,
    trend,
    channelBreakdown,
    orderSourceBreakdown,
    paymentMethods,
    statusBreakdown,
    topItems,
    insights,
    taxConfiguration,
}: Props) {
    const { branding } = usePage<Props & SharedProps>().props;
    const currencyFormatter = useCurrencyFormatter();
    const currencyShortFormatter = useCurrencyFormatter(undefined, {
        notation: 'compact',
        maximumFractionDigits: 1,
    });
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
    const mutedChartColor = chartColors.mutedPrimary;
    const chartGridColor = chartColors.grid;
    const chartCursorColor = chartColors.cursor;
    const exportUrl = reports.export.url({
        query: {
            branch_id: filters.branch_id ?? undefined,
            date_from: filters.date_from,
            date_to: filters.date_to,
        },
    });

    const topItemsPreview = topItems.slice(0, 5);
    const topItemsChart = topItems.slice(0, 6).map((item) => ({
        ...item,
        short_name:
            item.item_name.length > 18
                ? `${item.item_name.slice(0, 18)}...`
                : item.item_name,
    }));

    return (
        <>
            <Head title="Reports" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div>
                            <Heading
                                variant="small"
                                title="Reports"
                                description="Monitor branch performance, payment patterns, and sales composition in an owner-ready view."
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                    {selectedBranch.name}
                                </Badge>
                                <Badge className="border border-[#d7e4ff] bg-[#eef5ff] text-[#2754c5]">
                                    {period_label}
                                </Badge>
                            </div>
                        </div>

                        <Button
                            asChild
                            variant="outline"
                            className="border-[#ebd5d9] bg-white text-[#8f1020] hover:bg-[#fff5f7]"
                        >
                            <a href={exportUrl}>
                                <Download className="size-4" />
                                Export Excel
                            </a>
                        </Button>
                    </div>

                    <Form
                        action={reportsIndex.url()}
                        method="get"
                        className="mt-5 grid gap-3 lg:grid-cols-[1fr_1fr_auto]"
                    >
                        <input
                            type="hidden"
                            name="branch_id"
                            value={filters.branch_id ?? ''}
                        />

                        <div className="grid gap-2">
                            <label
                                htmlFor="date_from"
                                className="text-sm font-medium text-[#1d1d1d]"
                            >
                                From date
                            </label>
                            <input
                                id="date_from"
                                name="date_from"
                                type="date"
                                defaultValue={filters.date_from}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            />
                        </div>

                        <div className="grid gap-2">
                            <label
                                htmlFor="date_to"
                                className="text-sm font-medium text-[#1d1d1d]"
                            >
                                To date
                            </label>
                            <input
                                id="date_to"
                                name="date_to"
                                type="date"
                                defaultValue={filters.date_to}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            />
                        </div>

                        <div className="flex items-end">
                            <Button
                                type="submit"
                                className="w-full bg-[#b11226] text-white hover:bg-[#920f1f] lg:w-auto"
                            >
                                Apply Filter
                            </Button>
                        </div>
                    </Form>
                </section>

                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                    <MetricCard
                        icon={<DollarSign className="size-4" />}
                        accentClassName="bg-[#fdeef1] text-[#b11226]"
                        badgeLabel="Paid"
                        badgeClassName="border-emerald-200 bg-emerald-50 text-emerald-700"
                        label="Paid revenue"
                        value={currencyFormatter.format(summary.gross_revenue)}
                        helper={`Order value ${currencyFormatter.format(summary.placed_order_value)} • unpaid ${currencyFormatter.format(summary.unpaid_order_value)}`}
                    />
                    <MetricCard
                        icon={<ShoppingBag className="size-4" />}
                        accentClassName="bg-[#eef5ff] text-[#2754c5]"
                        badgeLabel="Order"
                        badgeClassName="border-sky-200 bg-sky-50 text-sky-700"
                        label="Active orders"
                        value={numberFormatter.format(summary.total_orders)}
                        helper={`${numberFormatter.format(summary.paid_orders)} orders already paid`}
                    />
                    <MetricCard
                        icon={<CreditCard className="size-4" />}
                        accentClassName="bg-[#ecfaf2] text-[#0d8f4a]"
                        badgeLabel="Transactions"
                        badgeClassName="border-emerald-200 bg-emerald-50 text-emerald-700"
                        label="Payments recorded"
                        value={numberFormatter.format(
                            summary.total_transactions,
                        )}
                        helper={`Average ${currencyFormatter.format(summary.average_order_value)}`}
                    />
                    <MetricCard
                        icon={<Percent className="size-4" />}
                        accentClassName="bg-[#fff6e8] text-[#c97a13]"
                        badgeLabel="Tax"
                        badgeClassName="border-amber-200 bg-amber-50 text-amber-700"
                        label="Tax & service"
                        value={currencyFormatter.format(
                            summary.tax_collected + summary.service_collected,
                        )}
                        helper={`Tax ${currencyFormatter.format(summary.tax_collected)}`}
                    />
                    <MetricCard
                        icon={<Wallet className="size-4" />}
                        accentClassName="bg-[#eef9f4] text-[#0d8f4a]"
                        badgeLabel="Payment"
                        badgeClassName="border-emerald-200 bg-emerald-50 text-emerald-700"
                        label="Payment rate"
                        value={`${summary.payment_rate.toFixed(1)}%`}
                        helper="Orders in this period that are already paid"
                    />
                    <MetricCard
                        icon={<FileText className="size-4" />}
                        accentClassName="bg-[#fff3f5] text-[#8f1e31]"
                        badgeLabel="Cancel"
                        badgeClassName="border-rose-200 bg-rose-50 text-rose-700"
                        label="Cancelled orders"
                        value={numberFormatter.format(summary.cancelled_orders)}
                    />
                </section>

                <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <InsightCard
                        title="Dominant Channel"
                        value={insights.top_channel?.label ?? 'No data'}
                        description={
                            insights.top_channel
                                ? `${insights.top_channel.share_percent?.toFixed(1) ?? '0'}% order • order value ${currencyFormatter.format(insights.top_channel.gross_revenue ?? 0)}`
                                : 'This filter does not have a dominant sales channel yet.'
                        }
                    />
                    <InsightCard
                        title="Main Order Source"
                        value={insights.top_order_source?.label ?? 'No data'}
                        description={
                            insights.top_order_source
                                ? `${insights.top_order_source.share_percent?.toFixed(1) ?? '0'}% order • order value ${currencyFormatter.format(insights.top_order_source.gross_revenue ?? 0)}`
                                : 'No dominant order source in this period.'
                        }
                    />
                    <InsightCard
                        title="Main Payment Method"
                        value={insights.top_payment_method?.label ?? 'No data'}
                        description={
                            insights.top_payment_method
                                ? `${insights.top_payment_method.share_percent?.toFixed(1) ?? '0'}% amount • ${currencyFormatter.format(insights.top_payment_method.total_amount ?? 0)}`
                                : 'No payments in this period.'
                        }
                    />
                    <InsightCard
                        title="Best-Selling Menu"
                        value={
                            insights.best_selling_item?.item_name ?? 'No data'
                        }
                        description={
                            insights.best_selling_item
                                ? `${numberFormatter.format(insights.best_selling_item.total_quantity ?? 0)} servings • ${currencyFormatter.format(insights.best_selling_item.total_revenue ?? 0)}`
                                : 'No dominant menu in this period.'
                        }
                    />
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.45fr_0.95fr]">
                    <ChartCard
                        icon={<BarChart3 className="size-4 text-[#b11226]" />}
                        title="Daily Paid Revenue Trend"
                        description={`Daily paid payments for ${selectedBranch.name}. Unpaid order value still appears in the summary cards.`}
                    >
                        {trend.some((point) => point.gross_revenue > 0) ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={trend}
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
                                    />
                                    <YAxis
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(value) =>
                                            currencyShortFormatter.format(
                                                Number(value),
                                            )
                                        }
                                    />
                                    <Tooltip
                                        cursor={{ fill: chartCursorColor }}
                                        formatter={(value) => [
                                            currencyFormatter.format(
                                                Number(value),
                                            ),
                                            'Paid revenue',
                                        ]}
                                        labelFormatter={(_, payload) =>
                                            payload?.[0]?.payload?.date ?? ''
                                        }
                                    />
                                    <Bar
                                        dataKey="gross_revenue"
                                        radius={[10, 10, 0, 0]}
                                        fill={primaryChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No paid payments in this date range." />
                        )}
                    </ChartCard>

                    <ChartCard
                        icon={
                            <PieChartIcon className="size-4 text-[#2754c5]" />
                        }
                        title="Channel Mix"
                        description="Channel comparison by order count, not paid payments."
                    >
                        {channelBreakdown.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <PieChart>
                                    <Pie
                                        data={channelBreakdown}
                                        dataKey="orders_count"
                                        nameKey="label"
                                        cx="50%"
                                        cy="48%"
                                        innerRadius={58}
                                        outerRadius={96}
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
                                        formatter={(value) => [
                                            `${numberFormatter.format(Number(value))} orders`,
                                            'Count',
                                        ]}
                                    />
                                    <Legend
                                        verticalAlign="bottom"
                                        height={36}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No channel data in this range." />
                        )}
                    </ChartCard>
                </section>

                <section className="grid gap-6 xl:grid-cols-2">
                    <ChartCard
                        icon={
                            <PieChartIcon className="size-4 text-[#8f1e31]" />
                        }
                        title="Order Sources"
                        description="Compare orders from QR Menu, dine-in, takeaway, Gojek, and Grab."
                    >
                        {orderSourceBreakdown.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <PieChart>
                                    <Pie
                                        data={orderSourceBreakdown}
                                        dataKey="orders_count"
                                        nameKey="label"
                                        cx="50%"
                                        cy="48%"
                                        innerRadius={58}
                                        outerRadius={96}
                                        paddingAngle={3}
                                    >
                                        {orderSourceBreakdown.map(
                                            (entry, index) => (
                                                <Cell
                                                    key={entry.order_source}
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
                                        formatter={(value) => [
                                            `${numberFormatter.format(Number(value))} orders`,
                                            'Count',
                                        ]}
                                    />
                                    <Legend
                                        verticalAlign="bottom"
                                        height={36}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No order sources in this period." />
                        )}
                    </ChartCard>

                    <ChartCard
                        icon={<CreditCard className="size-4 text-[#0d8f4a]" />}
                        title="Payment method mix"
                        description="Paid payment amount share by method."
                    >
                        {paymentMethods.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <PieChart>
                                    <Pie
                                        data={paymentMethods}
                                        dataKey="total_amount"
                                        nameKey="label"
                                        cx="50%"
                                        cy="48%"
                                        innerRadius={58}
                                        outerRadius={96}
                                        paddingAngle={3}
                                    >
                                        {paymentMethods.map((entry, index) => (
                                            <Cell
                                                key={entry.method}
                                                fill={
                                                    chartPalette[
                                                        index %
                                                            chartPalette.length
                                                    ]
                                                }
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value) => [
                                            currencyFormatter.format(
                                                Number(value),
                                            ),
                                            'Amount',
                                        ]}
                                    />
                                    <Legend
                                        verticalAlign="bottom"
                                        height={36}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No paid payments in this period." />
                        )}
                    </ChartCard>

                    <ChartCard
                        icon={<TrendingUp className="size-4 text-[#c97a13]" />}
                        title="Best-Selling Menu"
                        description="Menu items with the highest order value contribution for the active filter."
                    >
                        {topItemsChart.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={topItemsChart}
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
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(value) =>
                                            currencyShortFormatter.format(
                                                Number(value),
                                            )
                                        }
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="short_name"
                                        width={100}
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        formatter={(value) => [
                                            currencyFormatter.format(
                                                Number(value),
                                            ),
                                            'Item value',
                                        ]}
                                    />
                                    <Bar
                                        dataKey="total_revenue"
                                        radius={[0, 10, 10, 0]}
                                        fill={mutedChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No items sold in this period." />
                        )}
                    </ChartCard>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                    <ChartCard
                        icon={<ShoppingBag className="size-4 text-[#8f1e31]" />}
                        title="Order Status"
                        description="Distribution of all orders created in this period, including cancelled orders."
                    >
                        {statusBreakdown.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={statusBreakdown}
                                    layout="vertical"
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
                                        horizontal={false}
                                    />
                                    <XAxis
                                        type="number"
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="label"
                                        width={110}
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        formatter={(value) => [
                                            `${numberFormatter.format(Number(value))} orders`,
                                            'Count',
                                        ]}
                                    />
                                    <Bar
                                        dataKey="orders_count"
                                        radius={[0, 10, 10, 0]}
                                        fill={secondaryChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No order statuses in this period." />
                        )}
                    </ChartCard>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <Percent className="size-4 text-[#0d8f4a]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Tax & service charge
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Current rates only apply to new orders after they
                            are saved. Historical orders remain unchanged.
                        </p>

                        <div className="mt-4 grid gap-3">
                            <div className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                <p className="text-sm text-neutral-500">
                                    Active tax
                                </p>
                                <p className="mt-1 font-semibold text-[#1d1d1d]">
                                    {taxConfiguration.tax_label}
                                </p>
                            </div>
                            <div className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                <p className="text-sm text-neutral-500">
                                    Service charge
                                </p>
                                <p className="mt-1 font-semibold text-[#1d1d1d]">
                                    {taxConfiguration.service_label}
                                </p>
                            </div>
                        </div>

                        {taxConfiguration.can_manage &&
                        taxConfiguration.settings_url ? (
                            <Button
                                asChild
                                className="mt-4 w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                            >
                                <Link href={taxConfiguration.settings_url}>
                                    Manage Branch Tax
                                    <ArrowRight className="size-4" />
                                </Link>
                            </Button>
                        ) : (
                            <p className="mt-4 text-sm text-neutral-500">
                                Only owners or users with tax settings access
                                can update these rates.
                            </p>
                        )}
                    </article>
                </section>

                <section className="grid gap-6 xl:grid-cols-2">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <CreditCard className="size-4 text-[#2754c5]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Payment summary
                            </h2>
                        </div>

                        {paymentMethods.length > 0 ? (
                            <div className="mt-4 space-y-3">
                                {paymentMethods.map((method) => (
                                    <div
                                        key={method.method}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3"
                                    >
                                        <div>
                                            <p className="font-medium text-[#1d1d1d]">
                                                {method.label}
                                            </p>
                                            <p className="text-sm text-neutral-500">
                                                {numberFormatter.format(
                                                    method.transactions_count,
                                                )}{' '}
                                                transactions •{' '}
                                                {method.share_percent.toFixed(
                                                    1,
                                                )}
                                                %
                                            </p>
                                        </div>
                                        <p className="text-sm font-semibold text-[#1d1d1d]">
                                            {currencyFormatter.format(
                                                method.total_amount,
                                            )}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-neutral-500">
                                No paid payments in this period.
                            </p>
                        )}
                    </article>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <FileText className="size-4 text-[#c97a13]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Top Menu Items
                            </h2>
                        </div>

                        {topItemsPreview.length > 0 ? (
                            <div className="mt-4 space-y-3">
                                {topItemsPreview.map((item, index) => (
                                    <div
                                        key={`${item.item_name}-${index}`}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-medium text-[#1d1d1d]">
                                                {item.item_name}
                                            </p>
                                            <p className="text-sm text-neutral-500">
                                                {numberFormatter.format(
                                                    item.total_quantity,
                                                )}{' '}
                                                servings sold
                                            </p>
                                        </div>
                                        <p className="shrink-0 text-sm font-semibold text-[#1d1d1d]">
                                            {currencyFormatter.format(
                                                item.total_revenue,
                                            )}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-neutral-500">
                                No items sold in this period.
                            </p>
                        )}
                    </article>
                </section>
            </div>
        </>
    );
}

function MetricCard({
    icon,
    accentClassName,
    badgeLabel,
    badgeClassName,
    label,
    value,
    helper,
}: {
    icon: ReactNode;
    accentClassName: string;
    badgeLabel: string;
    badgeClassName: string;
    label: string;
    value: string;
    helper?: string;
}) {
    return (
        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
                <div className={`rounded-xl p-2 ${accentClassName}`}>
                    {icon}
                </div>
                <Badge className={`border ${badgeClassName}`}>
                    {badgeLabel}
                </Badge>
            </div>
            <p className="mt-4 text-xs tracking-[0.12em] text-neutral-500 uppercase">
                {label}
            </p>
            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                {value}
            </p>
            {helper ? (
                <p className="mt-1 text-sm text-neutral-500">{helper}</p>
            ) : null}
        </article>
    );
}

function InsightCard({
    title,
    value,
    description,
}: {
    title: string;
    value: string;
    description: string;
}) {
    return (
        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5">
            <p className="text-sm font-medium text-neutral-500">{title}</p>
            <p className="mt-2 text-lg font-semibold text-[#1d1d1d]">{value}</p>
            <p className="mt-2 text-sm text-neutral-500">{description}</p>
        </article>
    );
}

function ChartCard({
    icon,
    title,
    description,
    children,
}: {
    icon: ReactNode;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
            <div className="flex items-center gap-2">
                {icon}
                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                    {title}
                </h2>
            </div>
            <p className="mt-1 text-sm text-neutral-500">{description}</p>
            <div className="mt-4">{children}</div>
        </article>
    );
}

function ChartEmptyState({ message }: { message: string }) {
    return (
        <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 text-center text-sm text-neutral-600">
            {message}
        </div>
    );
}

ReportsIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Reports',
            href: reportsIndex(),
        },
    ],
});
