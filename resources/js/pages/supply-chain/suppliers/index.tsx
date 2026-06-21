import { Head, router, useForm } from '@inertiajs/react';
import { FileSpreadsheet, Pencil, Plus, Trash2, Truck, Upload } from 'lucide-react';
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
    importMethod as importSuppliers,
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

type ImportForm = {
    branch_id: number;
    file: File | null;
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
    const importForm = useForm<ImportForm>({
        branch_id: selectedBranchId,
        file: null,
    });
    const importFormRef = useRef(importForm);
    const importFileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        formRef.current = form;
    }, [form]);

    useEffect(() => {
        importFormRef.current = importForm;
    }, [importForm]);

    useEffect(() => {
        importFormRef.current.clearErrors();
        importFormRef.current.setData({
            branch_id: selectedBranchId,
            file: null,
        });

        if (importFileInputRef.current !== null) {
            importFileInputRef.current.value = '';
        }
    }, [selectedBranchId]);

    const submitImport = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        importForm.post(importSuppliers.url(), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                importForm.clearErrors();
                importForm.setData('file', null);

                if (importFileInputRef.current !== null) {
                    importFileInputRef.current.value = '';
                }
            },
        });
    };

    const handleDownloadTemplate = () => {
        const headers = [
            'name',
            'contact_person',
            'phone',
            'email',
            'address',
            'payment_terms',
            'is_active',
            'notes'
        ];
        const sample = [
            'PT Sumber Segar Nusantara',
            'Dina Putri',
            '081234567890',
            'sales@segar.test',
            'Bekasi',
            'net_14',
            'true',
            'Deliveries in the morning'
        ];
        const csvContent = [headers.join(','), sample.join(',')].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'suppliers_template.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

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
            <Head title="Suppliers" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <Heading
                                variant="small"
                                title="Suppliers"
                                description="Keep branch supplier contacts organized so ingredient purchasing is easier when stock starts running low."
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                    {branches.find((branch) => branch.id === selectedBranchId)?.name ?? 'Active branch'}
                                </Badge>
                                <Badge className="border border-[#d7e4ff] bg-[#eef5ff] text-[#2754c5]">
                                    {metrics.total} suppliers listed
                                </Badge>
                            </div>
                        </div>

                    </div>
                </section>

                <section className="grid gap-4 md:grid-cols-3">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <p className="text-sm text-neutral-500">Total suppliers</p>
                        <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">{metrics.total}</p>
                    </article>
                    <article className="rounded-2xl border border-[#d9efe0] bg-white p-5">
                        <p className="text-sm text-neutral-500">Active</p>
                        <p className="mt-2 text-2xl font-semibold text-[#0d8f4a]">{metrics.active}</p>
                    </article>
                    <article className="rounded-2xl border border-[#efe4d5] bg-white p-5">
                        <p className="text-sm text-neutral-500">Inactive</p>
                        <p className="mt-2 text-2xl font-semibold text-[#c97a13]">{metrics.inactive}</p>
                    </article>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.3fr_0.9fr]">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <Truck className="size-4 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Branch Suppliers</h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Keep the most used suppliers active and deactivate vendors that are no longer relevant.
                        </p>

                        <div className="mt-5 space-y-3">
                            {suppliers.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-[#efd3d8] bg-[#fffafb] p-6 text-sm text-neutral-500">
                                    No suppliers for this branch. Add one from the panel on the right.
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
                                                    {supplier.is_active ? 'Active' : 'Inactive'}
                                                </Badge>
                                                {supplier.payment_terms ? (
                                                    <Badge className="border border-[#d7e4ff] bg-[#eef5ff] text-[#2754c5]">
                                                        {paymentTermOptions.find((option) => option.value === supplier.payment_terms)?.label ?? supplier.payment_terms}
                                                    </Badge>
                                                ) : null}
                                            </div>
                                            <div className="grid gap-1 text-sm text-neutral-600">
                                                <p>Contact: {supplier.contact_person ?? '-'}</p>
                                                <p>Phone: {supplier.phone ?? '-'}</p>
                                                <p>Email: {supplier.email ?? '-'}</p>
                                                <p>Address: {supplier.address ?? '-'}</p>
                                                <p>Notes: {supplier.notes ?? '-'}</p>
                                                <p>
                                                    Created:{' '}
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
                                                    if (!window.confirm(`Delete supplier ${supplier.name}?`)) {
                                                        return;
                                                    }

                                                    router.delete(destroySupplier.url(supplier.id), {
                                                        preserveScroll: true,
                                                    });
                                                }}
                                            >
                                                <Trash2 className="size-4" />
                                                Delete
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </article>

                    <div className="space-y-6">
                        <article className="rounded-2xl border border-[#d7e4ff] bg-white p-5 md:p-6">
                            <div className="flex items-start gap-3">
                                <FileSpreadsheet className="mt-1 size-5 text-[#2754c5]" />
                                <div>
                                    <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                        Import Excel / CSV
                                    </h2>
                                    <p className="mt-1 text-sm text-neutral-500">
                                        Upload to the active branch. Match
                                        existing suppliers by name.
                                    </p>
                                </div>
                            </div>

                            <form
                                onSubmit={submitImport}
                                className="mt-5 space-y-4"
                            >
                                <input
                                    type="hidden"
                                    name="branch_id"
                                    value={importForm.data.branch_id}
                                />

                                <div className="grid gap-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="supplier_import_file">
                                            Spreadsheet file
                                        </Label>
                                        <button
                                            type="button"
                                            onClick={handleDownloadTemplate}
                                            className="flex items-center gap-1 text-xs font-medium text-[#2754c5] hover:text-[#1f46a8] hover:underline"
                                        >
                                            <FileSpreadsheet className="size-3" />
                                            Download Template (CSV)
                                        </button>
                                    </div>
                                    <Input
                                        ref={importFileInputRef}
                                        id="supplier_import_file"
                                        type="file"
                                        accept=".xlsx,.xls,.csv,.txt"
                                        disabled={importForm.processing}
                                        onChange={(event) =>
                                            importForm.setData(
                                                'file',
                                                event.target.files?.[0] ?? null,
                                            )
                                        }
                                    />
                                    <p className="text-xs leading-5 text-neutral-500">
                                        Required columns: name.
                                        Optional: contact_person, phone, email,
                                        address, payment_terms (cod / net_7 / net_14 / net_30), is_active, notes.
                                    </p>
                                    <InputError
                                        message={importForm.errors.file}
                                    />
                                    <InputError
                                        message={importForm.errors.branch_id}
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    disabled={
                                        importForm.processing ||
                                        importForm.data.file === null
                                    }
                                    className="w-full bg-[#2754c5] text-white hover:bg-[#1f46a8]"
                                >
                                    <Upload className="size-4" />
                                    Import File
                                </Button>
                            </form>
                        </article>

                        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    {editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
                                </h2>
                                <p className="mt-1 text-sm text-neutral-500">
                                    Save the contact details your team uses most often so reordering is faster.
                                </p>
                            </div>

                            {editingSupplier ? (
                                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                                    Cancel
                                </Button>
                            ) : null}
                        </div>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="supplier_name">Supplier name</Label>
                                <Input
                                    id="supplier_name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    placeholder="Example: PT Sumber Ayam Nusantara"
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
                                        placeholder="Contact name"
                                    />
                                    <InputError message={form.errors.contact_person} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="supplier_phone">Phone</Label>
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
                                    <Label htmlFor="supplier_payment_terms">Payment terms</Label>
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
                                <Label htmlFor="supplier_address">Address</Label>
                                <textarea
                                    id="supplier_address"
                                    value={form.data.address}
                                    onChange={(event) => form.setData('address', event.target.value)}
                                    rows={3}
                                    className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    placeholder="Supplier address"
                                />
                                <InputError message={form.errors.address} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="supplier_notes">Notes</Label>
                                <textarea
                                    id="supplier_notes"
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    rows={3}
                                    className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    placeholder="Example: fastest delivery is in the morning"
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
                                <span className="text-sm font-medium text-[#1d1d1d]">Supplier is still active</span>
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
                                        Save Changes
                                    </>
                                ) : (
                                    <>
                                        <Plus className="size-4" />
                                        Add Supplier
                                    </>
                                )}
                            </Button>
                        </form>
                    </article>
                    </div>
                </section>
            </div>
        </>
    );
}
