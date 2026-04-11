import { Form, Head, usePage } from '@inertiajs/react';
import { CreditCard, ReceiptText, Wallet } from 'lucide-react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index as paymentsIndex, store as paymentsStore } from '@/routes/payments';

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
    const { currentTeam } = usePage().props;

    if (!currentTeam) {
        return null;
    }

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

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <h2 className="mb-3 text-lg font-semibold text-[#1d1d1d]">Filter Data</h2>

                    <Form
                        {...paymentsIndex.form(currentTeam.slug)}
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
                                    <Label htmlFor="payment_status">Status pembayaran</Label>
                                    <select
                                        id="payment_status"
                                        name="payment_status"
                                        defaultValue={filters.payment_status ?? ''}
                                        className="h-10 min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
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
                                </div>

                                <Button type="submit" disabled={processing}>
                                    Tampilkan
                                </Button>
                            </>
                        )}
                    </Form>
                </section>

                <section className="space-y-3">
                    <div className="flex items-center gap-2 text-[#8f1e31]">
                        <Wallet className="size-4" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Order Awaiting Payment
                        </h2>
                    </div>

                    {ordersAwaitingPayment.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                            Semua order sudah dilunasi untuk filter saat ini.
                        </p>
                    ) : null}

                    {ordersAwaitingPayment.map((order) => (
                        <article
                            key={order.id}
                            className="rounded-2xl border border-[#efd3d8] bg-white p-5"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-lg font-semibold text-[#1d1d1d]">
                                        {order.order_number}
                                    </h3>
                                    <p className="mt-1 text-sm text-neutral-600">
                                        {order.branch_name ?? 'Unknown branch'}
                                        {' • '}Meja {order.table_code ?? '-'}
                                    </p>
                                </div>
                                <div className="text-right text-sm">
                                    <p className="text-neutral-500">
                                        Due: {currencyFormatter.format(order.amount_due)}
                                    </p>
                                    <p className="text-neutral-500">
                                        Paid: {currencyFormatter.format(order.paid_total)}
                                    </p>
                                </div>
                            </div>

                            {canRecordPayments ? (
                                <Form
                                    {...paymentsStore.form(currentTeam.slug)}
                                    className="mt-4 grid gap-3 md:grid-cols-2"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <input type="hidden" name="order_id" value={order.id} />

                                            <div className="grid gap-2">
                                                <Label htmlFor={`method-${order.id}`}>
                                                    Metode
                                                </Label>
                                                <select
                                                    id={`method-${order.id}`}
                                                    name="method"
                                                    defaultValue="cash"
                                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                >
                                                    {methodOptions.map((methodOption) => (
                                                        <option
                                                            key={`${order.id}-${methodOption.value}`}
                                                            value={methodOption.value}
                                                        >
                                                            {methodOption.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.method} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`status-${order.id}`}>
                                                    Status transaksi
                                                </Label>
                                                <select
                                                    id={`status-${order.id}`}
                                                    name="status"
                                                    defaultValue="paid"
                                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                >
                                                    {statusOptions.map((statusOption) => (
                                                        <option
                                                            key={`${order.id}-${statusOption.value}`}
                                                            value={statusOption.value}
                                                        >
                                                            {statusOption.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.status} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`amount-${order.id}`}>
                                                    Nominal
                                                </Label>
                                                <Input
                                                    id={`amount-${order.id}`}
                                                    name="amount"
                                                    type="number"
                                                    min={0.01}
                                                    step="0.01"
                                                    defaultValue={order.amount_due}
                                                />
                                                <InputError message={errors.amount} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`reference-${order.id}`}>
                                                    Reference (opsional)
                                                </Label>
                                                <Input
                                                    id={`reference-${order.id}`}
                                                    name="reference"
                                                    placeholder="TRX-..."
                                                />
                                                <InputError message={errors.reference} />
                                            </div>

                                            <div className="grid gap-2 md:col-span-2">
                                                <Label htmlFor={`provider-${order.id}`}>
                                                    Provider (opsional)
                                                </Label>
                                                <Input
                                                    id={`provider-${order.id}`}
                                                    name="provider"
                                                    placeholder="Midtrans / Xendit / Manual"
                                                />
                                                <InputError message={errors.provider} />
                                            </div>

                                            <div className="md:col-span-2 flex justify-end">
                                                <Button
                                                    type="submit"
                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                    disabled={processing}
                                                >
                                                    <CreditCard className="size-4" />
                                                    {processing
                                                        ? 'Mencatat...'
                                                        : 'Catat Pembayaran'}
                                                </Button>
                                            </div>
                                        </>
                                    )}
                                </Form>
                            ) : null}
                        </article>
                    ))}
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-3 flex items-center gap-2 text-[#8f1e31]">
                        <ReceiptText className="size-4" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Payment History
                        </h2>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#efd3d8] text-xs uppercase tracking-[0.08em] text-neutral-500">
                                    <th className="px-2 py-2">Order</th>
                                    <th className="px-2 py-2">Branch</th>
                                    <th className="px-2 py-2">Method</th>
                                    <th className="px-2 py-2">Status</th>
                                    <th className="px-2 py-2">Amount</th>
                                    <th className="px-2 py-2">Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paymentHistory.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-2 py-6 text-sm text-neutral-600"
                                        >
                                            Belum ada histori pembayaran untuk filter ini.
                                        </td>
                                    </tr>
                                ) : null}

                                {paymentHistory.map((payment) => (
                                    <tr
                                        key={payment.id}
                                        className="border-b border-[#f2dee2] last:border-b-0"
                                    >
                                        <td className="px-2 py-2 font-medium text-[#1d1d1d]">
                                            {payment.order_number ?? `#${payment.order_id}`}
                                        </td>
                                        <td className="px-2 py-2 text-neutral-600">
                                            {payment.branch_name ?? '-'}
                                        </td>
                                        <td className="px-2 py-2 text-neutral-600">
                                            {payment.method}
                                        </td>
                                        <td className="px-2 py-2">
                                            <Badge
                                                className={
                                                    paymentStatusClasses[payment.status] ??
                                                    'bg-neutral-500 text-white'
                                                }
                                            >
                                                {payment.status}
                                            </Badge>
                                        </td>
                                        <td className="px-2 py-2 text-neutral-700">
                                            {currencyFormatter.format(payment.amount)}
                                        </td>
                                        <td className="px-2 py-2 text-neutral-600">
                                            {payment.paid_at
                                                ? new Date(payment.paid_at).toLocaleString('id-ID')
                                                : payment.created_at
                                                  ? new Date(payment.created_at).toLocaleString(
                                                        'id-ID',
                                                    )
                                                  : '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </>
    );
}

PaymentsIndex.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Payment Operations',
            href: props.currentTeam ? paymentsIndex(props.currentTeam.slug) : '/',
        },
    ],
});
