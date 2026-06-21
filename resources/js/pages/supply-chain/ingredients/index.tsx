import { Head, router, useForm } from '@inertiajs/react';
import {
    FileSpreadsheet,
    Package,
    Pencil,
    Plus,
    Trash2,
    TriangleAlert,
    Upload,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrencyFormatter } from '@/lib/currency';
import {
    adjustStock as adjustIngredientStock,
    destroy as destroyIngredient,
    importMethod as importIngredients,
    store as storeIngredient,
    update as updateIngredient,
} from '@/routes/supply-chain/ingredients';

type BranchOption = {
    id: number;
    name: string;
};

type SupplierOption = {
    id: number;
    name: string;
};

type Ingredient = {
    id: number;
    branch_id: number;
    supplier_id: number | null;
    supplier_name: string | null;
    name: string;
    sku: string | null;
    unit: string;
    unit_cost: number;
    stock_quantity: number;
    min_stock_level: number;
    reorder_quantity: number;
    expiry_tracking: boolean;
    is_active: boolean;
    is_low_stock: boolean;
    stock_value: number;
    created_at: string | null;
};

type Metrics = {
    total: number;
    low_stock: number;
    active: number;
    stock_value: number;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number;
    suppliers: SupplierOption[];
    ingredients: Ingredient[];
    metrics: Metrics;
};

type IngredientForm = {
    branch_id: number;
    supplier_id: string;
    name: string;
    sku: string;
    unit: string;
    unit_cost: string;
    min_stock_level: string;
    reorder_quantity: string;
    expiry_tracking: boolean;
    is_active: boolean;
    initial_stock_quantity: string;
};

type AdjustmentForm = {
    quantity_change: string;
    notes: string;
};

type ImportForm = {
    branch_id: number;
    file: File | null;
};

const createBlankIngredientForm = (branchId: number): IngredientForm => ({
    branch_id: branchId,
    supplier_id: '',
    name: '',
    sku: '',
    unit: '',
    unit_cost: '',
    min_stock_level: '',
    reorder_quantity: '',
    expiry_tracking: false,
    is_active: true,
    initial_stock_quantity: '',
});

const numberFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
});

const priceInputFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
});

const normalizeDigitsInput = (value: string): string =>
    value.replace(/[^\d]/g, '');

const formatIntegerInput = (value: string): string => {
    const digitsOnlyValue = normalizeDigitsInput(value);

    if (digitsOnlyValue === '') {
        return '';
    }

    return priceInputFormatter.format(Number(digitsOnlyValue));
};

const normalizeDecimalInput = (
    value: string,
    options?: { allowNegative?: boolean },
): string => {
    const allowNegative = options?.allowNegative ?? false;
    const sanitizedValue = value.replace(/[^\d,.-]/g, '');
    const isNegative = allowNegative && sanitizedValue.startsWith('-');
    const unsignedValue = sanitizedValue.replace(/-/g, '');
    const separatorMatch = unsignedValue.match(/[,.]/);
    const separator = separatorMatch?.[0] ?? null;
    const [wholeRaw = '', ...decimalParts] = unsignedValue.split(/[,.]/);
    const whole = wholeRaw.replace(/^0+(?=\d)/, '');
    const decimal = decimalParts.join('');
    const prefix = isNegative ? '-' : '';

    if (unsignedValue === '' && isNegative) {
        return '-';
    }

    if (separator !== null) {
        return `${prefix}${whole === '' ? '0' : whole}${separator}${decimal}`;
    }

    return `${prefix}${whole}`;
};

const parseNormalizedNumber = (value: string): number | null => {
    if (value === '' || value === '-') {
        return null;
    }

    const parsedValue = Number(value.replace(',', '.'));

    return Number.isFinite(parsedValue) ? parsedValue : null;
};

export default function IngredientsIndex({
    branches,
    selectedBranchId,
    suppliers,
    ingredients,
    metrics,
}: Props) {
    const currencyFormatter = useCurrencyFormatter();
    const [editingIngredient, setEditingIngredient] =
        useState<Ingredient | null>(null);
    const [adjustingIngredient, setAdjustingIngredient] =
        useState<Ingredient | null>(null);

    const form = useForm<IngredientForm>(
        createBlankIngredientForm(selectedBranchId),
    );
    const formRef = useRef(form);
    const adjustmentForm = useForm<AdjustmentForm>({
        quantity_change: '',
        notes: '',
    });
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
        if (editingIngredient !== null) {
            return;
        }

        formRef.current.setData(createBlankIngredientForm(selectedBranchId));
    }, [editingIngredient, selectedBranchId]);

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

    const resetIngredientForm = () => {
        setEditingIngredient(null);
        form.clearErrors();
        form.setData(createBlankIngredientForm(selectedBranchId));
    };

    const startEditing = (ingredient: Ingredient) => {
        setEditingIngredient(ingredient);
        form.clearErrors();
        form.setData({
            branch_id: ingredient.branch_id,
            supplier_id: ingredient.supplier_id
                ? String(ingredient.supplier_id)
                : '',
            name: ingredient.name,
            sku: ingredient.sku ?? '',
            unit: ingredient.unit,
            unit_cost: String(Math.round(ingredient.unit_cost)),
            min_stock_level: String(ingredient.min_stock_level),
            reorder_quantity: String(ingredient.reorder_quantity),
            expiry_tracking: ingredient.expiry_tracking,
            is_active: ingredient.is_active,
            initial_stock_quantity: '',
        });
    };

    const submitIngredient = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.transform((data) => ({
            ...data,
            supplier_id:
                data.supplier_id === '' ? null : Number(data.supplier_id),
            unit_cost: parseNormalizedNumber(data.unit_cost),
            min_stock_level: parseNormalizedNumber(data.min_stock_level),
            reorder_quantity: parseNormalizedNumber(data.reorder_quantity),
            initial_stock_quantity:
                data.initial_stock_quantity === ''
                    ? null
                    : parseNormalizedNumber(data.initial_stock_quantity),
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                form.transform((data) => data);
                resetIngredientForm();
            },
        };

        if (editingIngredient !== null) {
            form.patch(updateIngredient.url(editingIngredient.id), options);

            return;
        }

        form.post(storeIngredient.url(), options);
    };

    const submitImport = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        importForm.post(importIngredients.url(), {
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
            'sku',
            'unit',
            'unit_cost',
            'stock_quantity',
            'min_stock_level',
            'reorder_quantity',
            'supplier',
            'is_active',
            'expiry_tracking'
        ];
        const sample = [
            'Beras Premium',
            'ING-BERAS',
            'kg',
            '12000',
            '25',
            '5',
            '20',
            'Fresh Farm',
            'true',
            'false'
        ];
        const csvContent = [headers.join(','), sample.join(',')].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'ingredients_template.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <>
            <Head title="Ingredients" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <Heading
                                variant="small"
                                title="Ingredients"
                                description="Manage branch ingredients with a clean audit trail. Every stock adjustment is recorded automatically in the ledger."
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                    {branches.find(
                                        (branch) =>
                                            branch.id === selectedBranchId,
                                    )?.name ?? 'Active branch'}
                                </Badge>
                                {metrics.low_stock > 0 ? (
                                    <Badge className="border border-[#efe4d5] bg-[#fff6eb] text-[#c97a13]">
                                        {metrics.low_stock} low stock
                                        ingredients
                                    </Badge>
                                ) : (
                                    <Badge className="border border-[#d9efe0] bg-[#edf9f1] text-[#0d8f4a]">
                                        Stock safe
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="grid gap-4 md:grid-cols-4">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <p className="text-sm text-neutral-500">
                            Total ingredients
                        </p>
                        <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">
                            {metrics.total}
                        </p>
                    </article>
                    <article className="rounded-2xl border border-[#efe4d5] bg-white p-5">
                        <p className="text-sm text-neutral-500">Low stock</p>
                        <p className="mt-2 text-2xl font-semibold text-[#c97a13]">
                            {metrics.low_stock}
                        </p>
                    </article>
                    <article className="rounded-2xl border border-[#d9efe0] bg-white p-5">
                        <p className="text-sm text-neutral-500">Active</p>
                        <p className="mt-2 text-2xl font-semibold text-[#0d8f4a]">
                            {metrics.active}
                        </p>
                    </article>
                    <article className="rounded-2xl border border-[#d7e4ff] bg-white p-5">
                        <p className="text-sm text-neutral-500">Stock value</p>
                        <p className="mt-2 text-2xl font-semibold text-[#2754c5]">
                            {currencyFormatter.format(metrics.stock_value)}
                        </p>
                    </article>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.35fr_0.95fr]">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <Package className="size-4 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Ingredient Stock
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Use stock adjustments for daily corrections so every
                            change is recorded and easy to audit.
                        </p>

                        <div className="mt-5 space-y-3">
                            {ingredients.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-[#efd3d8] bg-[#fffafb] p-6 text-sm text-neutral-500">
                                    No ingredients in this branch. Add an
                                    ingredient from the panel on the right.
                                </div>
                            ) : (
                                ingredients.map((ingredient) => (
                                    <div
                                        key={ingredient.id}
                                        className="rounded-2xl border border-[#f2dfe2] bg-[#fffdfd] p-4 shadow-sm"
                                    >
                                        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                                            <div className="space-y-3">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3 className="font-semibold text-[#1d1d1d]">
                                                        {ingredient.name}
                                                    </h3>
                                                    {ingredient.is_low_stock ? (
                                                        <Badge className="border border-[#efe4d5] bg-[#fff6eb] text-[#c97a13]">
                                                            <TriangleAlert className="mr-1 size-3" />
                                                            Low stock
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="border border-[#d9efe0] bg-[#edf9f1] text-[#0d8f4a]">
                                                            Safe
                                                        </Badge>
                                                    )}
                                                    {!ingredient.is_active ? (
                                                        <Badge className="border border-[#e5e7eb] bg-[#f8fafc] text-[#64748b]">
                                                            Inactive
                                                        </Badge>
                                                    ) : null}
                                                </div>

                                                <div className="grid gap-1 text-sm text-neutral-600">
                                                    <p>
                                                        SKU:{' '}
                                                        {ingredient.sku ?? '-'}
                                                    </p>
                                                    <p>
                                                        Supplier:{' '}
                                                        {ingredient.supplier_name ??
                                                            '-'}
                                                    </p>
                                                    <p>
                                                        Current stock:{' '}
                                                        <span className="font-medium text-[#1d1d1d]">
                                                            {numberFormatter.format(
                                                                ingredient.stock_quantity,
                                                            )}{' '}
                                                            {ingredient.unit}
                                                        </span>
                                                    </p>
                                                    <p>
                                                        Minimum level:{' '}
                                                        {numberFormatter.format(
                                                            ingredient.min_stock_level,
                                                        )}{' '}
                                                        {ingredient.unit}
                                                    </p>
                                                    <p>
                                                        Reorder ideal:{' '}
                                                        {numberFormatter.format(
                                                            ingredient.reorder_quantity,
                                                        )}{' '}
                                                        {ingredient.unit}
                                                    </p>
                                                    <p>
                                                        Unit cost:{' '}
                                                        {currencyFormatter.format(
                                                            ingredient.unit_cost,
                                                        )}
                                                    </p>
                                                    <p>
                                                        Stock value:{' '}
                                                        {currencyFormatter.format(
                                                            ingredient.stock_value,
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        startEditing(ingredient)
                                                    }
                                                >
                                                    <Pencil className="size-4" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setAdjustingIngredient(
                                                            ingredient,
                                                        );
                                                        adjustmentForm.reset();
                                                    }}
                                                >
                                                    Adjust Stock
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="border-[#f5c8ce] text-[#b11226] hover:bg-[#fff1f3]"
                                                    onClick={() => {
                                                        if (
                                                            !window.confirm(
                                                                `Delete ingredients ${ingredient.name}?`,
                                                            )
                                                        ) {
                                                            return;
                                                        }

                                                        router.delete(
                                                            destroyIngredient.url(
                                                                ingredient.id,
                                                            ),
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }}
                                                >
                                                    <Trash2 className="size-4" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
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
                                        existing ingredients by SKU first, then
                                        name.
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
                                        <Label htmlFor="ingredient_import_file">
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
                                        id="ingredient_import_file"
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
                                        Required columns: name and unit.
                                        Optional: SKU, supplier, unit_cost,
                                        stock_quantity, min_stock_level,
                                        reorder_quantity.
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
                                        {editingIngredient
                                            ? 'Edit Ingredient'
                                            : 'Add Ingredient'}
                                    </h2>
                                    <p className="mt-1 text-sm text-neutral-500">
                                        Set the starting stock when adding a new
                                        ingredient. Use stock adjustments
                                        afterward to keep the history complete.
                                    </p>
                                </div>

                                {editingIngredient ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={resetIngredientForm}
                                    >
                                        Cancel
                                    </Button>
                                ) : null}
                            </div>

                            <form
                                onSubmit={submitIngredient}
                                className="mt-5 space-y-4"
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="ingredient_name">
                                        Ingredient name
                                    </Label>
                                    <Input
                                        id="ingredient_name"
                                        value={form.data.name}
                                        onChange={(event) =>
                                            form.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Example: Ayam fillet"
                                    />
                                    <InputError message={form.errors.name} />
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_supplier">
                                            Primary supplier
                                        </Label>
                                        <select
                                            id="ingredient_supplier"
                                            value={form.data.supplier_id}
                                            onChange={(event) =>
                                                form.setData(
                                                    'supplier_id',
                                                    event.target.value,
                                                )
                                            }
                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                        >
                                            <option value="">
                                                No primary supplier
                                            </option>
                                            {suppliers.map((supplier) => (
                                                <option
                                                    key={supplier.id}
                                                    value={supplier.id}
                                                >
                                                    {supplier.name}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError
                                            message={form.errors.supplier_id}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_sku">
                                            SKU
                                        </Label>
                                        <Input
                                            id="ingredient_sku"
                                            value={form.data.sku}
                                            onChange={(event) =>
                                                form.setData(
                                                    'sku',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Example: ING-AYAM-01"
                                        />
                                        <InputError message={form.errors.sku} />
                                    </div>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_unit">
                                            Stock unit
                                        </Label>
                                        <Input
                                            id="ingredient_unit"
                                            value={form.data.unit}
                                            onChange={(event) =>
                                                form.setData(
                                                    'unit',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="kg / gram / liter / ml / pcs"
                                        />
                                        <InputError
                                            message={form.errors.unit}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_unit_cost">
                                            Unit cost
                                        </Label>
                                        <Input
                                            id="ingredient_unit_cost"
                                            inputMode="numeric"
                                            value={formatIntegerInput(
                                                form.data.unit_cost,
                                            )}
                                            onChange={(event) =>
                                                form.setData(
                                                    'unit_cost',
                                                    normalizeDigitsInput(
                                                        event.target.value,
                                                    ),
                                                )
                                            }
                                            placeholder="Example: 34.000"
                                        />
                                        <InputError
                                            message={form.errors.unit_cost}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_min_stock_level">
                                            Minimum level
                                        </Label>
                                        <Input
                                            id="ingredient_min_stock_level"
                                            value={form.data.min_stock_level}
                                            inputMode="decimal"
                                            onChange={(event) =>
                                                form.setData(
                                                    'min_stock_level',
                                                    normalizeDecimalInput(
                                                        event.target.value,
                                                    ),
                                                )
                                            }
                                            placeholder="Example: 1"
                                        />
                                        <InputError
                                            message={
                                                form.errors.min_stock_level
                                            }
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_reorder_quantity">
                                            Quantity reorder
                                        </Label>
                                        <Input
                                            id="ingredient_reorder_quantity"
                                            value={form.data.reorder_quantity}
                                            inputMode="decimal"
                                            onChange={(event) =>
                                                form.setData(
                                                    'reorder_quantity',
                                                    normalizeDecimalInput(
                                                        event.target.value,
                                                    ),
                                                )
                                            }
                                            placeholder="Example: 5"
                                        />
                                        <InputError
                                            message={
                                                form.errors.reorder_quantity
                                            }
                                        />
                                    </div>
                                </div>

                                {editingIngredient === null ? (
                                    <div className="grid gap-2">
                                        <Label htmlFor="ingredient_initial_stock_quantity">
                                            Starting stock
                                        </Label>
                                        <Input
                                            id="ingredient_initial_stock_quantity"
                                            value={
                                                form.data.initial_stock_quantity
                                            }
                                            inputMode="decimal"
                                            onChange={(event) =>
                                                form.setData(
                                                    'initial_stock_quantity',
                                                    normalizeDecimalInput(
                                                        event.target.value,
                                                    ),
                                                )
                                            }
                                            placeholder="Example: 5"
                                        />
                                        <InputError
                                            message={
                                                form.errors
                                                    .initial_stock_quantity
                                            }
                                        />
                                    </div>
                                ) : (
                                    <div className="rounded-xl border border-[#d7e4ff] bg-[#eef5ff] px-4 py-3 text-sm text-[#2754c5]">
                                        Current stock is not updated from the
                                        edit form. Use the{' '}
                                        <span className="font-semibold">
                                            Adjust Stock
                                        </span>{' '}
                                        button so movements stay properly
                                        recorded.
                                    </div>
                                )}

                                <div className="grid gap-3">
                                    <label className="flex items-center gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                        <input
                                            type="checkbox"
                                            checked={form.data.expiry_tracking}
                                            onChange={(event) =>
                                                form.setData(
                                                    'expiry_tracking',
                                                    event.target.checked,
                                                )
                                            }
                                            className="size-4 accent-[#b11226]"
                                        />
                                        <span className="text-sm font-medium text-[#1d1d1d]">
                                            Track expiry for this ingredient
                                        </span>
                                    </label>
                                    <InputError
                                        message={form.errors.expiry_tracking}
                                    />

                                    <label className="flex items-center gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                        <input
                                            type="checkbox"
                                            checked={form.data.is_active}
                                            onChange={(event) =>
                                                form.setData(
                                                    'is_active',
                                                    event.target.checked,
                                                )
                                            }
                                            className="size-4 accent-[#b11226]"
                                        />
                                        <span className="text-sm font-medium text-[#1d1d1d]">
                                            Ingredient is still active
                                        </span>
                                    </label>
                                    <InputError
                                        message={form.errors.is_active}
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                >
                                    {editingIngredient ? (
                                        <>
                                            <Pencil className="size-4" />
                                            Save Changes
                                        </>
                                    ) : (
                                        <>
                                            <Plus className="size-4" />
                                            Add Ingredient
                                        </>
                                    )}
                                </Button>
                            </form>
                        </article>
                    </div>
                </section>
            </div>

            <Dialog
                open={adjustingIngredient !== null}
                onOpenChange={(open) => {
                    if (open) {
                        return;
                    }

                    setAdjustingIngredient(null);
                    adjustmentForm.reset();
                    adjustmentForm.clearErrors();
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Adjust Stock</DialogTitle>
                        <DialogDescription>
                            Use a positive number to add stock and a negative
                            number for a manual deduction.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();

                            if (adjustingIngredient === null) {
                                return;
                            }

                            adjustmentForm.transform((data) => ({
                                ...data,
                                quantity_change: parseNormalizedNumber(
                                    data.quantity_change,
                                ),
                            }));

                            adjustmentForm.post(
                                adjustIngredientStock.url(
                                    adjustingIngredient.id,
                                ),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        adjustmentForm.transform(
                                            (data) => data,
                                        );
                                        setAdjustingIngredient(null);
                                        adjustmentForm.reset();
                                    },
                                },
                            );
                        }}
                    >
                        <div className="rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3 text-sm text-neutral-600">
                            <p className="font-medium text-[#1d1d1d]">
                                {adjustingIngredient?.name}
                            </p>
                            <p>
                                Current stock:{' '}
                                {adjustingIngredient
                                    ? numberFormatter.format(
                                          adjustingIngredient.stock_quantity,
                                      )
                                    : '-'}{' '}
                                {adjustingIngredient?.unit}
                            </p>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="quantity_change">
                                Stock change
                            </Label>
                            <Input
                                id="quantity_change"
                                value={adjustmentForm.data.quantity_change}
                                inputMode="decimal"
                                onChange={(event) =>
                                    adjustmentForm.setData(
                                        'quantity_change',
                                        normalizeDecimalInput(
                                            event.target.value,
                                            { allowNegative: true },
                                        ),
                                    )
                                }
                                placeholder="Example: 5 or -1.25"
                            />
                            <InputError
                                message={adjustmentForm.errors.quantity_change}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="adjustment_notes">Notes</Label>
                            <textarea
                                id="adjustment_notes"
                                rows={3}
                                value={adjustmentForm.data.notes}
                                onChange={(event) =>
                                    adjustmentForm.setData(
                                        'notes',
                                        event.target.value,
                                    )
                                }
                                className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                placeholder="Example: Morning stock count correction"
                            />
                            <InputError message={adjustmentForm.errors.notes} />
                        </div>

                        <Button
                            type="submit"
                            disabled={adjustmentForm.processing}
                            className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                        >
                            Save Adjustment
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
