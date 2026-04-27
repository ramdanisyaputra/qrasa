import { Form, Head, router, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Building2,
    MessageCircle,
    ReceiptText,
    SendHorizontal,
    Table2,
    Timer,
    TrendingUp,
    X,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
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
import { getEcho } from '@/lib/echo';
import { dashboard } from '@/routes';
import { ask } from '@/routes/assistant';

type DashboardMetrics = {
    incoming_orders: number;
    incoming_delta_percent: number | null;
    kitchen_queue: number;
    critical_ready_orders: number;
    active_tables: number;
    total_tables: number;
    gross_today: number;
    order_sla_percent: number | null;
    sla_target_minutes: number;
};

type BranchOption = {
    id: number;
    name: string;
};

type SelectedBranch = {
    id: number;
    name: string;
} | null;

type DashboardFilters = {
    branch_id: number | null;
    show_all_branches: boolean;
};

type OverviewTrendPoint = {
    date: string;
    label: string;
    gross_revenue: number;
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
};

type BranchPerformancePoint = {
    branch_id: number;
    branch_name: string;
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
};

type ChatMessage = {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    pending?: boolean;
};

type OperationsUpdatedPayload = {
    branch_id: number;
    order_id: number | null;
    reason: string;
    updated_at: string;
};

type AssistantResponsePayload = {
    request_id: string;
    message: string;
    conversation_id: string | null;
    generated_at: string;
};

const ALL_BRANCHES = 'all';

const chartColors = [
    '#b11226',
    '#2754c5',
    '#0d8f4a',
    '#c97a13',
    '#ef5c70',
    '#7a52d0',
];

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID');

const currencyCompactFormatter = new Intl.NumberFormat('id-ID', {
    notation: 'compact',
    maximumFractionDigits: 1,
});

const statusBadgeClass: Record<string, string> = {
    new: 'bg-sky-600 text-white',
    confirmed: 'bg-indigo-600 text-white',
    preparing: 'bg-amber-500 text-white',
    ready: 'bg-violet-600 text-white',
    served: 'bg-emerald-600 text-white',
    completed: 'bg-emerald-700 text-white',
    cancelled: 'bg-rose-600 text-white',
};

const generateRequestId = (): string => {
    if (
        typeof crypto !== 'undefined' &&
        typeof crypto.randomUUID === 'function'
    ) {
        return crypto.randomUUID();
    }

    return `req-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
};

const resolveAssistantPeriod = (prompt: string): 'today' | '7d' | '30d' => {
    const normalizedPrompt = prompt.toLowerCase();

    if (
        normalizedPrompt.includes('hari ini') ||
        normalizedPrompt.includes('today')
    ) {
        return 'today';
    }

    if (
        normalizedPrompt.includes('30 hari') ||
        normalizedPrompt.includes('30d') ||
        normalizedPrompt.includes('bulan ini')
    ) {
        return '30d';
    }

    return '7d';
};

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
        auth: {
            user: { id: userId },
        },
    } = usePage<PageProps & SharedProps>().props;

    const [assistantPrompt, setAssistantPrompt] = useState('');
    const [chatOpen, setChatOpen] = useState(false);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [assistantError, setAssistantError] = useState('');
    const [isAskingAssistant, setIsAskingAssistant] = useState(false);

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

        const handleAssistantResponse = (
            payload: AssistantResponsePayload,
        ): void => {
            if (!payload.message || !payload.request_id) {
                return;
            }

            setConversationId(
                (previousConversationId) =>
                    payload.conversation_id ?? previousConversationId,
            );

            setChatMessages((previousMessages) => {
                const placeholderId = `assistant-${payload.request_id}`;
                const placeholderIndex = previousMessages.findIndex(
                    (message) => message.id === placeholderId,
                );

                if (placeholderIndex !== -1) {
                    return previousMessages.map((message) =>
                        message.id === placeholderId
                            ? {
                                  ...message,
                                  content: payload.message,
                                  pending: false,
                              }
                            : message,
                    );
                }

                const responseId = `assistant-response-${payload.request_id}`;

                if (
                    previousMessages.some(
                        (message) => message.id === responseId,
                    )
                ) {
                    return previousMessages;
                }

                return [
                    ...previousMessages,
                    {
                        id: responseId,
                        role: 'assistant',
                        content: payload.message,
                    },
                ];
            });

            setIsAskingAssistant(false);
            setAssistantPrompt('');
        };

        channel.listen('.operations.updated', handleOperationsUpdated);
        channel.listen('.assistant.response', handleAssistantResponse);

        return () => {
            channel.stopListening(
                '.operations.updated',
                handleOperationsUpdated,
            );
            channel.stopListening(
                '.assistant.response',
                handleAssistantResponse,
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
            return 'Semua cabang';
        }

        return selectedBranch?.name ?? branches[0]?.name ?? 'Cabang aktif';
    }, [branches, filters.show_all_branches, selectedBranch]);

    useEffect(() => {
        setConversationId(null);
        setChatMessages([]);
        setAssistantError('');
    }, [filters.branch_id, filters.show_all_branches]);

    const incomingDeltaText = useMemo(() => {
        if (metrics.incoming_delta_percent === null) {
            return 'Belum ada pembanding kemarin';
        }

        const prefix = metrics.incoming_delta_percent > 0 ? '+' : '';

        return `${prefix}${metrics.incoming_delta_percent}% dibanding kemarin`;
    }, [metrics.incoming_delta_percent]);

    const topChannel = useMemo(
        () => channelBreakdown[0] ?? null,
        [channelBreakdown],
    );

    const topBranch = useMemo(
        () => branchPerformance[0] ?? null,
        [branchPerformance],
    );

    const totalOrdersLastTwelveHours = useMemo(
        () => hourlyOrders.reduce((sum, point) => sum + point.orders_count, 0),
        [hourlyOrders],
    );

    const totalActiveOrders = useMemo(
        () => statusProgress.reduce((sum, point) => sum + point.count, 0),
        [statusProgress],
    );

    const branchFilterValue = filters.show_all_branches
        ? ALL_BRANCHES
        : filters.branch_id
          ? String(filters.branch_id)
          : '';

    const showBranchComparison =
        filters.show_all_branches && branchPerformance.length > 1;
    const hasOverviewTrend = overviewTrend.some(
        (point) => point.gross_revenue > 0 || point.orders_count > 0,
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

    const submitAssistantPrompt = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const prompt = assistantPrompt.trim();

        if (!prompt) {
            return;
        }

        setIsAskingAssistant(true);
        setAssistantError('');

        const requestId = generateRequestId();
        const userMessageId = `user-${requestId}`;
        const assistantPlaceholderId = `assistant-${requestId}`;
        const period = resolveAssistantPeriod(prompt);

        try {
            const csrfToken =
                document
                    .querySelector('meta[name="csrf-token"]')
                    ?.getAttribute('content') ?? '';

            setChatMessages((previousMessages) => [
                ...previousMessages,
                {
                    id: userMessageId,
                    role: 'user',
                    content: prompt,
                },
                {
                    id: assistantPlaceholderId,
                    role: 'assistant',
                    content: 'Sedang memproses insight Anda...',
                    pending: true,
                },
            ]);

            setAssistantPrompt('');

            const response = await fetch(ask.url(), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: JSON.stringify({
                    prompt,
                    conversation_id: conversationId,
                    request_id: requestId,
                    period,
                    branch_id: filters.branch_id,
                    include_all_branches: filters.show_all_branches,
                }),
            });

            const payload = (await response.json()) as {
                message?: string;
                conversation_id?: string | null;
                request_id?: string;
            };

            if (!response.ok || !payload.message) {
                throw new Error(
                    payload.message ??
                        'AI assistant belum bisa dipakai sekarang.',
                );
            }

            const responseRequestId = payload.request_id ?? requestId;

            setChatMessages((previousMessages) => [
                ...previousMessages.map((message) =>
                    message.id === `assistant-${responseRequestId}`
                        ? {
                              ...message,
                              content: payload.message ?? message.content,
                              pending: false,
                          }
                        : message,
                ),
            ]);
            setConversationId(payload.conversation_id ?? conversationId);
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Terjadi kendala saat memanggil AI assistant.';

            setAssistantError(message);
            setChatMessages((previousMessages) => [
                ...previousMessages.map((chatMessage) =>
                    chatMessage.id === assistantPlaceholderId
                        ? {
                              ...chatMessage,
                              content: message,
                              pending: false,
                          }
                        : chatMessage,
                ),
            ]);
        } finally {
            setIsAskingAssistant(false);
        }
    };

    return (
        <>
            <Head title="Dashboard Operasional" />

            <div className="flex h-full flex-1 flex-col gap-6 overflow-x-auto rounded-xl p-4 md:p-6">
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_68%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="grid gap-6 xl:grid-cols-[1.35fr_0.95fr]">
                        <div>
                            <p className="text-xs tracking-[0.16em] text-[#8f1e31] uppercase">
                                Overview Operasional
                            </p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Dashboard Operasional Restoran
                            </h1>
                            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">
                                Pantau order masuk, penjualan, performa cabang,
                                dan kondisi dapur dalam satu tampilan yang
                                ringkas.
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="rounded-full border border-[#f0d3d8] bg-white px-3 py-1 text-xs font-medium text-[#8f1e31]">
                                    {activeScopeLabel}
                                </span>
                                <span className="rounded-full border border-[#f0d3d8] bg-white px-3 py-1 text-xs font-medium text-neutral-600">
                                    Realtime operasional
                                </span>
                                <span className="rounded-full border border-[#f0d3d8] bg-white px-3 py-1 text-xs font-medium text-neutral-600">
                                    Ringkasan 7 hari + 12 jam terakhir
                                </span>
                            </div>

                            {branches.length > 1 ? (
                                <Form
                                    {...dashboard.form()}
                                    className="mt-5 max-w-sm"
                                >
                                    <label
                                        htmlFor="branch_id"
                                        className="mb-2 block text-sm font-medium text-[#1d1d1d]"
                                    >
                                        Filter cabang
                                    </label>
                                    <select
                                        id="branch_id"
                                        name="branch_id"
                                        defaultValue={branchFilterValue}
                                        onChange={(event) =>
                                            event.currentTarget.form?.requestSubmit()
                                        }
                                        className="h-11 w-full rounded-xl border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/15"
                                    >
                                        <option value={ALL_BRANCHES}>
                                            Semua cabang
                                        </option>
                                        {branches.map((branch) => (
                                            <option
                                                key={branch.id}
                                                value={branch.id}
                                            >
                                                {branch.name}
                                            </option>
                                        ))}
                                    </select>
                                    <p className="mt-2 text-xs text-neutral-500">
                                        Pilihan cabang ini akan diingat sebagai
                                        cabang default Anda.
                                    </p>
                                </Form>
                            ) : (
                                <p className="mt-5 text-sm text-neutral-500">
                                    Dashboard ini sedang menampilkan data untuk{' '}
                                    {activeScopeLabel}.
                                </p>
                            )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    Omzet hari ini
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">
                                    {currencyFormatter.format(
                                        metrics.gross_today,
                                    )}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    Pembayaran berhasil yang sudah tercatat
                                </p>
                            </div>

                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    SLA pesanan
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-[#b11226]">
                                    {metrics.order_sla_percent !== null
                                        ? `${metrics.order_sla_percent}%`
                                        : '-'}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    Target selesai di bawah{' '}
                                    {metrics.sla_target_minutes} menit
                                </p>
                            </div>

                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    Traffic 12 jam
                                </p>
                                <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">
                                    {numberFormatter.format(
                                        totalOrdersLastTwelveHours,
                                    )}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    Total order tercatat dalam 12 jam terakhir
                                </p>
                            </div>

                            <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                                <p className="text-xs text-neutral-500">
                                    {showBranchComparison
                                        ? 'Cabang terdepan'
                                        : 'Channel utama'}
                                </p>
                                <p className="mt-2 text-lg font-semibold text-[#1d1d1d]">
                                    {showBranchComparison
                                        ? (topBranch?.branch_name ??
                                          'Belum ada data')
                                        : (topChannel?.label ??
                                          'Belum ada data')}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                    {showBranchComparison && topBranch
                                        ? `${currencyFormatter.format(topBranch.gross_revenue)} dalam 7 hari`
                                        : topChannel
                                          ? `${numberFormatter.format(topChannel.orders_count)} order dalam 7 hari`
                                          : 'Belum ada transaksi dominan'}
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        icon={<ReceiptText className="size-5" />}
                        title="Order Masuk"
                        value={numberFormatter.format(metrics.incoming_orders)}
                        caption={incomingDeltaText}
                    />
                    <MetricCard
                        icon={<BarChart3 className="size-5" />}
                        title="Antrian Dapur"
                        value={numberFormatter.format(metrics.kitchen_queue)}
                        caption={`${numberFormatter.format(metrics.critical_ready_orders)} order siap diantar`}
                    />
                    <MetricCard
                        icon={<Table2 className="size-5" />}
                        title="Meja Aktif"
                        value={`${numberFormatter.format(metrics.active_tables)} / ${numberFormatter.format(metrics.total_tables)}`}
                        caption={`${occupancyPercent}% okupansi meja`}
                    />
                    <MetricCard
                        icon={<Timer className="size-5" />}
                        title="Status Aktif"
                        value={numberFormatter.format(totalActiveOrders)}
                        caption="Total order yang masih berjalan saat ini"
                    />
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.45fr_0.95fr]">
                    <ChartCard
                        title="Tren omzet dan order 7 hari terakhir"
                        description={`Cocok untuk membaca ritme performa ${activeScopeLabel.toLowerCase()} tanpa harus pindah ke laporan detail.`}
                    >
                        {hasOverviewTrend ? (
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
                                        stroke="#f3d9de"
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        yAxisId="left"
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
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
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        axisLine={false}
                                        tickLine={false}
                                        allowDecimals={false}
                                    />
                                    <Tooltip
                                        formatter={(value, name) => {
                                            if (name === 'Omzet') {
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
                                            payload?.[0]?.payload?.date ?? ''
                                        }
                                    />
                                    <Legend />
                                    <Bar
                                        yAxisId="left"
                                        dataKey="gross_revenue"
                                        name="Omzet"
                                        radius={[10, 10, 0, 0]}
                                        fill="#f1a1ad"
                                    />
                                    <Line
                                        yAxisId="right"
                                        type="monotone"
                                        dataKey="orders_count"
                                        name="Jumlah Order"
                                        stroke="#b11226"
                                        strokeWidth={3}
                                        dot={{ r: 4, fill: '#b11226' }}
                                        activeDot={{ r: 6 }}
                                    />
                                </ComposedChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="Belum ada aktivitas order atau omzet pada 7 hari terakhir." />
                        )}
                    </ChartCard>

                    <ChartCard
                        title="Komposisi channel order"
                        description="Lihat apakah penjualan lebih dominan dari QR Menu atau input kasir."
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
                                                        chartColors[
                                                            index %
                                                                chartColors.length
                                                        ]
                                                    }
                                                />
                                            ),
                                        )}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value, _, payload) => [
                                            `${numberFormatter.format(Number(value))} order`,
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
                            <ChartEmptyState message="Belum ada distribusi channel yang bisa ditampilkan." />
                        )}
                    </ChartCard>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                    <ChartCard
                        title="Traffic order 12 jam terakhir"
                        description="Membantu melihat jam ramai secara cepat untuk kebutuhan operasional hari ini."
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
                                        stroke="#f3d9de"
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
                                            `${numberFormatter.format(Number(value))} order`,
                                            'Traffic',
                                        ]}
                                        labelFormatter={(_, payload) =>
                                            payload?.[0]?.payload?.hour ?? ''
                                        }
                                    />
                                    <Bar
                                        dataKey="orders_count"
                                        radius={[10, 10, 0, 0]}
                                        fill="#b11226"
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <ChartEmptyState message="Belum ada order yang masuk pada 12 jam terakhir." />
                        )}
                    </ChartCard>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="size-4 text-[#8f1e31]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Status operasional aktif
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Snapshot antrian yang sedang berjalan sekarang.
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
                                                        chartColors[
                                                            index %
                                                                chartColors.length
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
                                            order
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-[#f4e4e7]">
                                        <div
                                            className="h-2 rounded-full bg-[#b11226]"
                                            style={{
                                                width: `${progress.percentage}%`,
                                            }}
                                        />
                                    </div>
                                    <p className="mt-1 text-[11px] text-neutral-500">
                                        {progress.percentage}% dari total order
                                        aktif
                                    </p>
                                </div>
                            ))}

                            {statusProgress.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-[#efd3d8] bg-[#fff9fa] px-4 py-5 text-sm text-neutral-500">
                                    Belum ada status order aktif untuk
                                    ditampilkan.
                                </p>
                            ) : null}
                        </div>
                    </article>
                </section>

                {showBranchComparison ? (
                    <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
                        <ChartCard
                            title="Performa cabang 7 hari terakhir"
                            description="Perbandingan cepat antar cabang untuk melihat mana yang paling aktif."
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
                                            stroke="#f3d9de"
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
                                                currencyCompactFormatter.format(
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
                                                if (name === 'Omzet') {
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
                                        />
                                        <Legend />
                                        <Bar
                                            dataKey="gross_revenue"
                                            name="Omzet"
                                            radius={[0, 10, 10, 0]}
                                            fill="#b11226"
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <ChartEmptyState message="Belum ada performa cabang yang bisa dibandingkan." />
                            )}
                        </ChartCard>

                        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                            <div className="flex items-center gap-2">
                                <Building2 className="size-4 text-[#2754c5]" />
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    Ringkasan cabang
                                </h2>
                            </div>
                            <p className="mt-1 text-sm text-neutral-500">
                                Highlight singkat untuk membantu owner
                                menentukan prioritas.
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
                                                    order dalam 7 hari
                                                </p>
                                            </div>
                                            <p className="text-sm font-semibold text-[#1d1d1d]">
                                                {currencyFormatter.format(
                                                    branch.gross_revenue,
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
                                Order aktif terbaru
                            </h2>
                            <p className="mt-1 text-sm text-neutral-500">
                                Fokus cepat untuk order yang masih bergerak di
                                lantai operasional.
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
                                                • Meja {order.table_code ?? '-'}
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
                            Belum ada order aktif saat ini.
                        </p>
                    )}
                </section>
            </div>

            <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="fixed right-6 bottom-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#b11226] px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_-16px_rgba(177,18,38,0.9)] transition hover:bg-[#920f1f]"
            >
                <MessageCircle className="size-5" />
                Owner Chat AI
            </button>

            {chatOpen ? (
                <section className="fixed right-6 bottom-24 z-50 flex h-[70vh] w-[min(92vw,32rem)] flex-col rounded-2xl border border-[#efd3d8] bg-white shadow-[0_30px_70px_-30px_rgba(0,0,0,0.35)]">
                    <header className="flex items-center justify-between border-b border-[#f1d9dd] px-4 py-3">
                        <div>
                            <p className="text-xs tracking-[0.12em] text-[#8f1e31] uppercase">
                                Owner AI Assistant
                            </p>
                            <h2 className="text-sm font-semibold text-[#1d1d1d]">
                                Insight operasional {activeScopeLabel}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => setChatOpen(false)}
                            className="rounded-md p-1.5 text-neutral-500 transition hover:bg-[#f8eef1] hover:text-[#8f1e31]"
                            aria-label="Tutup chat"
                        >
                            <X className="size-4" />
                        </button>
                    </header>

                    <div className="flex-1 space-y-3 overflow-y-auto bg-[#fff9fa] p-4">
                        {chatMessages.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-3 py-3 text-sm text-neutral-500">
                                Tanyakan insight operasional Anda, misalnya:
                                "stok bahan apa yang perlu saya restock dulu
                                hari ini?" atau "channel order mana yang paling
                                kuat 30 hari terakhir?"
                            </div>
                        ) : null}

                        {chatMessages.map((message) => (
                            <article
                                key={message.id}
                                className={`max-w-[90%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                                    message.role === 'user'
                                        ? 'ml-auto bg-[#b11226] text-white'
                                        : 'border border-[#efd3d8] bg-white text-neutral-700'
                                }`}
                            >
                                {message.content}
                                {message.pending ? (
                                    <span className="ml-1 inline-block animate-pulse text-xs text-neutral-400">
                                        ...
                                    </span>
                                ) : null}
                            </article>
                        ))}
                    </div>

                    <form
                        onSubmit={submitAssistantPrompt}
                        className="space-y-2 border-t border-[#f1d9dd] p-4"
                    >
                        <textarea
                            value={assistantPrompt}
                            onChange={(event) =>
                                setAssistantPrompt(event.target.value)
                            }
                            placeholder="Tanya insight operasional hari ini, 7 hari, atau 30 hari terakhir..."
                            rows={3}
                            className="w-full rounded-xl border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-neutral-800 transition outline-none focus:border-[#b11226] focus:ring-3 focus:ring-[#b11226]/10"
                        />

                        {assistantError ? (
                            <p className="text-xs text-rose-600">
                                {assistantError}
                            </p>
                        ) : null}

                        <div className="flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                AI membaca scope dashboard aktif: {activeScopeLabel}.
                            </p>
                            <button
                                type="submit"
                                disabled={isAskingAssistant}
                                className="inline-flex items-center gap-2 rounded-xl bg-[#b11226] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#920f1f] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <SendHorizontal className="size-4" />
                                {isAskingAssistant ? 'Memproses...' : 'Kirim'}
                            </button>
                        </div>
                    </form>
                </section>
            ) : null}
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
