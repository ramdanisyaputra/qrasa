import { Head, router, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { MessageCircle, SendHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
    metrics: DashboardMetrics;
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

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const statusBadgeClass: Record<string, string> = {
    new: 'bg-sky-600 text-white',
    confirmed: 'bg-indigo-600 text-white',
    preparing: 'bg-amber-500 text-white',
    ready: 'bg-violet-600 text-white',
    served: 'bg-emerald-600 text-white',
};

const generateRequestId = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    return `req-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
};

export default function Dashboard() {
    const {
        metrics,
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

        const handleOperationsUpdated = (_payload: OperationsUpdatedPayload): void => {
            router.reload({
                only: ['metrics', 'liveOrders', 'statusProgress'],
            });
        };

        const handleAssistantResponse = (payload: AssistantResponsePayload): void => {
            if (!payload.message || !payload.request_id) {
                return;
            }

            setConversationId((previousConversationId) => payload.conversation_id ?? previousConversationId);

            setChatMessages((previousMessages) => {
                const placeholderId = `assistant-${payload.request_id}`;
                const placeholderIndex = previousMessages.findIndex((message) => message.id === placeholderId);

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

                if (previousMessages.some((message) => message.id === responseId)) {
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
            channel.stopListening('.operations.updated', handleOperationsUpdated);
            channel.stopListening('.assistant.response', handleAssistantResponse);
        };
    }, [userId]);

    const occupancyPercent = useMemo(() => {
        if (metrics.total_tables === 0) {
            return 0;
        }

        return Math.round((metrics.active_tables / metrics.total_tables) * 100);
    }, [metrics.active_tables, metrics.total_tables]);

    const incomingDeltaText = useMemo(() => {
        if (metrics.incoming_delta_percent === null) {
            return 'Belum ada pembanding kemarin';
        }

        const prefix = metrics.incoming_delta_percent > 0 ? '+' : '';

        return `${prefix}${metrics.incoming_delta_percent}% vs kemarin`;
    }, [metrics.incoming_delta_percent]);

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
                    period: '7d',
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
            <Head title="POS Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto rounded-xl p-4 md:p-6">
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_70%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-[#8f1e31]">
                                Live Operations
                            </p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Control Room Restoran Anda
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm text-neutral-600">
                                Semua order dari QR table, kitchen queue, dan
                                settlement pembayaran dipantau dalam satu panel
                                yang cepat dan tetap nyaman dipakai saat peak hour.
                            </p>
                        </div>
                        <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                            <p className="text-xs text-neutral-500">Order SLA</p>
                            <p className="text-2xl font-semibold text-[#b11226]">
                                {metrics.order_sla_percent !== null
                                    ? `${metrics.order_sla_percent}%`
                                    : '-'}
                            </p>
                            <p className="text-xs text-neutral-500">
                                under {metrics.sla_target_minutes} mins
                            </p>
                        </div>
                    </div>
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            New Orders
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            {metrics.incoming_orders}
                        </p>
                        <p className="mt-2 text-xs text-[#b11226]">{incomingDeltaText}</p>
                    </div>
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            Kitchen Queue
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            {metrics.kitchen_queue}
                        </p>
                        <p className="mt-2 text-xs text-neutral-600">
                            {metrics.critical_ready_orders} order siap antar
                        </p>
                    </div>
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            Active Tables
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            {metrics.active_tables} / {metrics.total_tables}
                        </p>
                        <p className="mt-2 text-xs text-neutral-600">{occupancyPercent}% occupancy</p>
                    </div>
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            Gross Today
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            {currencyFormatter.format(metrics.gross_today)}
                        </p>
                        <p className="mt-2 text-xs text-neutral-600">Pembayaran berhasil hari ini</p>
                    </div>
                </section>

                <section className="grid gap-4 xl:grid-cols-[1.3fr,1fr]">
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Live QR Orders
                            </h2>
                            <button className="rounded-full border border-[#e9c3cb] px-3 py-1 text-xs font-medium text-neutral-600 transition hover:border-[#b11226] hover:text-[#b11226]">
                                Real-time
                            </button>
                        </div>
                        <div className="space-y-3">
                            {liveOrders.map((order) => (
                                <article
                                    key={order.id}
                                    className="flex items-start justify-between gap-3 rounded-xl border border-[#f2d7dc] bg-[#fffcfc] px-4 py-3"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-[#202020]">
                                            {order.branch_name ?? 'Cabang'} • Meja {order.table_code ?? '-'}
                                        </p>
                                        <p className="mt-1 text-xs text-neutral-600">{order.items_summary}</p>
                                        <p className="mt-1 text-[11px] text-neutral-500">
                                            {order.placed_at ? new Date(order.placed_at).toLocaleString('id-ID') : '-'} • {order.channel.toUpperCase()}
                                        </p>
                                    </div>
                                    <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusBadgeClass[order.status] ?? 'bg-neutral-600 text-white'}`}>
                                        {order.status_label}
                                    </span>
                                </article>
                            ))}
                            {liveOrders.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-[#efd3d8] bg-[#fff9fa] px-4 py-5 text-sm text-neutral-500">
                                    Belum ada order aktif saat ini.
                                </p>
                            ) : null}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <h2 className="mb-4 text-lg font-semibold text-[#1d1d1d]">
                            Kitchen Progress
                        </h2>
                        <div className="space-y-4">
                            {statusProgress.map((progress) => (
                                <div key={progress.status}>
                                    <div className="mb-1 flex items-center justify-between text-xs">
                                        <span className="text-neutral-600">{progress.label}</span>
                                        <span className="font-medium text-neutral-700">
                                            {progress.percentage}% ({progress.count})
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-[#f4e4e7]">
                                        <div
                                            className="h-2 rounded-full bg-[#b11226]"
                                            style={{ width: `${progress.percentage}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                            {statusProgress.length === 0 ? (
                                <p className="text-sm text-neutral-500">Belum ada data progress dapur.</p>
                            ) : null}
                        </div>
                    </div>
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
                            <p className="text-xs uppercase tracking-[0.12em] text-[#8f1e31]">Owner AI Assistant</p>
                            <h2 className="text-sm font-semibold text-[#1d1d1d]">Insight operasional tenant</h2>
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
                                Tanyakan insight operasional Anda, misalnya: "apa prioritas yang harus diperbaiki minggu ini?"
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

                    <form onSubmit={submitAssistantPrompt} className="space-y-2 border-t border-[#f1d9dd] p-4">
                        <textarea
                            value={assistantPrompt}
                            onChange={(event) => setAssistantPrompt(event.target.value)}
                            placeholder="Tanya insight 7 hari terakhir..."
                            rows={3}
                            className="w-full rounded-xl border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-neutral-800 outline-none transition focus:border-[#b11226] focus:ring-3 focus:ring-[#b11226]/10"
                        />

                        {assistantError ? (
                            <p className="text-xs text-rose-600">{assistantError}</p>
                        ) : null}

                        <div className="flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">AI membaca konteks tenant aktif.</p>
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

Dashboard.layout = (props: object) => ({
    breadcrumbs: [
        {
            title: 'POS Dashboard',
            href: dashboard(),
        },
    ],
});
