import { Head, usePage } from '@inertiajs/react';
import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type Promo = {
    id: number;
    code: string;
    name: string;
    type: 'nominal' | 'percent';
    discount_value: number;
    usage_limit: number | null;
    usage_count: number;
    valid_from: string;
    valid_until: string;
    is_active: boolean;
};

type Props = {
    promos: Promo[];
};

export default function PromosIndex({ promos }: Props) {
    const { currentTeam } = usePage().props;
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);

    const form = useForm({
        code: '',
        name: '',
        description: '',
        type: 'percent' as const,
        discount_value: '',
        max_discount_amount: '',
        min_order_amount: '',
        usage_limit: '',
        per_customer_limit: '',
        valid_from: '',
        valid_until: '',
        is_active: true,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (editingId && currentTeam) {
            form.patch(
                `/qrasa/${currentTeam.slug}/promos/${editingId}`,
                { onSuccess: () => resetForm() },
            );
        } else if (currentTeam) {
            form.post(
                `/qrasa/${currentTeam.slug}/promos`,
                { onSuccess: () => resetForm() },
            );
        }
    };

    const resetForm = () => {
        form.reset();
        setShowForm(false);
        setEditingId(null);
    };

    return (
        <>
            <Head title="Promo Management" />

            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto rounded-xl p-4 md:p-6">
                {/* Header */}
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_70%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-[#8f1e31]">
                                Marketing
                            </p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Promo & Voucher
                            </h1>
                        </div>
                        <Button
                            onClick={() => setShowForm(!showForm)}
                            className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                        >
                            {showForm ? 'Batal' : 'Buat Promo'}
                        </Button>
                    </div>
                </section>

                {/* Form */}
                {showForm && (
                    <form onSubmit={handleSubmit} className="rounded-2xl border border-[#ebd5d9] bg-white p-5 md:p-6">
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="code">Kode Promo</Label>
                                <Input
                                    id="code"
                                    value={form.data.code}
                                    onChange={(e) => form.setData('code', e.currentTarget.value)}
                                    placeholder="PROMO10"
                                    disabled={editingId !== null}
                                />
                                {form.errors.code && (
                                    <p className="text-sm text-red-600">{form.errors.code}</p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="name">Nama Promo</Label>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.currentTarget.value)}
                                    placeholder="10% Off Nasi Goreng"
                                />
                                {form.errors.name && (
                                    <p className="text-sm text-red-600">{form.errors.name}</p>
                                )}
                            </div>

                            <div className="grid gap-2 md:col-span-2">
                                <Label htmlFor="description">Deskripsi</Label>
                                <textarea
                                    id="description"
                                    value={form.data.description}
                                    onChange={(e) => form.setData('description', e.currentTarget.value)}
                                    placeholder="Deskripsi promo..."
                                    className="rounded-lg border border-[#ebd5d9] px-3 py-2 text-sm"
                                    rows={2}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="type">Tipe Diskon</Label>
                                <Select value={form.data.type} onValueChange={(v) => form.setData('type', v as any)}>
                                    <SelectTrigger className="border-[#ebd5d9]">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="nominal">Nominal (IDR)</SelectItem>
                                        <SelectItem value="percent">Persentase (%)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="discount_value">Nilai Diskon</Label>
                                <Input
                                    id="discount_value"
                                    type="number"
                                    step="0.01"
                                    value={form.data.discount_value}
                                    onChange={(e) => form.setData('discount_value', e.currentTarget.value)}
                                    placeholder="10"
                                />
                                {form.errors.discount_value && (
                                    <p className="text-sm text-red-600">{form.errors.discount_value}</p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="max_discount_amount">Diskon Maks (IDR)</Label>
                                <Input
                                    id="max_discount_amount"
                                    type="number"
                                    step="0.01"
                                    value={form.data.max_discount_amount}
                                    onChange={(e) => form.setData('max_discount_amount', e.currentTarget.value)}
                                    placeholder="50000"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="min_order_amount">Min Order (IDR)</Label>
                                <Input
                                    id="min_order_amount"
                                    type="number"
                                    step="0.01"
                                    value={form.data.min_order_amount}
                                    onChange={(e) => form.setData('min_order_amount', e.currentTarget.value)}
                                    placeholder="0"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="usage_limit">Batas Penggunaan</Label>
                                <Input
                                    id="usage_limit"
                                    type="number"
                                    value={form.data.usage_limit}
                                    onChange={(e) => form.setData('usage_limit', e.currentTarget.value)}
                                    placeholder="Kosongkan untuk unlimited"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="valid_from">Berlaku Dari</Label>
                                <Input
                                    id="valid_from"
                                    type="date"
                                    value={form.data.valid_from}
                                    onChange={(e) => form.setData('valid_from', e.currentTarget.value)}
                                />
                                {form.errors.valid_from && (
                                    <p className="text-sm text-red-600">{form.errors.valid_from}</p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="valid_until">Berlaku Hingga</Label>
                                <Input
                                    id="valid_until"
                                    type="date"
                                    value={form.data.valid_until}
                                    onChange={(e) => form.setData('valid_until', e.currentTarget.value)}
                                />
                                {form.errors.valid_until && (
                                    <p className="text-sm text-red-600">{form.errors.valid_until}</p>
                                )}
                            </div>
                        </div>

                        <div className="mt-6 flex gap-3">
                            <Button type="button" variant="outline" onClick={resetForm}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-[#b11226] text-white hover:bg-[#920f1f]" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : editingId ? 'Perbarui' : 'Buat'}
                            </Button>
                        </div>
                    </form>
                )}

                {/* List */}
                <section className="space-y-3">
                    {promos.length === 0 ? (
                        <div className="rounded-2xl border-2 border-dashed border-neutral-300 py-8 text-center text-neutral-500">
                            Belum ada promo
                        </div>
                    ) : (
                        promos.map((promo) => (
                            <div key={promo.id} className="rounded-2xl border border-[#ebd5d9] bg-white p-4 md:p-5">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-baseline gap-3">
                                            <p className="font-semibold text-[#1d1d1d]">{promo.code}</p>
                                            <p className="text-sm text-neutral-600">{promo.name}</p>
                                        </div>
                                        <p className="mt-2 text-sm text-neutral-600">
                                            Diskon: {promo.type === 'nominal' ? `Rp ${promo.discount_value.toLocaleString('id-ID')}` : `${promo.discount_value}%`} | Penggunaan: {promo.usage_count}
                                            {promo.usage_limit ? ` / ${promo.usage_limit}` : ' / Unlimited'}
                                        </p>
                                        <p className="text-xs text-neutral-500">
                                            {new Date(promo.valid_from).toLocaleDateString('id-ID')} - {new Date(promo.valid_until).toLocaleDateString('id-ID')} | Status: {promo.is_active ? 'Aktif' : 'Tidak Aktif'}
                                        </p>
                                    </div>

                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setEditingId(promo.id)}>
                                            Edit
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => {
                                                if (confirm('Yakin hapus promo ini?') && currentTeam) {
                                                    form.delete(
                                                        `/qrasa/${currentTeam.slug}/promos/${promo.id}`,
                                                    );
                                                }
                                            }}
                                        >
                                            Hapus
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </section>
            </div>
        </>
    );
}
