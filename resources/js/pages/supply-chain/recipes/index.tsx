import { Head, router, useForm } from '@inertiajs/react';
import { ChefHat, Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    destroy as destroyRecipe,
    index as recipesIndex,
    upsert as upsertRecipe,
} from '@/routes/supply-chain/recipes';

type BranchOption = {
    id: number;
    name: string;
};

type IngredientOption = {
    id: number;
    name: string;
    unit: string;
    unit_cost: number;
    stock_quantity: number;
};

type RecipeLine = {
    id: number;
    ingredient_id: number;
    ingredient_name: string | null;
    stock_unit: string | null;
    quantity: number;
    unit: string;
    conversion_factor: number;
    waste_factor: number;
};

type MenuItem = {
    id: number;
    name: string;
    category_name: string | null;
    price: number;
    recipe: {
        id: number;
        yield_quantity: number;
        notes: string | null;
        estimated_cost_per_serving: number;
        ingredients: RecipeLine[];
    } | null;
};

type Metrics = {
    menu_items: number;
    configured_recipes: number;
    active_ingredients: number;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number;
    selectedMenuItemId: number | null;
    menuItems: MenuItem[];
    ingredients: IngredientOption[];
    metrics: Metrics;
};

type RecipeLineForm = {
    ingredient_id: string;
    quantity: string;
    unit: string;
    conversion_factor: string;
    waste_factor: string;
};

type RecipeForm = {
    yield_quantity: string;
    notes: string;
    ingredients: RecipeLineForm[];
};

const createBlankLine = (): RecipeLineForm => ({
    ingredient_id: '',
    quantity: '',
    unit: '',
    conversion_factor: '1',
    waste_factor: '0',
});

const createBlankRecipeForm = (): RecipeForm => ({
    yield_quantity: '1',
    notes: '',
    ingredients: [createBlankLine()],
});

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
});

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

export default function RecipesIndex({
    branches,
    selectedBranchId,
    selectedMenuItemId: initialSelectedMenuItemId,
    menuItems,
    ingredients,
    metrics,
}: Props) {
    const [selectedMenuItemId, setSelectedMenuItemId] = useState<number | null>(
        initialSelectedMenuItemId ?? menuItems[0]?.id ?? null,
    );
    const form = useForm<RecipeForm>(createBlankRecipeForm());
    const formRef = useRef(form);

    useEffect(() => {
        formRef.current = form;
    }, [form]);

    const effectiveSelectedMenuItemId = menuItems.some(
        (item) => item.id === selectedMenuItemId,
    )
        ? selectedMenuItemId
        : (initialSelectedMenuItemId ?? menuItems[0]?.id ?? null);
    const selectedMenuItem =
        menuItems.find((item) => item.id === effectiveSelectedMenuItemId) ??
        menuItems[0] ??
        null;

    useEffect(() => {
        const recipeForm = formRef.current;

        if (selectedMenuItem === null) {
            recipeForm.setData(createBlankRecipeForm());

            return;
        }

        if (selectedMenuItem.recipe === null) {
            recipeForm.clearErrors();
            recipeForm.setData(createBlankRecipeForm());

            return;
        }

        recipeForm.clearErrors();
        recipeForm.setData({
            yield_quantity: String(selectedMenuItem.recipe.yield_quantity),
            notes: selectedMenuItem.recipe.notes ?? '',
            ingredients:
                selectedMenuItem.recipe.ingredients.length > 0
                    ? selectedMenuItem.recipe.ingredients.map((item) => ({
                          ingredient_id: String(item.ingredient_id),
                          quantity: String(item.quantity),
                          unit: item.unit,
                          conversion_factor: String(item.conversion_factor),
                          waste_factor: String(item.waste_factor),
                      }))
                    : [createBlankLine()],
        });
    }, [selectedMenuItem]);

    const addLine = () => {
        form.setData('ingredients', [
            ...form.data.ingredients,
            createBlankLine(),
        ]);
    };

    const updateLine = (
        index: number,
        field: keyof RecipeLineForm,
        value: string,
    ) => {
        const nextLines = [...form.data.ingredients];
        const currentLine = nextLines[index];

        nextLines[index] = {
            ...currentLine,
            [field]: value,
        };

        if (field === 'ingredient_id') {
            const selectedIngredient = ingredients.find(
                (ingredient) => ingredient.id === Number(value),
            );

            if (selectedIngredient !== undefined && currentLine.unit === '') {
                nextLines[index].unit = selectedIngredient.unit;
            }
        }

        form.setData('ingredients', nextLines);
    };

    const removeLine = (index: number) => {
        if (form.data.ingredients.length === 1) {
            form.setData('ingredients', [createBlankLine()]);

            return;
        }

        form.setData(
            'ingredients',
            form.data.ingredients.filter((_, lineIndex) => lineIndex !== index),
        );
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (selectedMenuItem === null) {
            return;
        }

        form.transform((data) => ({
            ...data,
            yield_quantity: parseNormalizedNumber(data.yield_quantity),
            ingredients: data.ingredients.map((ingredient) => ({
                ...ingredient,
                ingredient_id: Number(ingredient.ingredient_id),
                quantity: parseNormalizedNumber(ingredient.quantity),
                conversion_factor: parseNormalizedNumber(
                    ingredient.conversion_factor,
                ),
                waste_factor:
                    ingredient.waste_factor === ''
                        ? null
                        : parseNormalizedNumber(ingredient.waste_factor),
            })),
        }));

        form.put(upsertRecipe.url(selectedMenuItem.id), {
            preserveScroll: true,
            onSuccess: () => form.transform((data) => data),
        });
    };

    return (
        <>
            <Head title="Resep" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <Heading
                                variant="small"
                                title="Resep"
                                description="Hubungkan menu dengan bahan baku agar stok terpotong otomatis saat order selesai dan owner bisa mulai hitung biaya bahan per porsi."
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Badge className="border border-[#f1c8cf] bg-white text-[#8f1020]">
                                    {branches.find(
                                        (branch) =>
                                            branch.id === selectedBranchId,
                                    )?.name ?? 'Cabang aktif'}
                                </Badge>
                                <Badge className="border border-[#d7e4ff] bg-[#eef5ff] text-[#2754c5]">
                                    {metrics.configured_recipes} resep sudah
                                    aktif
                                </Badge>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="recipe_branch">Cabang</Label>
                            <select
                                id="recipe_branch"
                                value={selectedBranchId}
                                onChange={(event) => {
                                    router.visit(
                                        recipesIndex.url({
                                            query: {
                                                branch_id: Number(
                                                    event.target.value,
                                                ),
                                            },
                                        }),
                                        {
                                            preserveScroll: true,
                                            preserveState: false,
                                        },
                                    );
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
                        <p className="text-sm text-neutral-500">Total menu</p>
                        <p className="mt-2 text-2xl font-semibold text-[#1d1d1d]">
                            {metrics.menu_items}
                        </p>
                    </article>
                    <article className="rounded-2xl border border-[#d9efe0] bg-white p-5">
                        <p className="text-sm text-neutral-500">Resep aktif</p>
                        <p className="mt-2 text-2xl font-semibold text-[#0d8f4a]">
                            {metrics.configured_recipes}
                        </p>
                    </article>
                    <article className="rounded-2xl border border-[#d7e4ff] bg-white p-5">
                        <p className="text-sm text-neutral-500">
                            Bahan tersedia
                        </p>
                        <p className="mt-2 text-2xl font-semibold text-[#2754c5]">
                            {metrics.active_ingredients}
                        </p>
                    </article>
                </section>

                <section className="grid gap-6 xl:grid-cols-[0.95fr_1.25fr]">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <ChefHat className="size-4 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Pilih menu
                            </h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Mulai dari menu terlaris dulu supaya pengurangan
                            stok cepat terasa manfaatnya.
                        </p>

                        <div className="mt-5 space-y-3">
                            {menuItems.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-[#efd3d8] bg-[#fffafb] p-6 text-sm text-neutral-500">
                                    Belum ada menu di cabang ini. Tambahkan menu
                                    lebih dulu sebelum membuat resep.
                                </div>
                            ) : (
                                menuItems.map((menuItem) => (
                                    <button
                                        key={menuItem.id}
                                        type="button"
                                        onClick={() =>
                                            setSelectedMenuItemId(menuItem.id)
                                        }
                                        className={`w-full rounded-2xl border p-4 text-left transition ${
                                            menuItem.id === selectedMenuItem?.id
                                                ? 'border-[#b11226] bg-[#fff4f6] shadow-sm'
                                                : 'border-[#f2dfe2] bg-white hover:border-[#e4bcc4]'
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-semibold text-[#1d1d1d]">
                                                {menuItem.name}
                                            </p>
                                            {menuItem.recipe ? (
                                                <Badge className="border border-[#d9efe0] bg-[#edf9f1] text-[#0d8f4a]">
                                                    Resep aktif
                                                </Badge>
                                            ) : (
                                                <Badge className="border border-[#efe4d5] bg-[#fff6eb] text-[#c97a13]">
                                                    Belum ada resep
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="mt-2 grid gap-1 text-sm text-neutral-600">
                                            <p>
                                                Kategori:{' '}
                                                {menuItem.category_name ?? '-'}
                                            </p>
                                            <p>
                                                Harga jual:{' '}
                                                {currencyFormatter.format(
                                                    menuItem.price,
                                                )}
                                            </p>
                                            <p>
                                                Estimasi biaya bahan:{' '}
                                                {menuItem.recipe
                                                    ? currencyFormatter.format(
                                                          menuItem.recipe
                                                              .estimated_cost_per_serving,
                                                      )
                                                    : '-'}
                                            </p>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </article>

                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        {selectedMenuItem === null ? (
                            <div className="rounded-2xl border border-dashed border-[#efd3d8] bg-[#fffafb] p-6 text-sm text-neutral-500">
                                Pilih menu dulu untuk mulai menyusun resep.
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                                    <div>
                                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                            {selectedMenuItem.name}
                                        </h2>
                                        <p className="mt-1 text-sm text-neutral-500">
                                            {selectedMenuItem.category_name ??
                                                'Tanpa kategori'}{' '}
                                            • Harga jual{' '}
                                            {currencyFormatter.format(
                                                selectedMenuItem.price,
                                            )}
                                        </p>
                                        {selectedMenuItem.recipe ? (
                                            <p className="mt-2 text-sm text-[#2754c5]">
                                                Estimasi biaya bahan tersimpan:{' '}
                                                {currencyFormatter.format(
                                                    selectedMenuItem.recipe
                                                        .estimated_cost_per_serving,
                                                )}{' '}
                                                per porsi.
                                            </p>
                                        ) : null}
                                    </div>

                                    {selectedMenuItem.recipe ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="border-[#f5c8ce] text-[#b11226] hover:bg-[#fff1f3]"
                                            onClick={() => {
                                                if (
                                                    !window.confirm(
                                                        `Hapus resep untuk menu ${selectedMenuItem.name}?`,
                                                    )
                                                ) {
                                                    return;
                                                }

                                                router.delete(
                                                    destroyRecipe.url(
                                                        selectedMenuItem.id,
                                                    ),
                                                    {
                                                        preserveScroll: true,
                                                    },
                                                );
                                            }}
                                        >
                                            <Trash2 className="size-4" />
                                            Hapus Resep
                                        </Button>
                                    ) : null}
                                </div>

                                <form
                                    onSubmit={handleSubmit}
                                    className="mt-5 space-y-5"
                                >
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="yield_quantity">
                                                Yield per resep
                                            </Label>
                                            <Input
                                                id="yield_quantity"
                                                value={form.data.yield_quantity}
                                                inputMode="decimal"
                                                onChange={(event) =>
                                                    form.setData(
                                                        'yield_quantity',
                                                        normalizeDecimalInput(
                                                            event.target.value,
                                                        ),
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={
                                                    form.errors.yield_quantity
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="recipe_notes">
                                                Catatan resep
                                            </Label>
                                            <Input
                                                id="recipe_notes"
                                                value={form.data.notes}
                                                onChange={(event) =>
                                                    form.setData(
                                                        'notes',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="Contoh: 1 batch untuk 4 porsi"
                                            />
                                            <InputError
                                                message={form.errors.notes}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <h3 className="font-semibold text-[#1d1d1d]">
                                                    Komposisi bahan
                                                </h3>
                                                <p className="text-sm text-neutral-500">
                                                    Isi satuan resep sesuai cara
                                                    tim dapur menimbang bahan.
                                                    Kalau satuannya beda dengan
                                                    satuan stok, pakai faktor
                                                    konversi supaya pengurangan
                                                    stok tetap akurat.
                                                </p>
                                            </div>

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={addLine}
                                            >
                                                <Plus className="size-4" />
                                                Tambah Baris
                                            </Button>
                                        </div>

                                        {form.data.ingredients.map(
                                            (line, index) => (
                                                <div
                                                    key={`recipe-line-${selectedMenuItem.id}-${index}`}
                                                    className="rounded-2xl border border-[#f2dfe2] bg-[#fffdfd] p-4"
                                                >
                                                    <div className="grid gap-4 lg:grid-cols-2">
                                                        <div className="grid gap-2 lg:col-span-2">
                                                            <Label>
                                                                Bahan baku
                                                            </Label>
                                                            <select
                                                                value={
                                                                    line.ingredient_id
                                                                }
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateLine(
                                                                        index,
                                                                        'ingredient_id',
                                                                        event
                                                                            .target
                                                                            .value,
                                                                    )
                                                                }
                                                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                            >
                                                                <option value="">
                                                                    Pilih bahan
                                                                    baku
                                                                </option>
                                                                {ingredients.map(
                                                                    (
                                                                        ingredient,
                                                                    ) => (
                                                                        <option
                                                                            key={
                                                                                ingredient.id
                                                                            }
                                                                            value={
                                                                                ingredient.id
                                                                            }
                                                                        >
                                                                            {
                                                                                ingredient.name
                                                                            }{' '}
                                                                            •
                                                                            stok{' '}
                                                                            {numberFormatter.format(
                                                                                ingredient.stock_quantity,
                                                                            )}{' '}
                                                                            {
                                                                                ingredient.unit
                                                                            }
                                                                        </option>
                                                                    ),
                                                                )}
                                                            </select>
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label>
                                                                Jumlah per resep
                                                            </Label>
                                                            <Input
                                                                value={
                                                                    line.quantity
                                                                }
                                                                inputMode="decimal"
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateLine(
                                                                        index,
                                                                        'quantity',
                                                                        normalizeDecimalInput(
                                                                            event
                                                                                .target
                                                                                .value,
                                                                        ),
                                                                    )
                                                                }
                                                            />
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label>
                                                                Satuan resep
                                                            </Label>
                                                            <Input
                                                                value={
                                                                    line.unit
                                                                }
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateLine(
                                                                        index,
                                                                        'unit',
                                                                        event
                                                                            .target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder="gram / ml / pcs"
                                                            />
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label>
                                                                Faktor konversi
                                                            </Label>
                                                            <Input
                                                                value={
                                                                    line.conversion_factor
                                                                }
                                                                inputMode="decimal"
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateLine(
                                                                        index,
                                                                        'conversion_factor',
                                                                        normalizeDecimalInput(
                                                                            event
                                                                                .target
                                                                                .value,
                                                                        ),
                                                                    )
                                                                }
                                                            />
                                                            <p className="text-xs text-neutral-500">
                                                                Isi{' '}
                                                                <span className="font-medium">
                                                                    1
                                                                </span>{' '}
                                                                jika satuan
                                                                resep sama
                                                                dengan satuan
                                                                stok. Contoh:
                                                                resep pakai
                                                                gram, stok pakai
                                                                kg, maka 1 gram
                                                                ={' '}
                                                                <span className="font-medium">
                                                                    0,001
                                                                </span>
                                                                .
                                                            </p>
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label>
                                                                Faktor susut
                                                            </Label>
                                                            <Input
                                                                value={
                                                                    line.waste_factor
                                                                }
                                                                inputMode="decimal"
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateLine(
                                                                        index,
                                                                        'waste_factor',
                                                                        normalizeDecimalInput(
                                                                            event
                                                                                .target
                                                                                .value,
                                                                        ),
                                                                    )
                                                                }
                                                            />
                                                            <p className="text-xs text-neutral-500">
                                                                Untuk antisipasi
                                                                bahan terbuang
                                                                saat prep.
                                                                Contoh: isi{' '}
                                                                <span className="font-medium">
                                                                    0,1
                                                                </span>{' '}
                                                                untuk susut 10%,
                                                                atau{' '}
                                                                <span className="font-medium">
                                                                    0
                                                                </span>{' '}
                                                                jika tidak ada
                                                                susut.
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="mt-3 flex justify-end">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="border-[#f5c8ce] text-[#b11226] hover:bg-[#fff1f3]"
                                                            onClick={() =>
                                                                removeLine(
                                                                    index,
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="size-4" />
                                                            Hapus Baris
                                                        </Button>
                                                    </div>
                                                </div>
                                            ),
                                        )}
                                        <InputError
                                            message={form.errors.ingredients}
                                        />
                                    </div>

                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                        className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                    >
                                        Simpan Resep
                                    </Button>
                                </form>
                            </>
                        )}
                    </article>
                </section>
            </div>
        </>
    );
}
