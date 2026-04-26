import { Head, router, usePage } from '@inertiajs/react';
import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { getEcho } from '@/lib/echo';
import kitchen from '@/routes/kitchen';

type Minute = `${number}` | `${number}${number}`;

type Order = {
    id: number;
    order_number: string;
    branch_name?: string;
    table_code?: string;
    status: string;
    status_label: string;
    placed_at?: string;
    updated_at?: string;
    notes?: string;
    items_detail: Array<{
        item_name: string;
        quantity: number;
        notes?: string;
    }>;
};

type Section = {
    label: string;
    color: string;
    border: string;
    orders: Order[];
};

type Props = {
    branches: Array<{ id: number; name: string }>;
    filters: {
        branch_id: number | null;
        show_all_branches: boolean;
    };
    sections: {
        incoming: Section;
        preparing: Section;
        ready: Section;
    };
    metrics: {
        incoming_count: number;
        preparing_count: number;
        ready_count: number;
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

type StatusOption = {
    value: string;
    label: string;
};

const ALL_BRANCHES = 'all';

const kitchenStatusOptions: Record<string, StatusOption[]> = {
    new: [
        {
            value: 'confirmed',
            label: 'Konfirmasi Pesanan',
        },
    ],
    confirmed: [
        {
            value: 'preparing',
            label: 'Sedang Disiapkan',
        },
    ],
    preparing: [
        {
            value: 'ready',
            label: 'Siap Diantar',
        },
    ],
    ready: [
        {
            value: 'served',
            label: 'Diantar',
        },
    ],
};

function formatMinutesElapsed(timestamp: string | undefined): Minute {
    if (!timestamp) {
        return '0';
    }

    const placed = new Date(timestamp);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - placed.getTime()) / 60000);

    return Math.max(0, diffMinutes).toString() as Minute;
}

export default function KitchenBoard({
    branches,
    filters,
    sections,
    metrics,
    canUpdateOrders,
}: Props) {
    const {
        auth: {
            user: { id: userId },
        },
    } = usePage<SharedProps>().props;

    const [selectedBranchId, setSelectedBranchId] = useState<string>(
        filters.show_all_branches ? ALL_BRANCHES : (filters.branch_id ? String(filters.branch_id) : ALL_BRANCHES),
    );
    const [editingOrder, setEditingOrder] = useState<Order | null>(null);

    useEffect(() => {
        const echo = getEcho();

        if (echo === null) {
            return;
        }

        const channel = echo.private(`users.${userId}`);

        const handleOperationsUpdated = (payload: OperationsUpdatedPayload): void => {
            if (!filters.show_all_branches && typeof filters.branch_id === 'number' && payload.branch_id !== filters.branch_id) {
                return;
            }

            router.reload({
                only: ['sections', 'metrics'],
            });
        };

        channel.listen('.operations.updated', handleOperationsUpdated);

        return () => {
            channel.stopListening('.operations.updated', handleOperationsUpdated);
        };
    }, [filters.branch_id, filters.show_all_branches, userId]);

    const { data, setData, patch, processing, errors } = useForm({
        status: '',
    });

    const getAvailableStatusOptions = (currentStatus: string): StatusOption[] =>
        kitchenStatusOptions[currentStatus] ?? [];

    const handleStatusChange = (order: Order) => {
        const nextOptions = getAvailableStatusOptions(order.status);

        setEditingOrder(order);
        setData('status', nextOptions[0]?.value ?? '');
    };

    const handleUpdateStatus = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!editingOrder || !data.status) {
            return;
        }

        patch(kitchen.updateStatus.url({ order: editingOrder.id }), {
            onSuccess: () => {
                setEditingOrder(null);
            },
        });
    };

    const handleBranchChange = (branchId: string) => {
        setSelectedBranchId(branchId);

        const url = new URL(window.location.href);

        if (branchId === ALL_BRANCHES) {
            url.searchParams.set('branch_id', ALL_BRANCHES);
        } else {
            url.searchParams.set('branch_id', branchId);
        }

        window.location.href = url.toString();
    };

    const availableStatusOptions = editingOrder
        ? getAvailableStatusOptions(editingOrder.status)
        : [];

    const OrderCard = ({ order, section }: { order: Order; section: Section }) => {
        const elapsedMinutes = formatMinutesElapsed(order.placed_at);

        return (
            <div
                className={`rounded-xl border-2 p-4 ${section.border}`}
                key={`${order.id}-${order.status}`}
            >
                <div className="mb-3 flex items-start justify-between">
                    <div>
                        <p className="text-sm font-bold text-[#1d1d1d]">
                            Pesanan #{order.order_number}
                        </p>
                        {order.table_code && (
                            <p className="mt-1 text-xs text-neutral-600">
                                Meja: <span className="font-semibold">{order.table_code}</span>
                            </p>
                        )}
                    </div>
                    <div className="text-right">
                        <p className="text-2xl font-bold text-[#b11226]">
                            {elapsedMinutes}
                            <span className="text-xs">m</span>
                        </p>
                        <p className="text-xs text-neutral-500">elapsed</p>
                    </div>
                </div>

                {order.notes && (
                    <div className="mb-3 rounded-lg bg-yellow-50 p-2 text-xs text-yellow-800">
                        <p className="font-semibold">Catatan:</p>
                        <p>{order.notes}</p>
                    </div>
                )}

                <div className="mb-4 space-y-2">
                    {order.items_detail.map((item, idx) => (
                        <div key={idx} className="border-l-2 border-neutral-200 pl-3 text-xs">
                            <p className="font-semibold text-neutral-800">
                                {item.item_name} × <span className="text-base">{item.quantity}</span>
                            </p>
                            {item.notes && (
                                <p className="mt-1 text-neutral-600">
                                    <span className="text-[10px] uppercase text-neutral-500">
                                        Note:
                                    </span>
                                    {' '}
                                    {item.notes}
                                </p>
                            )}
                        </div>
                    ))}
                </div>

                <Button
                    onClick={() => handleStatusChange(order)}
                    className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                    disabled={!canUpdateOrders || processing}
                >
                    Ubah Status
                </Button>
            </div>
        );
    };

    return (
        <>
            <Head title="Kitchen Board" />

            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto rounded-xl p-4 md:p-6">
                {/* Header Section */}
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_70%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-[#8f1e31]">
                                Real-Time Operations
                            </p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Kitchen Board
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm text-neutral-600">
                                Pantau pesanan masuk, kelola progres persiapan, dan tandai siap
                                diantar.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Metrics */}
                <section className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-center">
                        <p className="text-xs uppercase tracking-[0.12em] text-orange-700">
                            Pesanan Masuk
                        </p>
                        <p className="mt-2 text-3xl font-bold text-orange-600">
                            {metrics.incoming_count}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-center">
                        <p className="text-xs uppercase tracking-[0.12em] text-blue-700">
                            Sedang Disiapkan
                        </p>
                        <p className="mt-2 text-3xl font-bold text-blue-600">
                            {metrics.preparing_count}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-center">
                        <p className="text-xs uppercase tracking-[0.12em] text-green-700">
                            Siap Diantar
                        </p>
                        <p className="mt-2 text-3xl font-bold text-green-600">
                            {metrics.ready_count}
                        </p>
                    </div>
                </section>

                {/* Filter */}
                {branches.length > 1 ? (
                    <div className="flex flex-col gap-3 md:flex-row md:items-end">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-[#1d1d1d]">
                                Filter Cabang
                            </label>
                            <Select value={String(selectedBranchId ?? ALL_BRANCHES)} onValueChange={handleBranchChange}>
                                <SelectTrigger className="mt-2 border-[#ebd5d9]">
                                    <SelectValue placeholder="Semua cabang" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_BRANCHES}>Semua cabang</SelectItem>
                                    {branches.map((branch) => (
                                        <SelectItem key={branch.id} value={String(branch.id)}>
                                            {branch.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                ) : null}

                {/* Desktop: Kanban Layout */}
                <div className="hidden gap-4 md:grid md:grid-cols-3">
                    {Object.entries(sections).map(([key, section]) => (
                        <div
                            key={key}
                            className={`rounded-2xl border-2 p-4 ${section.color} ${section.border}`}
                        >
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    {section.label}
                                </h2>
                                <span className="rounded-full bg-[#b11226] px-2.5 py-1 text-sm font-bold text-white">
                                    {section.orders.length}
                                </span>
                            </div>
                            <div className="space-y-3">
                                {section.orders.map((order) => (
                                    <OrderCard key={order.id} order={order} section={section} />
                                ))}
                                {section.orders.length === 0 && (
                                    <div className="rounded-lg border-2 border-dashed border-neutral-300 py-8 text-center text-sm text-neutral-500">
                                        Tidak ada pesanan
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Mobile: Tabbed/Stacked Layout */}
                <div className="md:hidden">
                    {Object.entries(sections).map(([key, section]) => (
                        <div key={key} className="mb-6">
                            <div className="mb-3 flex items-center justify-between rounded-xl bg-[#f5f5f5] px-4 py-3">
                                <h2 className="text-base font-semibold text-[#1d1d1d]">
                                    {section.label}
                                </h2>
                                <span className="rounded-full bg-[#b11226] px-3 py-1 text-sm font-bold text-white">
                                    {section.orders.length}
                                </span>
                            </div>
                            <div className="space-y-3">
                                {section.orders.map((order) => (
                                    <OrderCard key={order.id} order={order} section={section} />
                                ))}
                                {section.orders.length === 0 && (
                                    <div className="rounded-lg border-2 border-dashed border-neutral-300 py-8 text-center text-sm text-neutral-500">
                                        Tidak ada pesanan
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Status Update Dialog */}
            <Dialog open={editingOrder !== null} onOpenChange={(open) => !open && setEditingOrder(null)}>
                <DialogContent>
                    <DialogTitle>Ubah Status Pesanan</DialogTitle>
                    <DialogDescription>
                        {editingOrder
                            ? `Ubah status untuk pesanan #${editingOrder.order_number}.`
                            : 'Ubah status pesanan.'}
                    </DialogDescription>

                    {editingOrder && canUpdateOrders ? (
                        <form onSubmit={handleUpdateStatus} className="space-y-4">
                            <div className="grid gap-2">
                                <label className="text-sm font-medium text-neutral-700">
                                    Status
                                </label>
                                <Select
                                    value={data.status}
                                    onValueChange={(value) => setData('status', value)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableStatusOptions.map((statusOption) => (
                                            <SelectItem
                                                key={statusOption.value}
                                                value={statusOption.value}
                                            >
                                                {statusOption.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.status && (
                                    <p className="text-sm text-red-600">{errors.status}</p>
                                )}
                                {availableStatusOptions.length === 1 && (
                                    <p className="text-xs text-neutral-500">
                                        Status berikutnya mengikuti alur operasional dapur.
                                    </p>
                                )}
                            </div>

                            <div className="flex gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setEditingOrder(null)}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    className="flex-1 bg-[#b11226] text-white hover:bg-[#920f1f]"
                                    disabled={processing || !data.status}
                                >
                                    {processing ? 'Memproses...' : 'Simpan'}
                                </Button>
                            </div>
                        </form>
                    ) : (
                        <p className="text-sm text-neutral-600">
                            Anda tidak memiliki izin untuk mengubah status pesanan.
                        </p>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
