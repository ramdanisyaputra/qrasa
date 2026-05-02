import { Head, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    destroy as destroySupplier,
    index as suppliersIndex,
    store as storeSupplier,
    update as updateSupplier,
} from '@/routes/supply-chain/suppliers';

type BranchOption = {
    id: number;
    name: string;
};

type Supplier = {
    id: number;
    branch_id: number;
    name: string;
    contact_person: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    payment_terms: string | null;
    is_active: boolean;
    notes: string | null;
    created_at: string | null;
};

type Metrics = {
    total: number;
    active: number;
    inactive: number;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number;
    suppliers: Supplier[];
    metrics: Metrics;
};

type SupplierForm = {
    branch_id: number;
    name: string;
    contact_person: string;
    phone: string;
    email: string;
    address: string;
    payment_terms: string;
    is_active: boolean;
    notes: string;
};

const paymentTermOptions = [
    { value: 'cod', label: 'COD' },
    { value: 'net_7', label: 'Tempo 7 Hari' },
    { value: 'net_14', label: 'Tempo 14 Hari' },
    { value: 'net_30', label: 'Tempo 30 Hari' },
];

const createBlankForm = (branchId: number): SupplierForm => ({
    branch_id: branchId,
    name: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    payment_terms: 'cod',
    is_active: true,
    notes: '',
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

export default function SuppliersIndex({
    branches,
    selectedBranchId,
    suppliers,
    metrics,
}: Props) {
    const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
    const form = useForm<SupplierForm>(createBlankForm(selectedBranchId));
    const formRef = useRef(form);

    useEffect(() => {
        formRef.current = form;
    }, [form]);

    useEffect(() => {
        if (editingSupplier !== null) {
            return;
        }

        formRef.current.setData(createBlankForm(selectedBranchId));
    }, [editingSupplier, selectedBranchId]);

    const resetForm = () => {
        setEditingSupplier(null);
        form.clearErrors();
        form.setData(createBlankForm(selectedBranchId));
    };

    const startEditing = (supplier: Supplier) => {
        setEditingSupplier(supplier);
        form.clearErrors();
        form.setData({
            branch_id: supplier.branch_id,
            name: supplier.name,
            contact_person: supplier.contact_person ?? '',
            phone: supplier.phone ?? '',
            email: supplier.email ?? '',
            address: supplier.address ?? '',
            payment_terms: supplier.payment_terms ?? 'cod',
            is_active: supplier.is_active,
            notes: supplier.notes ?? '',
        });
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => resetForm(),
        };

        if (editingSupplier !== null) {
            form.patch(updateSupplier.url(editingSupplier.id), options);

            return;
        }

        form.post(storeSupplier.url(), options);
    };

    return (
        <>
            <Head title="Supplier" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <Heading
                                variant="small"
                                title="Supplier"
                                description="Simpan daftar pemasok per cabang supaya pengadaan bahan baku lebih rapi dan mudah dihubungi saat stok mulai menipis."
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                    {branches.find((branch) => branch.id === selectedBranchId)?.name ?? 'Cabang aktif'}
                                </Badge>
                                <Badge className="border border-[#d7e4ff] bg-[#eef5ff] text-[#2754c5]">
                                    {metrics.total} supplier terdaftar
                                </Badge>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="supplier_branch">Cabang</Label>
                            <select
                                id="supplier_branch"
                                value={selectedBranchId}
                                onChange={(event) => {
                                    router.visit(suppliersIndex.url({
                                        query: {
                                            branch_id: Number(event.target.value),
                                        },
                                    }), {
                                        preserveScroll: true,
                                        preserveState: false,
                                    });
                                }}
                                className="h-10 min-w-52 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                {branches.map((branch) => (
                                    <option key={branch.id} value={branch.id}>
                                        {branch.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </section>

                <section className="grid gap-4 md:grid-cols-3">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <p className="text-sm text-neutral-500">Total supplier</p>
                        <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">{metrics.total}</p>
                    </article>
                    <article className="rounded-2xl border border-[#d9efe0] bg-white p-5">
                        <p className="text-sm text-neutral-500">Masih aktif</p>
                        <p className="mt-2 text-2xl font-semibold text-[#0d8f4a]">{metrics.active}</p>
                    </article>
                    <article className="rounded-2xl border border-[#efe4d5] bg-white p-5">
                        <p className="text-sm text-neutral-500">Nonaktif</p>
                        <p className="mt-2 text-2xl font-semibold text-[#c97a13]">{metrics.inactive}</p>
                    </article>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.3fr_0.9fr]">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <Truck className="size-4 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Daftar supplier cabang</h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Fokuskan ke supplier yang paling sering dipakai dulu, lalu nonaktifkan yang sudah tidak relevan.
                        </p>

                        <div className="mt-5 space-y-3">
                            {suppliers.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-[#efd3d8] bg-[#fffafb] p-6 text-sm text-neutral-500">
                                    Belum ada supplier untuk cabang ini. Tambahkan supplier pertama dari panel kanan.
                                </div>
                            ) : suppliers.map((supplier) => (
                                <div
                                    key={supplier.id}
                                    className="rounded-2xl border border-[#f2dfe2] bg-[#fffdfd] p-4 shadow-sm"
                                >
                                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                                        <div className="space-y-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="font-semibold text-[#1d1d1d]">{supplier.name}</h3>
                                                <Badge
                                                    className={supplier.is_active
                                                        ? 'border border-[#d9efe0] bg-[#edf9f1] text-[#0d8f4a]'
                                                        : 'border border-[#efe4d5] bg-[#fff6eb] text-[#c97a13]'}
                                                >
                                                    {supplier.is_active ? 'Aktif' : 'Nonaktif'}
                                                </Badge>
                                                {supplier.payment_terms ? (
                                                    <Badge className="border border-[#d7e4ff] bg-[#eef5ff] text-[#2754c5]">
                                                        {paymentTermOptions.find((option) => option.value === supplier.payment_terms)?.label ?? supplier.payment_terms}
                                                    </Badge>
                                                ) : null}
                                            </div>
                                            <div className="grid gap-1 text-sm text-neutral-600">
                                                <p>Kontak: {supplier.contact_person ?? '-'}</p>
                                                <p>Telepon: {supplier.phone ?? '-'}</p>
                                                <p>Email: {supplier.email ?? '-'}</p>
                                                <p>Alamat: {supplier.address ?? '-'}</p>
                                                <p>Catatan: {supplier.notes ?? '-'}</p>
                                                <p>
                                                    Dibuat:{' '}
                                                    {supplier.created_at
                                                        ? dateFormatter.format(new Date(supplier.created_at))
                                                        : '-'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => startEditing(supplier)}
                                            >
                                                <Pencil className="size-4" />
                                                Edit
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="border-[#f5c8ce] text-[#b11226] hover:bg-[#fff1f3]"
                                                onClick={() => {
                                                    if (!window.confirm(`Hapus supplier ${supplier.name}?`)) {
                                                        return;
                                                    }

                                                    router.delete(destroySupplier.url(supplier.id), {
                                                        preserveScroll: true,
                                                    });
                                                }}
                                            >
                                                <Trash2 className="size-4" />
                                                Hapus
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </article>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    {editingSupplier ? 'Edit supplier' : 'Tambah supplier'}
                                </h2>
                                <p className="mt-1 text-sm text-neutral-500">
                                    Simpan detail kontak yang paling sering dihubungi agar tim lebih cepat reorder.
                                </p>
                            </div>

                            {editingSupplier ? (
                                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                                    Batal
                                </Button>
                            ) : null}
                        </div>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="supplier_name">Nama supplier</Label>
                                <Input
                                    id="supplier_name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    placeholder="Contoh: PT Sumber Ayam Nusantara"
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="supplier_contact_person">PIC</Label>
                                    <Input
                                        id="supplier_contact_person"
                                        value={form.data.contact_person}
                                        onChange={(event) => form.setData('contact_person', event.target.value)}
                                        placeholder="Nama kontak"
                                    />
                                    <InputError message={form.errors.contact_person} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="supplier_phone">Telepon</Label>
                                    <Input
                                        id="supplier_phone"
                                        value={form.data.phone}
                                        onChange={(event) => form.setData('phone', event.target.value)}
                                        placeholder="08xxxxxxxxxx"
                                    />
                                    <InputError message={form.errors.phone} />
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="supplier_email">Email</Label>
                                    <Input
                                        id="supplier_email"
                                        type="email"
                                        value={form.data.email}
                                        onChange={(event) => form.setData('email', event.target.value)}
                                        placeholder="supplier@email.com"
                                    />
                                    <InputError message={form.errors.email} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="supplier_payment_terms">Pembayaran</Label>
                                    <select
                                        id="supplier_payment_terms"
                                        value={form.data.payment_terms}
                                        onChange={(event) => form.setData('payment_terms', event.target.value)}
                                        className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        {paymentTermOptions.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                    <InputError message={form.errors.payment_terms} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="supplier_address">Alamat</Label>
                                <textarea
                                    id="supplier_address"
                                    value={form.data.address}
                                    onChange={(event) => form.setData('address', event.target.value)}
                                    rows={3}
                                    className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    placeholder="Alamat supplier"
                                />
                                <InputError message={form.errors.address} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="supplier_notes">Catatan</Label>
                                <textarea
                                    id="supplier_notes"
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    rows={3}
                                    className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    placeholder="Contoh: kirim paling cepat pagi hari"
                                />
                                <InputError message={form.errors.notes} />
                            </div>

                            <label className="flex items-center gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_active}
                                    onChange={(event) => form.setData('is_active', event.target.checked)}
                                    className="size-4 accent-[#b11226]"
                                />
                                <span className="text-sm font-medium text-[#1d1d1d]">Supplier masih aktif dipakai</span>
                            </label>
                            <InputError message={form.errors.is_active} />

                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                            >
                                {editingSupplier ? (
                                    <>
                                        <Pencil className="size-4" />
                                        Simpan Perubahan
                                    </>
                                ) : (
                                    <>
                                        <Plus className="size-4" />
                                        Tambah Supplier
                                    </>
                                )}
                            </Button>
                        </form>
                    </article>
                </section>
            </div>
        </>
    );
}
