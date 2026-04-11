import { Form, Head, usePage } from '@inertiajs/react';
import { CheckCircle2, ClipboardList, ShoppingBag, Timer } from 'lucide-react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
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
};

type Props = {
    branches: BranchOption[];
    orders: OrderItem[];
    filters: {
        branch_id: number | null;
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

export default function OrdersIndex({
    branches,
    orders,
    filters,
    statusOptions,
    metrics,
    canUpdateOrders,
}: Props) {
    const { currentTeam } = usePage().props;

    if (!currentTeam) {
        return null;
    }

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
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Today Orders
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.today_total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Active Queue
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">
                                {metrics.active_total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Completed Today
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#0d8f4a]">
                                {metrics.completed_today}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Revenue Today
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {currencyFormatter.format(metrics.revenue_today)}
                            </p>
                        </article>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Filter Queue
                        </h2>
                    </div>

                    <Form
                        {...ordersIndex.form(currentTeam.slug)}
                        className="flex flex-wrap items-end gap-3"
                    >
                        {({ processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="branch_id">Cabang</Label>
                                    <select
                                        id="branch_id"
                                        name="branch_id"
                                        defaultValue={filters.branch_id ?? ''}
                                        className="h-10 min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        <option value="">Semua cabang</option>
                                        {branches.map((branch) => (
                                            <option key={branch.id} value={branch.id}>
                                                {branch.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="status">Status</Label>
                                    <select
                                        id="status"
                                        name="status"
                                        defaultValue={filters.status ?? ''}
                                        className="h-10 min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        <option value="">Semua status</option>
                                        {statusOptions.map((status) => (
                                            <option key={status.value} value={status.value}>
                                                {status.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <Button type="submit" disabled={processing}>
                                    Tampilkan
                                </Button>
                            </>
                        )}
                    </Form>
                </section>

                <section className="space-y-3">
                    {orders.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada order untuk filter saat ini.
                        </p>
                    ) : null}

                    {orders.map((order) => (
                        <article
                            key={order.id}
                            className="rounded-2xl border border-[#efd3d8] bg-white p-5"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-lg font-semibold text-[#1d1d1d]">
                                            {order.order_number}
                                        </h3>
                                        <Badge
                                            className={
                                                statusColorMap[order.status] ??
                                                'bg-neutral-500 text-white'
                                            }
                                        >
                                            {order.status_label}
                                        </Badge>
                                    </div>
                                    <p className="mt-1 text-sm text-neutral-600">
                                        {order.branch_name ?? 'Unknown branch'}
                                        {' • '}
                                        Meja {order.table_code ?? '-'}
                                        {' • '}
                                        {order.customer_name ?? 'Guest'}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm text-neutral-500">Total</p>
                                    <p className="text-lg font-semibold text-[#1d1d1d]">
                                        {currencyFormatter.format(order.total_amount)}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-4 grid gap-3 text-xs text-neutral-600 sm:grid-cols-3">
                                <p className="inline-flex items-center gap-1">
                                    <ShoppingBag className="size-3.5" />
                                    {order.items_quantity} item ({order.items_count} baris)
                                </p>
                                <p className="inline-flex items-center gap-1">
                                    <Timer className="size-3.5" />
                                    {order.placed_at
                                        ? new Date(order.placed_at).toLocaleString('id-ID')
                                        : '-'}
                                </p>
                                <p className="inline-flex items-center gap-1">
                                    <ClipboardList className="size-3.5" />
                                    Channel: {order.channel.toUpperCase()}
                                </p>
                            </div>

                            {order.items_preview.length > 0 ? (
                                <ul className="mt-3 flex flex-wrap gap-2 text-xs text-neutral-700">
                                    {order.items_preview.map((itemPreview, index) => (
                                        <li
                                            key={`${order.id}-${index}`}
                                            className="rounded-full border border-[#ecd6db] bg-[#fff9fa] px-2 py-1"
                                        >
                                            {itemPreview}
                                        </li>
                                    ))}
                                </ul>
                            ) : null}

                            {order.notes ? (
                                <p className="mt-3 rounded-xl border border-[#f0dde1] bg-[#fffafb] px-3 py-2 text-sm text-neutral-700">
                                    Catatan: {order.notes}
                                </p>
                            ) : null}

                            {canUpdateOrders ? (
                                <Form
                                    {...updateStatus.form([currentTeam.slug, order.id])}
                                    className="mt-4 flex flex-wrap items-end gap-3"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <input
                                                type="hidden"
                                                name="branch_id"
                                                value={filters.branch_id ?? ''}
                                            />
                                            <input
                                                type="hidden"
                                                name="status_filter"
                                                value={filters.status ?? ''}
                                            />

                                            <div className="grid gap-2">
                                                <Label htmlFor={`status-${order.id}`}>
                                                    Ubah status
                                                </Label>
                                                <select
                                                    id={`status-${order.id}`}
                                                    name="status"
                                                    defaultValue={order.status}
                                                    className="h-10 min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                >
                                                    {statusOptions.map((status) => (
                                                        <option
                                                            key={`${order.id}-${status.value}`}
                                                            value={status.value}
                                                        >
                                                            {status.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.status} />
                                            </div>

                                            <Button
                                                type="submit"
                                                disabled={processing}
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                            >
                                                <CheckCircle2 className="size-4" />
                                                {processing
                                                    ? 'Memproses...'
                                                    : 'Update status'}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            ) : null}
                        </article>
                    ))}
                </section>
            </div>
        </>
    );
}

OrdersIndex.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Order Operations',
            href: props.currentTeam ? ordersIndex(props.currentTeam.slug) : '/',
        },
    ],
});
