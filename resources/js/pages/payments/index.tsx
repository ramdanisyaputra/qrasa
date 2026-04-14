import { Form, Head, usePage } from '@inertiajs/react';
import { ArrowUpDown, ChevronDown, CreditCard, ReceiptText, Wallet } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index as paymentsIndex, store as paymentsStore } from '@/routes/payments';
import { index as ordersIndex } from '@/routes/orders';

type BranchOption = {
    id: number;
    name: string;
};

type StatusOption = {
    value: string;
    label: string;
};

type MethodOption = {
    value: string;
    label: string;
};

type AwaitingOrder = {
    id: number;
    order_number: string;
    branch_name: string | null;
    table_code: string | null;
    status: string;
    total_amount: number;
    paid_total: number;
    amount_due: number;
    placed_at: string | null;
};

type PaymentHistoryItem = {
    id: number;
    order_id: number;
    order_number: string | null;
    branch_name: string | null;
    method: string;
    provider: string | null;
    status: string;
    reference: string | null;
    amount: number;
    paid_at: string | null;
    created_at: string | null;
};

type Props = {
    branches: BranchOption[];
    ordersAwaitingPayment: AwaitingOrder[];
    paymentHistory: PaymentHistoryItem[];
    filters: {
        branch_id: number | null;
        payment_status: string | null;
    };
    statusOptions: StatusOption[];
    methodOptions: MethodOption[];
    metrics: {
        orders_awaiting_payment: number;
        pending_payments: number;
        paid_count_today: number;
        paid_amount_today: number;
    };
    canRecordPayments: boolean;
};

type ReceiptDraft = {
    orderNumber: string;
    branchName: string;
    tableCode: string;
    amount: number;
    method: string;
    reference: string;
    provider: string;
    paidAt: string;
    cashierName: string;
    status: string;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const paymentStatusClasses: Record<string, string> = {
    pending: 'bg-amber-500 text-white',
    paid: 'bg-emerald-600 text-white',
    failed: 'bg-rose-600 text-white',
    refunded: 'bg-indigo-600 text-white',
};

export default function PaymentsIndex({
    branches,
    ordersAwaitingPayment,
    paymentHistory,
    filters,
    statusOptions,
    methodOptions,
    metrics,
    canRecordPayments,
}: Props) {
    const mobileRowPreviewLimit = 4;
    const page = usePage().props as {
        
        auth?: { user?: { name?: string } | null } | null;
    };
    
    const cashierName = page.auth?.user?.name ?? 'Cashier';
    const [awaitingSearch, setAwaitingSearch] = useState('');
    const [awaitingOrder, setAwaitingOrder] = useState<'due_desc' | 'due_asc' | 'latest'>('due_desc');
    const [historySearch, setHistorySearch] = useState('');
    const [historySortKey, setHistorySortKey] = useState<'order_number' | 'amount' | 'paid_at' | 'status'>('paid_at');
    const [historySortDirection, setHistorySortDirection] = useState<'asc' | 'desc'>('desc');
    const [historyRowsPerPage, setHistoryRowsPerPage] = useState<10 | 25 | 50>(10);
    const [historyPage, setHistoryPage] = useState(1);
    const [showAllAwaitingMobileRows, setShowAllAwaitingMobileRows] = useState(false);
    const [showAllHistoryMobileRows, setShowAllHistoryMobileRows] = useState(false);
    const [payingOrder, setPayingOrder] = useState<AwaitingOrder | null>(null);
        const receiptDraftRef = useRef<ReceiptDraft | null>(null);

        const openReceiptPopup = (receiptDraft: ReceiptDraft): void => {
                const receiptWindow = window.open('', '_blank', 'noopener,noreferrer,width=420,height=860');

                if (!receiptWindow) {
                        return;
                }

                const printableAmount = currencyFormatter.format(receiptDraft.amount);
                const escaped = (value: string): string => value
                        .replaceAll('&', '&amp;')
                        .replaceAll('<', '&lt;')
                        .replaceAll('>', '&gt;')
                        .replaceAll('"', '&quot;')
                        .replaceAll("'", '&#39;');

                const html = `<!doctype html>
<html>
<head>
    <meta charset="utf-8" />
    <title>Receipt ${escaped(receiptDraft.orderNumber)}</title>
    <style>
        body { font-family: monospace; margin: 0; padding: 16px; color: #111; }
        .paper { width: 80mm; margin: 0 auto; }
        .center { text-align: center; }
        .line { border-top: 1px dashed #111; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; gap: 8px; }
        .muted { color: #444; font-size: 12px; }
        .bold { font-weight: 700; }
        .caps { text-transform: uppercase; letter-spacing: 0.06em; }
        .actions { margin-top: 16px; display: flex; gap: 8px; }
        button { border: 1px solid #111; background: #fff; padding: 6px 10px; cursor: pointer; }
        @media print {
            .actions { display: none; }
            body { padding: 0; }
            .paper { width: 100%; }
        }
    </style>
</head>
<body>
    <main class="paper">
        <div class="center">
            <div class="bold">${escaped(receiptDraft.branchName)}</div>
            <div class="muted">CASHIER RECEIPT</div>
        </div>
        <div class="line"></div>
        <div class="row"><span>Order</span><span class="bold">${escaped(receiptDraft.orderNumber)}</span></div>
        <div class="row"><span>Table</span><span>${escaped(receiptDraft.tableCode)}</span></div>
        <div class="row"><span>Method</span><span class="caps">${escaped(receiptDraft.method)}</span></div>
        <div class="row"><span>Status</span><span class="caps">${escaped(receiptDraft.status)}</span></div>
        <div class="row"><span>Ref</span><span>${escaped(receiptDraft.reference || '-')}</span></div>
        <div class="row"><span>Provider</span><span>${escaped(receiptDraft.provider || '-')}</span></div>
        <div class="row"><span>Cashier</span><span>${escaped(receiptDraft.cashierName)}</span></div>
        <div class="row"><span>Time</span><span>${escaped(receiptDraft.paidAt)}</span></div>
        <div class="line"></div>
        <div class="row bold"><span>Total Paid</span><span>${escaped(printableAmount)}</span></div>
        <div class="line"></div>
        <p class="center muted">Terima kasih</p>
        <div class="actions">
            <button onclick="window.print()">Print</button>
            <button onclick="window.close()">Close</button>
        </div>
    </main>
    <script>setTimeout(() => window.print(), 120);</script>
</body>
</html>`;

                receiptWindow.document.open();
                receiptWindow.document.write(html);
                receiptWindow.document.close();
        };

    const toggleHistorySort = (nextKey: 'order_number' | 'amount' | 'paid_at' | 'status') => {
        if (historySortKey === nextKey) {
            setHistorySortDirection((previousDirection) => (previousDirection === 'asc' ? 'desc' : 'asc'));
            setHistoryPage(1);
            setShowAllHistoryMobileRows(false);

            return;
        }

        setHistorySortKey(nextKey);
        setHistorySortDirection(nextKey === 'paid_at' ? 'desc' : 'asc');
        setHistoryPage(1);
        setShowAllHistoryMobileRows(false);
    };

    const getPaymentHistoryTimestamp = (payment: PaymentHistoryItem): number => {
        const rawTimestamp = payment.paid_at ?? payment.created_at;

        return rawTimestamp ? new Date(rawTimestamp).getTime() : 0;
    };

    const visibleAwaiting = useMemo(() => {
        const keyword = awaitingSearch.trim().toLowerCase();
        const filtered = keyword === ''
            ? ordersAwaitingPayment
            : ordersAwaitingPayment.filter((order) => {
                  return [order.order_number, order.branch_name ?? '', order.table_code ?? '']
                      .join(' ')
                      .toLowerCase()
                      .includes(keyword);
              });

        return [...filtered].sort((left, right) => {
            if (awaitingOrder === 'due_asc') {
                return left.amount_due - right.amount_due;
            }

            if (awaitingOrder === 'latest') {
                const leftTime = left.placed_at ? new Date(left.placed_at).getTime() : 0;
                const rightTime = right.placed_at ? new Date(right.placed_at).getTime() : 0;

                return rightTime - leftTime;
            }

            return right.amount_due - left.amount_due;
        });
    }, [awaitingOrder, awaitingSearch, ordersAwaitingPayment]);

    const filteredHistory = useMemo(() => {
        const keyword = historySearch.trim().toLowerCase();

        if (keyword === '') {
            return paymentHistory;
        }

        return paymentHistory.filter((payment) => {
            return [
                payment.order_number ?? '',
                payment.branch_name ?? '',
                payment.method,
                payment.status,
                payment.reference ?? '',
            ]
                .join(' ')
                .toLowerCase()
                .includes(keyword);
        });
    }, [historySearch, paymentHistory]);

    const sortedHistory = useMemo(() => {
        return [...filteredHistory].sort((left, right) => {
            if (historySortKey === 'amount') {
                return historySortDirection === 'asc'
                    ? left.amount - right.amount
                    : right.amount - left.amount;
            }

            if (historySortKey === 'paid_at') {
                const leftTime = getPaymentHistoryTimestamp(left);
                const rightTime = getPaymentHistoryTimestamp(right);

                return historySortDirection === 'asc' ? leftTime - rightTime : rightTime - leftTime;
            }

            const leftValue = historySortKey === 'order_number'
                ? (left.order_number ?? `#${left.order_id}`)
                : left.status;
            const rightValue = historySortKey === 'order_number'
                ? (right.order_number ?? `#${right.order_id}`)
                : right.status;
            const comparison = leftValue.localeCompare(rightValue, 'id-ID');

            return historySortDirection === 'asc' ? comparison : comparison * -1;
        });
    }, [filteredHistory, historySortDirection, historySortKey]);

    const totalHistoryPages = Math.max(1, Math.ceil(sortedHistory.length / historyRowsPerPage));
    const currentHistoryPage = Math.min(historyPage, totalHistoryPages);

    const paginatedHistory = useMemo(() => {
        const start = (currentHistoryPage - 1) * historyRowsPerPage;

        return sortedHistory.slice(start, start + historyRowsPerPage);
    }, [currentHistoryPage, historyRowsPerPage, sortedHistory]);


    return (
        <>
            <Head title="Payment Operations" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Payment Operations"
                        description="Catat pelunasan order, pantau status transaksi, dan cek performa pembayaran harian."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Awaiting Payment
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.orders_awaiting_payment}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Pending Transactions
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">
                                {metrics.pending_payments}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Paid Count Today
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#0d8f4a]">
                                {metrics.paid_count_today}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Paid Amount Today
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {currencyFormatter.format(metrics.paid_amount_today)}
                            </p>
                        </article>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-4 md:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-semibold text-[#1d1d1d]">Filter Pembayaran</h2>

                        <Form
                            {...paymentsIndex.form()}
                            className={`grid w-full gap-2 sm:w-auto ${branches.length > 1 ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}
                        >
                            {branches.length > 1 ? (
                                <select
                                    id="branch_id"
                                    name="branch_id"
                                    defaultValue={filters.branch_id ?? ''}
                                    onChange={(event) => event.currentTarget.form?.requestSubmit()}
                                    className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                >
                                    <option value="">Semua cabang</option>
                                    {branches.map((branch) => (
                                        <option key={branch.id} value={branch.id}>
                                            {branch.name}
                                        </option>
                                    ))}
                                </select>
                            ) : null}

                            <select
                                id="payment_status"
                                name="payment_status"
                                defaultValue={filters.payment_status ?? ''}
                                onChange={(event) => event.currentTarget.form?.requestSubmit()}
                                className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                <option value="">Semua status</option>
                                {statusOptions.map((statusOption) => (
                                    <option
                                        key={statusOption.value}
                                        value={statusOption.value}
                                    >
                                        {statusOption.label}
                                    </option>
                                ))}
                            </select>
                        </Form>
                    </div>
                </section>

                <section className="space-y-3">
                    <div className="flex items-center gap-2 text-[#8f1e31]">
                        <Wallet className="size-4" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Order Awaiting Payment
                        </h2>
                    </div>

                    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="awaiting_search">Cari</Label>
                            <Input
                                id="awaiting_search"
                                value={awaitingSearch}
                                onChange={(event) => setAwaitingSearch(event.target.value)}
                                placeholder="Cari no order, cabang, meja..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="awaiting_order">Order</Label>
                            <select
                                id="awaiting_order"
                                value={awaitingOrder}
                                onChange={(event) =>
                                    setAwaitingOrder(event.target.value as 'due_desc' | 'due_asc' | 'latest')
                                }
                                className="h-10 w-full rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20 md:min-w-[220px]"
                            >
                                <option value="due_desc">Sisa terbesar</option>
                                <option value="due_asc">Sisa terkecil</option>
                                <option value="latest">Terbaru</option>
                            </select>
                        </div>
                    </div>

                    {visibleAwaiting.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                            Semua order sudah dilunasi untuk filter saat ini.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllAwaitingMobileRows
                                    ? visibleAwaiting
                                    : visibleAwaiting.slice(0, mobileRowPreviewLimit)
                                ).map((order) => (
                                    <article key={`mobile-awaiting-${order.id}`} className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-[#1d1d1d]">{order.order_number}</p>
                                                <p className="text-xs text-neutral-500">{order.branch_name ?? 'Unknown branch'} • Meja {order.table_code ?? '-'}</p>
                                            </div>
                                            <Badge className="bg-[#b11226] text-white">Due</Badge>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-600">
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Tagihan</p>
                                                <p className="font-medium text-[#1d1d1d]">{currencyFormatter.format(order.total_amount)}</p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Sisa</p>
                                                <p className="font-medium text-[#b11226]">{currencyFormatter.format(order.amount_due)}</p>
                                            </div>
                                        </div>

                                        <p className="mt-2 text-[11px] text-neutral-500">Paid: {currencyFormatter.format(order.paid_total)}</p>

                                        {canRecordPayments ? (
                                            <div className="mt-3">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button type="button" size="sm" variant="outline" className="w-full justify-between">
                                                            Action
                                                            <ChevronDown className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={() => setPayingOrder(order)}>
                                                            <CreditCard className="size-4" />
                                                            Catat Pembayaran
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        ) : null}
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[1120px] text-sm">
                                <thead className="bg-[#fff6f8]">
                                    <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                                        <th className="px-3 py-2">Order</th>
                                        <th className="px-3 py-2">Cabang/Meja</th>
                                        <th className="px-3 py-2">Tagihan</th>
                                        <th className="px-3 py-2">Sisa</th>
                                        <th className="px-3 py-2">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleAwaiting.map((order) => (
                                        <tr key={order.id} className="border-b border-[#f2dee2] align-top last:border-b-0">
                                            <td className="px-3 py-3 font-medium text-[#1d1d1d]">{order.order_number}</td>
                                            <td className="px-3 py-3 text-neutral-700">
                                                {order.branch_name ?? 'Unknown branch'}
                                                <div className="text-xs text-neutral-500">Meja {order.table_code ?? '-'}</div>
                                            </td>
                                            <td className="px-3 py-3 text-neutral-700">
                                                <div>Total: {currencyFormatter.format(order.total_amount)}</div>
                                                <div className="text-xs text-neutral-500">Paid: {currencyFormatter.format(order.paid_total)}</div>
                                            </td>
                                            <td className="px-3 py-3 font-semibold text-[#b11226]">{currencyFormatter.format(order.amount_due)}</td>
                                            <td className="px-3 py-3">
                                                {canRecordPayments ? (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button type="button" size="sm" variant="outline">
                                                                Action
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem onClick={() => setPayingOrder(order)}>
                                                                <CreditCard className="size-4" />
                                                                Catat Pembayaran
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                ) : null}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {visibleAwaiting.length > mobileRowPreviewLimit ? (
                        <div className="md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowAllAwaitingMobileRows((previous) => !previous)}
                            >
                                {showAllAwaitingMobileRows
                                    ? 'Tutup daftar'
                                    : `Lihat ${visibleAwaiting.length - mobileRowPreviewLimit} data lainnya`}
                            </Button>
                        </div>
                    ) : null}
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-3 flex items-center gap-2 text-[#8f1e31]">
                        <ReceiptText className="size-4" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Payment History
                        </h2>
                    </div>

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="history_search">Cari</Label>
                            <Input
                                id="history_search"
                                value={historySearch}
                                onChange={(event) => {
                                    setHistorySearch(event.target.value);
                                    setHistoryPage(1);
                                    setShowAllHistoryMobileRows(false);
                                }}
                                placeholder="Cari order, cabang, method..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="history_rows">Tampil</Label>
                            <select
                                id="history_rows"
                                value={historyRowsPerPage}
                                onChange={(event) => {
                                    setHistoryRowsPerPage(Number(event.target.value) as 10 | 25 | 50);
                                    setHistoryPage(1);
                                    setShowAllHistoryMobileRows(false);
                                }}
                                className="h-10 w-full rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20 md:min-w-[220px]"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>
                        </div>
                    </div>

                    <p className="mb-3 text-xs text-neutral-500">
                        Menampilkan {paginatedHistory.length} dari {sortedHistory.length} data.
                    </p>

                    {sortedHistory.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada histori pembayaran untuk filter ini.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllHistoryMobileRows
                                    ? paginatedHistory
                                    : paginatedHistory.slice(0, mobileRowPreviewLimit)
                                ).map((payment) => (
                                    <article key={`mobile-history-${payment.id}`} className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-[#1d1d1d]">{payment.order_number ?? `#${payment.order_id}`}</p>
                                                <p className="text-xs text-neutral-500">{payment.branch_name ?? '-'}</p>
                                            </div>
                                            <Badge
                                                className={
                                                    paymentStatusClasses[payment.status] ??
                                                    'bg-neutral-500 text-white'
                                                }
                                            >
                                                {payment.status}
                                            </Badge>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-600">
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Method</p>
                                                <p className="font-medium text-[#1d1d1d]">{payment.method}</p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Amount</p>
                                                <p className="font-medium text-[#1d1d1d]">{currencyFormatter.format(payment.amount)}</p>
                                            </div>
                                        </div>

                                        <p className="mt-2 text-[11px] text-neutral-500">
                                            {payment.paid_at
                                                ? new Date(payment.paid_at).toLocaleString('id-ID')
                                                : payment.created_at
                                                  ? new Date(payment.created_at).toLocaleString('id-ID')
                                                  : '-'}
                                        </p>
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[860px] text-left text-sm">
                                    <thead className="bg-[#fff6f8]">
                                        <tr className="border-b border-[#efd3d8] text-xs uppercase tracking-[0.08em] text-neutral-500">
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center gap-1 hover:text-[#8f1e31]"
                                                    onClick={() => toggleHistorySort('order_number')}
                                                >
                                                    Order
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">Cabang</th>
                                            <th className="px-3 py-2">Method</th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center gap-1 hover:text-[#8f1e31]"
                                                    onClick={() => toggleHistorySort('status')}
                                                >
                                                    Status
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center gap-1 hover:text-[#8f1e31]"
                                                    onClick={() => toggleHistorySort('amount')}
                                                >
                                                    Amount
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center gap-1 hover:text-[#8f1e31]"
                                                    onClick={() => toggleHistorySort('paid_at')}
                                                >
                                                    Time
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedHistory.map((payment) => (
                                            <tr
                                                key={payment.id}
                                                className="border-b border-[#f2dee2] align-top last:border-b-0"
                                            >
                                                <td className="px-3 py-3 font-medium text-[#1d1d1d]">
                                                    {payment.order_number ?? `#${payment.order_id}`}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {payment.branch_name ?? '-'}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {payment.method}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <Badge
                                                        className={
                                                            paymentStatusClasses[payment.status] ??
                                                            'bg-neutral-500 text-white'
                                                        }
                                                    >
                                                        {payment.status}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {currencyFormatter.format(payment.amount)}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-600">
                                                    {payment.paid_at
                                                        ? new Date(payment.paid_at).toLocaleString('id-ID')
                                                        : payment.created_at
                                                          ? new Date(payment.created_at).toLocaleString('id-ID')
                                                          : '-'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {sortedHistory.length > 0 && paginatedHistory.length > mobileRowPreviewLimit ? (
                        <div className="mt-3 md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowAllHistoryMobileRows((previous) => !previous)}
                            >
                                {showAllHistoryMobileRows
                                    ? 'Tutup daftar'
                                    : `Lihat ${paginatedHistory.length - mobileRowPreviewLimit} data lainnya`}
                            </Button>
                        </div>
                    ) : null}

                    {sortedHistory.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Halaman {currentHistoryPage} dari {totalHistoryPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentHistoryPage <= 1}
                                    onClick={() => {
                                        setHistoryPage((previousPage) => Math.max(1, previousPage - 1));
                                        setShowAllHistoryMobileRows(false);
                                    }}
                                >
                                    Prev
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentHistoryPage >= totalHistoryPages}
                                    onClick={() => {
                                        setHistoryPage((previousPage) => Math.min(totalHistoryPages, previousPage + 1));
                                        setShowAllHistoryMobileRows(false);
                                    }}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <Dialog
                    open={payingOrder !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setPayingOrder(null);
                        }
                    }}
                >
                    <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                        <DialogHeader>
                            <DialogTitle>Catat Pembayaran</DialogTitle>
                            <DialogDescription>
                                {payingOrder
                                    ? `Order ${payingOrder.order_number} - sisa ${currencyFormatter.format(payingOrder.amount_due)}`
                                    : 'Catat pembayaran order.'}
                            </DialogDescription>
                        </DialogHeader>

                        {payingOrder ? (
                            <Form
                                {...paymentsStore.form()}
                                className="grid gap-4 md:grid-cols-2"
                                onSubmit={(event) => {
                                    if (!payingOrder) {
                                        return;
                                    }

                                    const formData = new FormData(event.currentTarget);
                                    receiptDraftRef.current = {
                                        orderNumber: payingOrder.order_number,
                                        branchName: payingOrder.branch_name ?? 'Unknown branch',
                                        tableCode: payingOrder.table_code ?? '-',
                                        amount: Number(formData.get('amount') ?? 0),
                                        method: String(formData.get('method') ?? 'cash'),
                                        reference: String(formData.get('reference') ?? ''),
                                        provider: String(formData.get('provider') ?? ''),
                                        paidAt: new Date().toLocaleString('id-ID'),
                                        cashierName,
                                        status: String(formData.get('status') ?? 'paid'),
                                    };
                                }}
                                onSuccess={() => {
                                    if (receiptDraftRef.current?.status === 'paid') {
                                        openReceiptPopup(receiptDraftRef.current);
                                    }

                                    receiptDraftRef.current = null;
                                    setPayingOrder(null);
                                }}
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <input type="hidden" name="order_id" value={payingOrder.id} />

                                        <div className="grid gap-2">
                                            <Label htmlFor="pay_method">Metode</Label>
                                            <select
                                                id="pay_method"
                                                name="method"
                                                defaultValue="cash"
                                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-2 focus-visible:ring-[#b11226]/20"
                                            >
                                                {methodOptions.map((methodOption) => (
                                                    <option key={`${payingOrder.id}-${methodOption.value}`} value={methodOption.value}>
                                                        {methodOption.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.method} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="pay_status">Status transaksi</Label>
                                            <select
                                                id="pay_status"
                                                name="status"
                                                defaultValue="paid"
                                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-2 focus-visible:ring-[#b11226]/20"
                                            >
                                                {statusOptions.map((statusOption) => (
                                                    <option key={`${payingOrder.id}-${statusOption.value}`} value={statusOption.value}>
                                                        {statusOption.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.status} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="pay_amount">Nominal</Label>
                                            <Input
                                                id="pay_amount"
                                                name="amount"
                                                type="number"
                                                min={0.01}
                                                step="0.01"
                                                defaultValue={payingOrder.amount_due}
                                            />
                                            <InputError message={errors.amount} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="pay_reference">Reference (opsional)</Label>
                                            <Input id="pay_reference" name="reference" placeholder="TRX-..." />
                                            <InputError message={errors.reference} />
                                        </div>

                                        <div className="grid gap-2 md:col-span-2">
                                            <Label htmlFor="pay_provider">Provider (opsional)</Label>
                                            <Input id="pay_provider" name="provider" placeholder="Midtrans / Xendit / Manual" />
                                            <InputError message={errors.provider} />
                                        </div>

                                        <div className="md:col-span-2 flex justify-end gap-2">
                                            <Button type="button" variant="outline" onClick={() => setPayingOrder(null)}>
                                                Batal
                                            </Button>
                                            <Button
                                                type="submit"
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={processing}
                                            >
                                                <CreditCard className="size-4" />
                                                {processing ? 'Mencatat...' : 'Catat Pembayaran'}
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </Form>
                        ) : null}
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}

PaymentsIndex.layout = (props: object) => ({
    breadcrumbs: [
        {
            title: 'Payment Operations',
            href: ordersIndex(),
        },
    ],
});
