import { Form, Head } from '@inertiajs/react';
import { ArrowLeftRight } from 'lucide-react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { index as stockTransactionsIndex } from '@/routes/supply-chain/stock-transactions';

type BranchOption = {
    id: number;
    name: string;
};

type IngredientOption = {
    id: number;
    name: string;
    unit: string;
};

type Transaction = {
    id: number;
    ingredient_name: string | null;
    ingredient_unit: string | null;
    type: string;
    type_label: string;
    quantity_before: number;
    quantity_change: number;
    quantity_after: number;
    unit_cost: number | null;
    notes: string | null;
    created_at: string | null;
    created_by: string | null;
    reference_type: string | null;
    reference_label: string | null;
};

type Metrics = {
    total: number;
    manual_adjustments: number;
    order_deductions: number;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number;
    selectedIngredientId: number | null;
    ingredients: IngredientOption[];
    transactions: Transaction[];
    metrics: Metrics;
};

const numberFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
});

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

export default function StockTransactionsIndex({
    branches,
    selectedBranchId,
    selectedIngredientId,
    ingredients,
    transactions,
    metrics,
}: Props) {
    return (
        <>
            <Head title="Mutasi Stok" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Mutasi Stok"
                        description="Seluruh penambahan dan pengurangan stok bahan baku dicatat di sini agar tim mudah audit, telusuri, dan cek sumber perubahan."
                    />

                    <Form action={stockTransactionsIndex.url()} method="get" className="mt-5 grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
                        <div className="grid gap-2">
                            <label htmlFor="branch_id" className="text-sm font-medium text-[#1d1d1d]">
                                Cabang
                            </label>
                            <select
                                id="branch_id"
                                name="branch_id"
                                defaultValue={selectedBranchId}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                {branches.map((branch) => (
                                    <option key={branch.id} value={branch.id}>
                                        {branch.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <label htmlFor="ingredient_id" className="text-sm font-medium text-[#1d1d1d]">
                                Bahan baku
                            </label>
                            <select
                                id="ingredient_id"
                                name="ingredient_id"
                                defaultValue={selectedIngredientId ?? ''}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                <option value="">Semua bahan baku</option>
                                {ingredients.map((ingredient) => (
                                    <option key={ingredient.id} value={ingredient.id}>
                                        {ingredient.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-end">
                            <Button type="submit" className="w-full bg-[#b11226] text-white hover:bg-[#920f1f] lg:w-auto">
                                Terapkan Filter
                            </Button>
                        </div>
                    </Form>
                </section>

                <section className="grid gap-4 md:grid-cols-3">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <p className="text-sm text-neutral-500">Baris mutasi tampil</p>
                        <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">{metrics.total}</p>
                    </article>
                    <article className="rounded-2xl border border-[#d7e4ff] bg-white p-5">
                        <p className="text-sm text-neutral-500">Penyesuaian manual</p>
                        <p className="mt-2 text-2xl font-semibold text-[#2754c5]">{metrics.manual_adjustments}</p>
                    </article>
                    <article className="rounded-2xl border border-[#efe4d5] bg-white p-5">
                        <p className="text-sm text-neutral-500">Pengurangan order</p>
                        <p className="mt-2 text-2xl font-semibold text-[#c97a13]">{metrics.order_deductions}</p>
                    </article>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="flex items-center gap-2">
                        <ArrowLeftRight className="size-4 text-[#b11226]" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">Riwayat ledger stok</h2>
                    </div>
                    <p className="mt-1 text-sm text-neutral-500">
                        Nilai positif berarti stok bertambah, nilai negatif berarti stok keluar.
                    </p>

                    <div className="mt-5 overflow-x-auto">
                        <table className="min-w-full divide-y divide-[#f2dfe2] text-sm">
                            <thead>
                                <tr className="text-left text-neutral-500">
                                    <th className="px-3 py-3 font-medium">Bahan</th>
                                    <th className="px-3 py-3 font-medium">Tipe</th>
                                    <th className="px-3 py-3 font-medium">Sebelum</th>
                                    <th className="px-3 py-3 font-medium">Perubahan</th>
                                    <th className="px-3 py-3 font-medium">Sesudah</th>
                                    <th className="px-3 py-3 font-medium">Referensi</th>
                                    <th className="px-3 py-3 font-medium">Catatan</th>
                                    <th className="px-3 py-3 font-medium">Waktu</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f7ebed]">
                                {transactions.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-3 py-8 text-center text-neutral-500">
                                            Belum ada mutasi stok untuk filter ini.
                                        </td>
                                    </tr>
                                ) : transactions.map((transaction) => (
                                    <tr key={transaction.id} className="align-top">
                                        <td className="px-3 py-3">
                                            <div className="font-medium text-[#1d1d1d]">{transaction.ingredient_name ?? '-'}</div>
                                            <div className="text-xs text-neutral-500">{transaction.ingredient_unit ?? '-'}</div>
                                        </td>
                                        <td className="px-3 py-3">
                                            <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                                {transaction.type_label}
                                            </Badge>
                                        </td>
                                        <td className="px-3 py-3 text-neutral-700">
                                            {numberFormatter.format(transaction.quantity_before)}
                                        </td>
                                        <td className={`px-3 py-3 font-medium ${
                                            transaction.quantity_change >= 0 ? 'text-[#0d8f4a]' : 'text-[#b11226]'
                                        }`}>
                                            {transaction.quantity_change >= 0 ? '+' : ''}
                                            {numberFormatter.format(transaction.quantity_change)}
                                        </td>
                                        <td className="px-3 py-3 text-neutral-700">
                                            {numberFormatter.format(transaction.quantity_after)}
                                        </td>
                                        <td className="px-3 py-3 text-neutral-700">
                                            {transaction.reference_label ?? transaction.reference_type ?? '-'}
                                            {transaction.unit_cost !== null ? (
                                                <div className="text-xs text-neutral-500">
                                                    {currencyFormatter.format(transaction.unit_cost)}
                                                </div>
                                            ) : null}
                                        </td>
                                        <td className="px-3 py-3 text-neutral-700">
                                            {transaction.notes ?? '-'}
                                            {transaction.created_by ? (
                                                <div className="text-xs text-neutral-500">
                                                    Oleh {transaction.created_by}
                                                </div>
                                            ) : null}
                                        </td>
                                        <td className="px-3 py-3 text-neutral-700">
                                            {transaction.created_at
                                                ? dateFormatter.format(new Date(transaction.created_at))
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
