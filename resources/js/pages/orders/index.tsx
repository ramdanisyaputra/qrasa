import { Form, Head, router, usePage } from '@inertiajs/react';
import {
    ArrowUpDown,
    ChevronDown,
    Eye,
    ShoppingBag,
    Timer,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Heading from '@/components/heading';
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
import { Label } from '@/components/ui/label';
import { getEcho } from '@/lib/echo';
import { index as ordersIndex, updateStatus } from '@/routes/orders';

type BranchOption = {
    id: number;
    name: string;
};

type StatusOption = {
    value: string;
    label: string;
};

type OrderItem = {
    id: number;
    order_number: string;
    branch_name: string | null;
    table_code: string | null;
    channel: string;
    customer_name: string | null;
    customer_phone: string | null;
    status: string;
    status_label: string;
    subtotal: number;
    total_amount: number;
    placed_at: string | null;
    updated_at: string | null;
    notes: string | null;
    items_count: number;
    items_quantity: number;
    items_preview: string[];
    items_detail: Array<{
        item_name: string;
        quantity: number;
        line_subtotal: number;
        notes: string | null;
    }>;
};

type Props = {
    branches: BranchOption[];
    orders: OrderItem[];
    filters: {
        branch_id: number | null;
        show_all_branches: boolean;
        status: string | null;
    };
    statusOptions: StatusOption[];
    metrics: {
        today_total: number;
        active_total: number;
        completed_today: number;
        revenue_today: number;
    };
    canUpdateOrders: boolean;
};

type SharedProps = {
    auth: {
        user: {
            id: number;
        };
    };
};

type OperationsUpdatedPayload = {
    branch_id: number;
    order_id: number | null;
    reason: string;
    updated_at: string;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const statusColorMap: Record<string, string> = {
    new: 'bg-sky-600 text-white',
    confirmed: 'bg-indigo-600 text-white',
    preparing: 'bg-amber-500 text-white',
    ready: 'bg-violet-600 text-white',
    served: 'bg-emerald-600 text-white',
    completed: 'bg-emerald-700 text-white',
    cancelled: 'bg-rose-600 text-white',
};

const ALL_BRANCHES = 'all';

const validStatusTransitions: Record<string, string[]> = {
    new: ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['cancelled'],
    ready: ['served', 'cancelled'],
    served: ['completed'],
    completed: [],
    cancelled: [],
};

const statusActionLabels: Record<string, string> = {
    confirmed: 'Terima Order',
    preparing: 'Mulai Masak',
    served: 'Sudah Diantar',
    completed: 'Selesaikan',
    cancelled: 'Batalkan',
};

export default function OrdersIndex({
    branches,
    orders,
    filters,
    statusOptions,
    metrics,
    canUpdateOrders,
}: Props) {
    const {
        auth: {
            user: { id: userId },
        },
    } = usePage<SharedProps>().props;

    const mobileRowPreviewLimit = 4;

    const [orderSearch, setOrderSearch] = useState('');
    const [sortKey, setSortKey] = useState<
        'order_number' | 'total_amount' | 'placed_at' | 'status_label'
    >('placed_at');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
    const [rowsPerPage, setRowsPerPage] = useState<10 | 25 | 50>(10);
    const [page, setPage] = useState(1);
    const [showAllMobileRows, setShowAllMobileRows] = useState(false);
    const [detailOrder, setDetailOrder] = useState<OrderItem | null>(null);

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
                only: ['orders', 'metrics'],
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

    const toggleSort = (
        nextKey: 'order_number' | 'total_amount' | 'placed_at' | 'status_label',
    ) => {
        if (sortKey === nextKey) {
            setSortDirection((previousDirection) =>
                previousDirection === 'asc' ? 'desc' : 'asc',
            );

            return;
        }

        setSortKey(nextKey);
        setSortDirection(nextKey === 'placed_at' ? 'desc' : 'asc');
    };

    const visibleOrders = useMemo(() => {
        const keyword = orderSearch.trim().toLowerCase();
        const filtered =
            keyword === ''
                ? orders
                : orders.filter((order) => {
                      return [
                          order.order_number,
                          order.branch_name ?? '',
                          order.customer_name ?? '',
                          order.table_code ?? '',
                          order.status_label,
                      ]
                          .join(' ')
                          .toLowerCase()
                          .includes(keyword);
                  });

        return [...filtered].sort((left, right) => {
            if (sortKey === 'total_amount') {
                return sortDirection === 'asc'
                    ? left.total_amount - right.total_amount
                    : right.total_amount - left.total_amount;
            }

            if (sortKey === 'placed_at') {
                const leftTime = left.placed_at
                    ? new Date(left.placed_at).getTime()
                    : 0;
                const rightTime = right.placed_at
                    ? new Date(right.placed_at).getTime()
                    : 0;

                return sortDirection === 'asc'
                    ? leftTime - rightTime
                    : rightTime - leftTime;
            }

            const leftValue =
                sortKey === 'order_number'
                    ? left.order_number
                    : left.status_label;
            const rightValue =
                sortKey === 'order_number'
                    ? right.order_number
                    : right.status_label;
            const comparison = leftValue.localeCompare(rightValue, 'id-ID');

            return sortDirection === 'asc' ? comparison : comparison * -1;
        });
    }, [orderSearch, orders, sortDirection, sortKey]);

    const totalPages = Math.max(
        1,
        Math.ceil(visibleOrders.length / rowsPerPage),
    );
    const currentPage = Math.min(page, totalPages);

    const paginatedOrders = useMemo(() => {
        const start = (currentPage - 1) * rowsPerPage;

        return visibleOrders.slice(start, start + rowsPerPage);
    }, [currentPage, rowsPerPage, visibleOrders]);

    const getPrimaryStatusAction = (order: OrderItem): StatusOption | null => {
        const nextStatus = (validStatusTransitions[order.status] ?? []).find(
            (status) => status !== 'cancelled',
        );

        if (!nextStatus) {
            return null;
        }

        return {
            value: nextStatus,
            label:
                statusActionLabels[nextStatus] ??
                statusOptions.find((status) => status.value === nextStatus)
                    ?.label ??
                nextStatus,
        };
    };

    const updateOrderStatus = (order: OrderItem, status: string): void => {
        router.patch(
            updateStatus.url([order.id]),
            { status },
            {
                preserveScroll: true,
            },
        );
    };

    const OrderStatusActions = ({
        order,
        compact = false,
    }: {
        order: OrderItem;
        compact?: boolean;
    }) => {
        const primaryAction = getPrimaryStatusAction(order);
        const canCancel = (validStatusTransitions[order.status] ?? []).includes(
            'cancelled',
        );

        if (!canUpdateOrders || (!primaryAction && !canCancel)) {
            return (
                <Badge
                    className={
                        statusColorMap[order.status] ??
                        'bg-neutral-500 text-white'
                    }
                >
                    {order.status_label}
                </Badge>
            );
        }

        return (
            <div
                className={`flex flex-wrap gap-2 ${compact ? 'justify-end' : ''}`}
            >
                {primaryAction ? (
                    <Button
                        type="button"
                        size="sm"
                        className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                        onClick={() =>
                            updateOrderStatus(order, primaryAction.value)
                        }
                    >
                        {primaryAction.label}
                    </Button>
                ) : null}
                {canCancel ? (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                        onClick={() => updateOrderStatus(order, 'cancelled')}
                    >
                        Batalkan
                    </Button>
                ) : null}
            </div>
        );
    };

    return (
        <>
            <Head title="Order Operations" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Order Operations"
                        description="Pantau order masuk, progres kitchen, dan transisi status order secara real-time operasional."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Today Orders
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.today_total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Active Queue
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">
                                {metrics.active_total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Completed Today
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#0d8f4a]">
                                {metrics.completed_today}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Pendapatan Terbayar
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {currencyFormatter.format(
                                    metrics.revenue_today,
                                )}
                            </p>
                        </article>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-4 md:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-semibold text-[#1d1d1d]">
                            Filter Antrian
                        </h2>

                        <Form
                            {...ordersIndex.form()}
                            className={`grid w-full gap-2 sm:w-auto ${branches.length > 1 ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}
                        >
                            {branches.length > 1 ? (
                                <select
                                    id="branch_id"
                                    name="branch_id"
                                    defaultValue={
                                        filters.show_all_branches
                                            ? ALL_BRANCHES
                                            : (filters.branch_id ?? '')
                                    }
                                    onChange={(event) =>
                                        event.currentTarget.form?.requestSubmit()
                                    }
                                    className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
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
                            ) : null}

                            <select
                                id="status"
                                name="status"
                                defaultValue={filters.status ?? ''}
                                onChange={(event) =>
                                    event.currentTarget.form?.requestSubmit()
                                }
                                className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                <option value="">Semua status</option>
                                {statusOptions.map((status) => (
                                    <option
                                        key={status.value}
                                        value={status.value}
                                    >
                                        {status.label}
                                    </option>
                                ))}
                            </select>
                        </Form>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="order_search">Cari</Label>
                            <input
                                id="order_search"
                                value={orderSearch}
                                onChange={(event) => {
                                    setOrderSearch(event.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari no order, cabang, customer..."
                                className="h-10 w-full rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="order_rows">Tampil</Label>
                            <select
                                id="order_rows"
                                value={rowsPerPage}
                                onChange={(event) => {
                                    setRowsPerPage(
                                        Number(event.target.value) as
                                            | 10
                                            | 25
                                            | 50,
                                    );
                                    setPage(1);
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
                        Menampilkan {paginatedOrders.length} dari{' '}
                        {visibleOrders.length} data.
                    </p>

                    {visibleOrders.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada order untuk filter saat ini.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllMobileRows
                                    ? paginatedOrders
                                    : paginatedOrders.slice(
                                          0,
                                          mobileRowPreviewLimit,
                                      )
                                ).map((order) => (
                                    <article
                                        key={`mobile-order-${order.id}`}
                                        className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <button
                                                    type="button"
                                                    className="text-left font-semibold text-[#1d1d1d] hover:text-[#b11226]"
                                                    onClick={() =>
                                                        setDetailOrder(order)
                                                    }
                                                >
                                                    {order.order_number}
                                                </button>
                                                <p className="text-xs text-neutral-500">
                                                    {order.customer_name ??
                                                        'Guest'}
                                                </p>
                                                <p className="text-xs text-neutral-500">
                                                    {order.branch_name ??
                                                        'Unknown branch'}{' '}
                                                    • Meja{' '}
                                                    {order.table_code ?? '-'}
                                                </p>
                                            </div>
                                            <OrderStatusActions
                                                order={order}
                                                compact
                                            />
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-600">
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">
                                                    Items
                                                </p>
                                                <p className="font-medium text-[#1d1d1d]">
                                                    {order.items_quantity}
                                                </p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">
                                                    Total
                                                </p>
                                                <p className="font-medium text-[#1d1d1d]">
                                                    {currencyFormatter.format(
                                                        order.total_amount,
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        <p className="mt-2 text-[11px] text-neutral-500">
                                            {order.placed_at
                                                ? new Date(
                                                      order.placed_at,
                                                  ).toLocaleString('id-ID')
                                                : '-'}
                                        </p>

                                        <div className="mt-3">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="w-full justify-between"
                                                    >
                                                        Action
                                                        <ChevronDown className="size-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            setDetailOrder(
                                                                order,
                                                            )
                                                        }
                                                    >
                                                        <Eye className="size-4" />
                                                        Detail
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[980px] text-sm">
                                    <thead className="bg-[#fff6f8]">
                                        <tr className="border-b border-[#efd3d8] text-left text-xs tracking-[0.08em] text-neutral-500 uppercase">
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort(
                                                            'order_number',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Order
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                Cabang/Meja
                                            </th>
                                            <th className="px-3 py-2">Items</th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort(
                                                            'total_amount',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Total
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort(
                                                            'status_label',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Status
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedOrders.map((order) => (
                                            <tr
                                                key={order.id}
                                                className="border-b border-[#f2dee2] align-top last:border-b-0"
                                            >
                                                <td className="px-3 py-3 break-words">
                                                    <a
                                                        href={`#order-${order.id}`}
                                                        className="font-semibold text-[#1d1d1d] hover:text-[#b11226]"
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            setDetailOrder(
                                                                order,
                                                            );
                                                        }}
                                                    >
                                                        {order.order_number}
                                                    </a>
                                                    <p className="text-xs text-neutral-600">
                                                        {order.customer_name ??
                                                            'Guest'}
                                                    </p>
                                                    <div className="mt-2">
                                                        <OrderStatusActions
                                                            order={order}
                                                        />
                                                    </div>
                                                    <p className="mt-1 text-xs text-neutral-500">
                                                        <span className="inline-flex items-center gap-1">
                                                            <Timer className="size-3.5" />
                                                            {order.placed_at
                                                                ? new Date(
                                                                      order.placed_at,
                                                                  ).toLocaleString(
                                                                      'id-ID',
                                                                  )
                                                                : '-'}
                                                        </span>
                                                    </p>
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {order.branch_name ??
                                                        'Unknown branch'}
                                                    <div className="text-xs text-neutral-500">
                                                        Meja{' '}
                                                        {order.table_code ??
                                                            '-'}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    <p className="inline-flex items-center gap-1 text-xs">
                                                        <ShoppingBag className="size-3.5" />
                                                        {order.items_quantity}{' '}
                                                        item
                                                    </p>
                                                    {order.items_preview
                                                        .length > 0 ? (
                                                        <p className="mt-1 text-xs break-words whitespace-normal text-neutral-500">
                                                            {order.items_preview.join(
                                                                ', ',
                                                            )}
                                                        </p>
                                                    ) : null}
                                                </td>
                                                <td className="px-3 py-3 font-medium text-[#1d1d1d]">
                                                    {currencyFormatter.format(
                                                        order.total_amount,
                                                    )}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <Badge
                                                        className={
                                                            statusColorMap[
                                                                order.status
                                                            ] ??
                                                            'bg-neutral-500 text-white'
                                                        }
                                                    >
                                                        {order.status_label}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                            >
                                                                Action
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    setDetailOrder(
                                                                        order,
                                                                    )
                                                                }
                                                            >
                                                                <Eye className="size-4" />
                                                                Detail
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {visibleOrders.length > 0 &&
                    paginatedOrders.length > mobileRowPreviewLimit ? (
                        <div className="mt-3 md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    setShowAllMobileRows(
                                        (previous) => !previous,
                                    )
                                }
                            >
                                {showAllMobileRows
                                    ? 'Tutup daftar'
                                    : `Lihat ${paginatedOrders.length - mobileRowPreviewLimit} data lainnya`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleOrders.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Halaman {currentPage} dari {totalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentPage <= 1}
                                    onClick={() =>
                                        setPage((previousPage) =>
                                            Math.max(1, previousPage - 1),
                                        )
                                    }
                                >
                                    Prev
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentPage >= totalPages}
                                    onClick={() =>
                                        setPage((previousPage) =>
                                            Math.min(
                                                totalPages,
                                                previousPage + 1,
                                            ),
                                        )
                                    }
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <Dialog
                    open={detailOrder !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setDetailOrder(null);
                        }
                    }}
                >
                    <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>Detail Order</DialogTitle>
                            <DialogDescription>
                                {detailOrder
                                    ? `Informasi lengkap untuk ${detailOrder.order_number}.`
                                    : 'Informasi order.'}
                            </DialogDescription>
                        </DialogHeader>

                        {detailOrder ? (
                            <div className="space-y-4 text-base">
                                <div className="rounded-lg border border-[#f0dde1] bg-[#fffafb] p-4">
                                    <p className="text-xl font-semibold text-[#1d1d1d]">
                                        {detailOrder.order_number}
                                    </p>
                                    <p className="text-base text-neutral-700">
                                        {detailOrder.branch_name ??
                                            'Unknown branch'}{' '}
                                        • Meja {detailOrder.table_code ?? '-'}
                                    </p>
                                    <p className="text-base text-neutral-700">
                                        Channel:{' '}
                                        {detailOrder.channel.toUpperCase()}
                                    </p>
                                </div>

                                <div className="grid gap-2 rounded-lg border border-[#f0dde1] p-4">
                                    <p className="text-sm font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                        Pelanggan
                                    </p>
                                    <p className="text-lg text-[#1d1d1d]">
                                        {detailOrder.customer_name ?? 'Guest'}
                                    </p>
                                    <p className="text-base text-neutral-700">
                                        {detailOrder.customer_phone ?? '-'}
                                    </p>
                                </div>

                                <div className="grid gap-2 rounded-lg border border-[#f0dde1] p-4">
                                    <p className="text-sm font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                        Status & Waktu
                                    </p>
                                    <div>
                                        <Badge
                                            className={`px-3 py-1 text-sm ${statusColorMap[detailOrder.status] ?? 'bg-neutral-500 text-white'}`}
                                        >
                                            {detailOrder.status_label}
                                        </Badge>
                                    </div>
                                    <p className="text-base text-neutral-700">
                                        {detailOrder.placed_at
                                            ? new Date(
                                                  detailOrder.placed_at,
                                              ).toLocaleString('id-ID')
                                            : '-'}
                                    </p>
                                </div>

                                <div className="grid gap-2 rounded-lg border border-[#f0dde1] p-4">
                                    <p className="text-sm font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                        Detail Item & Opsi
                                    </p>
                                    <p className="text-lg text-[#1d1d1d]">
                                        {detailOrder.items_quantity} item
                                    </p>
                                    {detailOrder.items_detail.length > 0 ? (
                                        <div className="space-y-3">
                                            {detailOrder.items_detail.map(
                                                (itemDetail, index) => (
                                                    <div
                                                        key={`${detailOrder.id}-${index}`}
                                                        className="rounded-md border border-[#f0dde1] bg-[#fffafb] p-3"
                                                    >
                                                        <p className="text-lg font-medium text-[#1d1d1d]">
                                                            {
                                                                itemDetail.item_name
                                                            }{' '}
                                                            x
                                                            {
                                                                itemDetail.quantity
                                                            }
                                                        </p>
                                                        <p className="text-sm text-neutral-700">
                                                            {currencyFormatter.format(
                                                                itemDetail.line_subtotal,
                                                            )}
                                                        </p>
                                                        <p className="text-sm text-neutral-600">
                                                            Opsi/Catatan:{' '}
                                                            {itemDetail.notes?.trim()
                                                                ? itemDetail.notes
                                                                : '-'}
                                                        </p>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    ) : (
                                        <p className="text-base text-neutral-600">
                                            Tidak ada detail item.
                                        </p>
                                    )}
                                </div>

                                <div className="rounded-lg border border-[#f0dde1] p-4">
                                    <p className="text-sm font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                        Total
                                    </p>
                                    <p className="text-2xl font-semibold text-[#1d1d1d]">
                                        {currencyFormatter.format(
                                            detailOrder.total_amount,
                                        )}
                                    </p>
                                </div>

                                <div className="rounded-lg border border-[#f0dde1] p-4">
                                    <p className="text-sm font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                        Catatan
                                    </p>
                                    <p className="text-base text-neutral-700">
                                        {detailOrder.notes?.trim()
                                            ? detailOrder.notes
                                            : '-'}
                                    </p>
                                </div>
                            </div>
                        ) : null}
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}

OrdersIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Order Operations',
            href: ordersIndex(),
        },
    ],
});
