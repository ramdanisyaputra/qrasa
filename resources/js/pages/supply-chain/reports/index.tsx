import { Form, Head, usePage } from '@inertiajs/react';
import {
    ArrowLeftRight,
    BarChart3,
    ChefHat,
    Download,
    Package,
    PieChart as PieChartIcon,
    TrendingDown,
    TrendingUp,
    Truck,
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
import supplyChainReports, {
    index as supplyChainReportsIndex,
} from '@/routes/supply-chain/reports';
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
    stock_value: number;
    total_ingredients: number;
    active_ingredients: number;
    low_stock_count: number;
    active_suppliers: number;
    configured_recipes: number;
    total_menu_items: number;
    menu_recipe_coverage: number;
    period_transactions: number;
    period_inbound_value: number;
    period_outbound_value: number;
    period_usage_cost: number;
    estimated_restock_value: number;
};

type TrendPoint = {
    date: string;
    label: string;
    transactions_count: number;
    inbound_quantity: number;
    outbound_quantity: number;
    inbound_value: number;
    outbound_value: number;
};

type MovementTypePoint = {
    type: string;
    label: string;
    transactions_count: number;
    share_percent: number;
    total_quantity: number;
    total_value: number;
};

type StockValueItem = {
    ingredient_name: string;
    supplier_name: string | null;
    unit: string;
    stock_quantity: number;
    unit_cost: number;
    stock_value: number;
};

type UsageIngredient = {
    ingredient_name: string;
    unit: string;
    total_quantity: number;
    total_cost: number;
};

type LowStockItem = {
    ingredient_name: string;
    supplier_name: string | null;
    stock_quantity: number;
    min_stock_level: number;
    reorder_quantity: number;
    recommended_reorder_quantity: number;
    unit: string;
    unit_cost: number;
    estimated_restock_value: number;
};

type SupplierOverviewItem = {
    supplier_name: string;
    is_active: boolean;
    ingredients_count: number;
    active_ingredients_count: number;
    stock_value: number;
};

type LatestTransaction = {
    ingredient_name: string;
    ingredient_unit: string;
    type: string;
    type_label: string;
    quantity_before: number;
    quantity_change: number;
    quantity_after: number;
    unit_cost: number | null;
    notes: string | null;
    created_at: string | null;
    created_by: string | null;
    reference_label: string | null;
};

type SupplyChainInsight = {
    ingredient_name?: string;
    label?: string;
    share_percent?: number;
    stock_value?: number;
    total_quantity?: number;
    total_cost?: number;
    total_value?: number;
} | null;

type Insights = {
    top_stock_value_ingredient: SupplyChainInsight;
    top_usage_ingredient: SupplyChainInsight;
    dominant_movement_type: SupplyChainInsight;
    recipe_coverage: {
        configured_recipes: number;
        total_menu_items: number;
        coverage_percent: number;
    };
};

type Props = {
    branches: BranchOption[];
    selectedBranch: SelectedBranch;
    filters: Filters;
    period_label: string;
    summary: Summary;
    trend: TrendPoint[];
    movementTypeBreakdown: MovementTypePoint[];
    stockValueByIngredient: StockValueItem[];
    topUsageIngredients: UsageIngredient[];
    lowStockItems: LowStockItem[];
    supplierOverview: SupplierOverviewItem[];
    latestTransactions: LatestTransaction[];
    insights: Insights;
};

type SharedProps = {
    branding: BranchBranding;
};

const numberFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
});

const integerFormatter = new Intl.NumberFormat('id-ID');

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

export default function SupplyChainReportsIndex({
    selectedBranch,
    filters,
    period_label,
    summary,
    trend,
    movementTypeBreakdown,
    stockValueByIngredient,
    topUsageIngredients,
    lowStockItems,
    supplierOverview,
    latestTransactions,
    insights,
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
    const softChartColor = chartColors.softPrimary;
    const chartGridColor = chartColors.grid;
    const chartCursorColor = chartColors.cursor;
    const exportUrl = supplyChainReports.export.url({
        query: {
            branch_id: filters.branch_id ?? undefined,
            date_from: filters.date_from,
            date_to: filters.date_to,
        },
    });

    const topStockValuePreview = stockValueByIngredient.map((item) => ({
        ...item,
        short_name:
            item.ingredient_name.length > 18
                ? `${item.ingredient_name.slice(0, 18)}...`
                : item.ingredient_name,
    }));

    const topUsagePreview = topUsageIngredients.map((item) => ({
        ...item,
        short_name:
            item.ingredient_name.length > 18
                ? `${item.ingredient_name.slice(0, 18)}...`
                : item.ingredient_name,
    }));

    return (
        <>
            <Head title="Supply Chain Reports" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div>
                            <Heading
                                variant="small"
                                title="Supply Chain Reports"
                                description="Monitor stock, ingredient usage, suppliers, and restock risks for this branch in one owner-ready view."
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
                        action={supplyChainReportsIndex.url()}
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
                        icon={<Wallet className="size-4" />}
                        accentClassName="bg-[#fdeef1] text-[#b11226]"
                        badgeLabel="Stock"
                        badgeClassName="border-rose-200 bg-rose-50 text-rose-700"
                        label="Current stock value"
                        value={currencyFormatter.format(summary.stock_value)}
                    />
                    <MetricCard
                        icon={<Package className="size-4" />}
                        accentClassName="bg-[#eef5ff] text-[#2754c5]"
                        badgeLabel="Ingredients"
                        badgeClassName="border-sky-200 bg-sky-50 text-sky-700"
                        label="Active ingredients"
                        value={integerFormatter.format(
                            summary.active_ingredients,
                        )}
                        helper={`${integerFormatter.format(summary.total_ingredients)} total ingredient`}
                    />
                    <MetricCard
                        icon={<TrendingDown className="size-4" />}
                        accentClassName="bg-[#fff6e8] text-[#c97a13]"
                        badgeLabel="Restock"
                        badgeClassName="border-amber-200 bg-amber-50 text-amber-700"
                        label="Current low stock"
                        value={integerFormatter.format(summary.low_stock_count)}
                        helper={currencyFormatter.format(
                            summary.estimated_restock_value,
                        )}
                    />
                    <MetricCard
                        icon={<Truck className="size-4" />}
                        accentClassName="bg-[#ecfaf2] text-[#0d8f4a]"
                        badgeLabel="Supplier"
                        badgeClassName="border-emerald-200 bg-emerald-50 text-emerald-700"
                        label="Active suppliers"
                        value={integerFormatter.format(
                            summary.active_suppliers,
                        )}
                    />
                    <MetricCard
                        icon={<ChefHat className="size-4" />}
                        accentClassName="bg-[#eef0ff] text-[#6f5bd3]"
                        badgeLabel="Recipes"
                        badgeClassName="border-indigo-200 bg-indigo-50 text-indigo-700"
                        label="Configured recipes"
                        value={integerFormatter.format(
                            summary.configured_recipes,
                        )}
                        helper={`${summary.menu_recipe_coverage.toFixed(1)}% of ${integerFormatter.format(summary.total_menu_items)} menu items`}
                    />
                    <MetricCard
                        icon={<ArrowLeftRight className="size-4" />}
                        accentClassName="bg-[#fff3f5] text-[#8f1e31]"
                        badgeLabel="Period"
                        badgeClassName="border-rose-200 bg-rose-50 text-rose-700"
                        label="Ingredient usage cost"
                        value={currencyFormatter.format(
                            summary.period_usage_cost,
                        )}
                        helper={`${integerFormatter.format(summary.period_transactions)} stock movements`}
                    />
                </section>

                <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <InsightCard
                        title="Highest Value Ingredient"
                        value={
                            insights.top_stock_value_ingredient
                                ?.ingredient_name ?? 'No data'
                        }
                        description={
                            insights.top_stock_value_ingredient
                                ? currencyFormatter.format(
                                      insights.top_stock_value_ingredient
                                          .stock_value ?? 0,
                                  )
                                : 'No stock recorded.'
                        }
                    />
                    <InsightCard
                        title="Most Used Ingredient"
                        value={
                            insights.top_usage_ingredient?.ingredient_name ??
                            'No data'
                        }
                        description={
                            insights.top_usage_ingredient
                                ? `${numberFormatter.format(insights.top_usage_ingredient.total_quantity ?? 0)} • ${currencyFormatter.format(insights.top_usage_ingredient.total_cost ?? 0)}`
                                : 'No ingredient usage from orders.'
                        }
                    />
                    <InsightCard
                        title="Dominant Activity"
                        value={
                            insights.dominant_movement_type?.label ?? 'No data'
                        }
                        description={
                            insights.dominant_movement_type
                                ? `${insights.dominant_movement_type.share_percent?.toFixed(1) ?? '0'}% activity • ${currencyFormatter.format(insights.dominant_movement_type.total_value ?? 0)}`
                                : 'No stock activity in this period.'
                        }
                    />
                    <InsightCard
                        title="Recipe Coverage"
                        value={`${insights.recipe_coverage.coverage_percent.toFixed(1)}%`}
                        description={`${integerFormatter.format(insights.recipe_coverage.configured_recipes)} recipes from ${integerFormatter.format(insights.recipe_coverage.total_menu_items)} menu items`}
                    />
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.35fr_0.95fr]">
                    <ChartCard
                        icon={<BarChart3 className="size-4 text-[#b11226]" />}
                        title="Stock Movement Value Trend"
                        description="Daily incoming and outgoing ingredient value for the selected period."
                    >
                        {trend.some(
                            (point) =>
                                point.inbound_value > 0 ||
                                point.outbound_value > 0,
                        ) ? (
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
                                        formatter={(value, name) => [
                                            currencyFormatter.format(
                                                Number(value),
                                            ),
                                            name === 'inbound_value'
                                                ? 'In'
                                                : 'Out',
                                        ]}
                                        labelFormatter={(_, payload) =>
                                            payload?.[0]?.payload?.date ?? ''
                                        }
                                    />
                                    <Legend />
                                    <Bar
                                        dataKey="inbound_value"
                                        name="Stock In"
                                        radius={[8, 8, 0, 0]}
                                        fill={secondaryChartColor}
                                    />
                                    <Bar
                                        dataKey="outbound_value"
                                        name="Stock Out"
                                        radius={[8, 8, 0, 0]}
                                        fill={primaryChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No valued movements in this date range." />
                        )}
                    </ChartCard>

                    <ChartCard
                        icon={
                            <PieChartIcon className="size-4 text-[#2754c5]" />
                        }
                        title="Movement Type Mix"
                        description="See which stock activities happen most often in this branch."
                    >
                        {movementTypeBreakdown.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <PieChart>
                                    <Pie
                                        data={movementTypeBreakdown}
                                        dataKey="transactions_count"
                                        nameKey="label"
                                        cx="50%"
                                        cy="48%"
                                        innerRadius={58}
                                        outerRadius={96}
                                        paddingAngle={3}
                                    >
                                        {movementTypeBreakdown.map(
                                            (entry, index) => (
                                                <Cell
                                                    key={entry.type}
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
                                            `${integerFormatter.format(Number(value))} movements`,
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
                            <ChartEmptyState message="No movement types recorded in this period." />
                        )}
                    </ChartCard>
                </section>

                <section className="grid gap-6 xl:grid-cols-2">
                    <ChartCard
                        icon={<Package className="size-4 text-[#c97a13]" />}
                        title="Stock Value by Ingredient"
                        description="Ingredients with the highest current stock value so owners can see where cash is tied up."
                    >
                        {topStockValuePreview.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={topStockValuePreview}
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
                                            'Stock value',
                                        ]}
                                    />
                                    <Bar
                                        dataKey="stock_value"
                                        radius={[0, 10, 10, 0]}
                                        fill={mutedChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No ingredient stock value to display." />
                        )}
                    </ChartCard>

                    <ChartCard
                        icon={<TrendingUp className="size-4 text-[#0d8f4a]" />}
                        title="Most Used Ingredients"
                        description="Ingredients used the most by completed orders in the selected period."
                    >
                        {topUsagePreview.length > 0 ? (
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={topUsagePreview}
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
                                            'Usage cost',
                                        ]}
                                    />
                                    <Bar
                                        dataKey="total_cost"
                                        radius={[0, 10, 10, 0]}
                                        fill={softChartColor}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="No ingredient usage from orders in this period." />
                        )}
                    </ChartCard>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <TrendingDown className="size-4 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Restock Priorities
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Focus on ingredients that have reached their minimum
                            level before the branch runs out during peak hours.
                        </p>

                        {lowStockItems.length > 0 ? (
                            <div className="mt-4 space-y-3">
                                {lowStockItems.map((item) => (
                                    <div
                                        key={item.ingredient_name}
                                        className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-[#1d1d1d]">
                                                    {item.ingredient_name}
                                                </p>
                                                <p className="text-sm text-neutral-500">
                                                    {item.supplier_name ??
                                                        'No primary supplier'}
                                                </p>
                                            </div>
                                            <Badge className="border border-[#f5c2cb] bg-[#fff1f3] text-[#b11226]">
                                                Restock
                                            </Badge>
                                        </div>

                                        <div className="mt-3 grid gap-2 sm:grid-cols-3">
                                            <InfoTile
                                                label="Current stock"
                                                value={`${numberFormatter.format(item.stock_quantity)} ${item.unit}`}
                                            />
                                            <InfoTile
                                                label="Minimum level"
                                                value={`${numberFormatter.format(item.min_stock_level)} ${item.unit}`}
                                            />
                                            <InfoTile
                                                label="Suggested order"
                                                value={`${numberFormatter.format(item.recommended_reorder_quantity)} ${item.unit}`}
                                            />
                                        </div>

                                        <p className="mt-3 text-sm font-semibold text-[#1d1d1d]">
                                            Estimated restock{' '}
                                            {currencyFormatter.format(
                                                item.estimated_restock_value,
                                            )}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-neutral-500">
                                No ingredients need priority restocking.
                            </p>
                        )}
                    </article>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <Truck className="size-4 text-[#2754c5]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Supplier Overview
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Suppliers with the widest ingredient coverage and
                            highest stock value for easier purchasing control.
                        </p>

                        {supplierOverview.length > 0 ? (
                            <div className="mt-4 space-y-3">
                                {supplierOverview.map((supplier) => (
                                    <div
                                        key={supplier.supplier_name}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3"
                                    >
                                        <div>
                                            <p className="font-medium text-[#1d1d1d]">
                                                {supplier.supplier_name}
                                            </p>
                                            <p className="text-sm text-neutral-500">
                                                {integerFormatter.format(
                                                    supplier.ingredients_count,
                                                )}{' '}
                                                ingredients •{' '}
                                                {integerFormatter.format(
                                                    supplier.active_ingredients_count,
                                                )}{' '}
                                                active
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <Badge
                                                className={
                                                    supplier.is_active
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-neutral-500 text-white'
                                                }
                                            >
                                                {supplier.is_active
                                                    ? 'Active'
                                                    : 'Inactive'}
                                            </Badge>
                                            <p className="mt-1 text-sm font-semibold text-[#1d1d1d]">
                                                {currencyFormatter.format(
                                                    supplier.stock_value,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-neutral-500">
                                No suppliers for this branch.
                            </p>
                        )}
                    </article>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="flex items-center gap-2">
                        <ArrowLeftRight className="size-4 text-[#8f1e31]" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Latest Stock Activity
                        </h2>
                    </div>
                    <p className="mt-1 text-sm text-neutral-500">
                        A quick snapshot of recent movements so owners can audit
                        stock changes without opening the full ledger.
                    </p>

                    <div className="mt-5 overflow-x-auto">
                        <table className="min-w-full divide-y divide-[#f2dfe2] text-sm">
                            <thead>
                                <tr className="text-left text-neutral-500">
                                    <th className="px-3 py-3 font-medium">
                                        Ingredient
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        Type
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        Change
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        After
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        Reference
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        Notes
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        Time
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f7ebed]">
                                {latestTransactions.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-3 py-8 text-center text-neutral-500"
                                        >
                                            No stock activity in this period.
                                        </td>
                                    </tr>
                                ) : (
                                    latestTransactions.map(
                                        (transaction, index) => (
                                            <tr
                                                key={`${transaction.ingredient_name}-${transaction.created_at}-${index}`}
                                                className="align-top"
                                            >
                                                <td className="px-3 py-3">
                                                    <div className="font-medium text-[#1d1d1d]">
                                                        {
                                                            transaction.ingredient_name
                                                        }
                                                    </div>
                                                    <div className="text-xs text-neutral-500">
                                                        {
                                                            transaction.ingredient_unit
                                                        }
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                                        {transaction.type_label}
                                                    </Badge>
                                                </td>
                                                <td
                                                    className={`px-3 py-3 font-medium ${transaction.quantity_change >= 0 ? 'text-[#0d8f4a]' : 'text-[#b11226]'}`}
                                                >
                                                    {transaction.quantity_change >=
                                                    0
                                                        ? '+'
                                                        : ''}
                                                    {numberFormatter.format(
                                                        transaction.quantity_change,
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {numberFormatter.format(
                                                        transaction.quantity_after,
                                                    )}{' '}
                                                    {
                                                        transaction.ingredient_unit
                                                    }
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {transaction.reference_label ??
                                                        '-'}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {transaction.notes ?? '-'}
                                                    {transaction.created_by ? (
                                                        <div className="text-xs text-neutral-500">
                                                            By{' '}
                                                            {
                                                                transaction.created_by
                                                            }
                                                        </div>
                                                    ) : null}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {transaction.created_at
                                                        ? dateTimeFormatter.format(
                                                              new Date(
                                                                  transaction.created_at,
                                                              ),
                                                          )
                                                        : '-'}
                                                </td>
                                            </tr>
                                        ),
                                    )
                                )}
                            </tbody>
                        </table>
                    </div>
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

function InfoTile({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg border border-[#f0dde1] bg-white px-3 py-2">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="mt-1 text-sm font-semibold text-[#1d1d1d]">{value}</p>
        </div>
    );
}

SupplyChainReportsIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Supply Chain Reports',
            href: supplyChainReportsIndex(),
        },
    ],
});
