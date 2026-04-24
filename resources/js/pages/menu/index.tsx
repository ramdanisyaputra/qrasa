import { Form, Head, usePage } from '@inertiajs/react';
import { ChevronDown, Layers3, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index as menuIndex } from '@/routes/menu';
import {
    destroy as destroyCategory,
    store as storeCategory,
    update as updateCategory,
} from '@/routes/menu-categories';
import {
    destroy as destroyItem,
    store as storeItem,
    update as updateItem,
} from '@/routes/menu-items';

type BranchOption = {
    id: number;
    name: string;
};

type MenuCategoryData = {
    id: number;
    branch_id: number;
    name: string;
    slug: string;
    sort_order: number;
    is_active: boolean;
    items_count: number;
};

type MenuItemData = {
    id: number;
    branch_id: number;
    menu_category_id: number;
    category_name: string | null;
    name: string;
    slug: string;
    description: string | null;
    price: number;
    image_url: string | null;
    is_available: boolean;
    track_inventory: boolean;
    stock_quantity: number | null;
    stock_reset_frequency: 'daily' | 'weekly' | 'monthly' | null;
    stock_reset_quantity: number | null;
    customization_options: Array<{
        label: string;
        values: string[];
    }>;
};

type CustomizationRow = {
    id: number;
    label: string;
    values: string;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number | null;
    categories: MenuCategoryData[];
    items: MenuItemData[];
    metrics: {
        categories: number;
        items: number;
        available_items: number;
        low_stock_items: number;
    };
    canManageMenus: boolean;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const buildCustomizationRows = (
    options: Array<{ label: string; values: string[] }>,
): CustomizationRow[] => {
    if (options.length === 0) {
        return [{ id: 1, label: '', values: '' }];
    }

    return options.map((option, index) => ({
        id: index + 1,
        label: option.label,
        values: option.values.join(', '),
    }));
};

const serializeCustomizationRows = (rows: CustomizationRow[]): string => {
    return rows
        .map((row) => ({
            label: row.label.trim(),
            values: row.values
                .split(',')
                .map((value) => value.trim())
                .filter((value) => value !== ''),
        }))
        .filter((row) => row.label !== '' && row.values.length > 0)
        .map((row) => `[${row.label}]${row.values.map((value) => `[${value}]`).join('')}`)
        .join('\n');
};

const priceInputFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
});

const normalizePriceInput = (value: string): string => value.replace(/[^\d]/g, '');

const formatPriceInput = (value: string): string => {
    const digitsOnlyValue = normalizePriceInput(value);

    if (digitsOnlyValue === '') {
        return '';
    }

    return priceInputFormatter.format(Number(digitsOnlyValue));
};

const getMenuTabFromUrl = (url: string): 'categories' | 'items' => {
    const query = url.split('?')[1] ?? '';
    const tab = new URLSearchParams(query).get('tab');

    return tab === 'items' ? 'items' : 'categories';
};

const stockResetFrequencyLabelMap: Record<'daily' | 'weekly' | 'monthly', string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
};

const formatStockResetPolicy = (item: MenuItemData): string => {
    if (!item.track_inventory || item.stock_reset_frequency === null || item.stock_reset_quantity === null) {
        return '-';
    }

    const frequencyLabel = stockResetFrequencyLabelMap[item.stock_reset_frequency] ?? item.stock_reset_frequency;

    return `${frequencyLabel} → ${item.stock_reset_quantity}`;
};

export default function MenuIndex({
    branches,
    selectedBranchId,
    categories,
    items,
    metrics,
    canManageMenus,
}: Props) {
    const page = usePage();
    const mobileRowPreviewLimit = 4;
    const [categorySearch, setCategorySearch] = useState('');
    const [categoryOrder] = useState<'name_asc' | 'name_desc' | 'items_desc'>('name_asc');
    const [itemSearch, setItemSearch] = useState('');
    const [itemOrder] = useState<'name_asc' | 'name_desc' | 'price_desc' | 'price_asc'>('name_asc');
    const [editingCategory, setEditingCategory] = useState<MenuCategoryData | null>(null);
    const [editingItem, setEditingItem] = useState<MenuItemData | null>(null);
    const [categoryRowsPerPage, setCategoryRowsPerPage] = useState<10 | 25 | 50>(10);
    const [categoryPage, setCategoryPage] = useState(1);
    const [itemRowsPerPage, setItemRowsPerPage] = useState<10 | 25 | 50>(10);
    const [itemPage, setItemPage] = useState(1);
    const [activeDataTab, setActiveDataTab] = useState<'categories' | 'items'>(() => getMenuTabFromUrl(page.url));
    const [showAllCategoriesMobileRows, setShowAllCategoriesMobileRows] = useState(false);
    const [showAllItemsMobileRows, setShowAllItemsMobileRows] = useState(false);
    const [createCustomizationModalOpen, setCreateCustomizationModalOpen] = useState(false);
    const [createPriceDisplay, setCreatePriceDisplay] = useState('');
    const [editPriceDisplay, setEditPriceDisplay] = useState('');
    const [createCustomizationRows, setCreateCustomizationRows] = useState<CustomizationRow[]>([
        { id: 1, label: '', values: '' },
    ]);
    const [editCustomizationRows, setEditCustomizationRows] = useState<CustomizationRow[]>([
        { id: 1, label: '', values: '' },
    ]);

    useEffect(() => {
        if (editingItem === null) {
            setEditPriceDisplay('');

            return;
        }

        setEditPriceDisplay(priceInputFormatter.format(Math.round(editingItem.price)));
    }, [editingItem]);

    const activeBranchId = selectedBranchId ?? branches[0]?.id ?? null;
    const categoriesForActiveBranch = categories.filter(
        (category) => category.branch_id === activeBranchId,
    );

    const visibleCategories = useMemo(() => {
        const keyword = categorySearch.trim().toLowerCase();
        const filtered = keyword === ''
            ? categories
            : categories.filter((category) => {
                  return [category.name, category.slug]
                      .join(' ')
                      .toLowerCase()
                      .includes(keyword);
              });

        return [...filtered].sort((left, right) => {
            if (categoryOrder === 'items_desc') {
                return right.items_count - left.items_count;
            }

            const comparison = left.name.localeCompare(right.name, 'id-ID');

            return categoryOrder === 'name_desc' ? comparison * -1 : comparison;
        });
    }, [categories, categoryOrder, categorySearch]);

    const visibleItems = useMemo(() => {
        const keyword = itemSearch.trim().toLowerCase();
        const filtered = keyword === ''
            ? items
            : items.filter((item) => {
                  return [item.name, item.slug, item.category_name ?? '', item.description ?? '']
                      .join(' ')
                      .toLowerCase()
                      .includes(keyword);
              });

        return [...filtered].sort((left, right) => {
            if (itemOrder === 'price_desc') {
                return right.price - left.price;
            }

            if (itemOrder === 'price_asc') {
                return left.price - right.price;
            }

            const comparison = left.name.localeCompare(right.name, 'id-ID');

            return itemOrder === 'name_desc' ? comparison * -1 : comparison;
        });
    }, [itemOrder, itemSearch, items]);

    const categoryTotalPages = Math.max(1, Math.ceil(visibleCategories.length / categoryRowsPerPage));
    const currentCategoryPage = Math.min(categoryPage, categoryTotalPages);

    const paginatedCategories = useMemo(() => {
        const start = (currentCategoryPage - 1) * categoryRowsPerPage;

        return visibleCategories.slice(start, start + categoryRowsPerPage);
    }, [categoryRowsPerPage, currentCategoryPage, visibleCategories]);

    const itemTotalPages = Math.max(1, Math.ceil(visibleItems.length / itemRowsPerPage));
    const currentItemPage = Math.min(itemPage, itemTotalPages);

    const paginatedItems = useMemo(() => {
        const start = (currentItemPage - 1) * itemRowsPerPage;

        return visibleItems.slice(start, start + itemRowsPerPage);
    }, [currentItemPage, itemRowsPerPage, visibleItems]);

    return (
        <>
            <Head title="Menu Management" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Menu Management"
                        description="Kelola kategori dan item menu untuk setiap cabang secara terpusat."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Categories
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.categories}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Menu Items
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.items}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Available
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#0d8f4a]">
                                {metrics.available_items}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Low Stock
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">
                                {metrics.low_stock_items}
                            </p>
                        </article>
                    </div>
                </section>

                {branches.length > 1 ? (
                    <section className="rounded-2xl border border-[#efd3d8] bg-white p-4 md:p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <h2 className="text-base font-semibold text-[#1d1d1d]">Filter Cabang</h2>

                            <Form
                                {...menuIndex.form()}
                                className="w-full sm:w-auto"
                            >
                                <select
                                    id="branch_id"
                                    name="branch_id"
                                    defaultValue={activeBranchId ?? ''}
                                    onChange={(event) => event.currentTarget.form?.requestSubmit()}
                                    className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                >
                                    {branches.map((branch) => (
                                        <option key={branch.id} value={branch.id}>
                                            {branch.name}
                                        </option>
                                    ))}
                                </select>
                            </Form>
                        </div>
                    </section>
                ) : null}

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-3 md:p-4">
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setActiveDataTab('categories')}
                            className={
                                activeDataTab === 'categories'
                                    ? 'border-[#b11226] bg-[#b11226] text-white hover:bg-[#920f1f] hover:text-white'
                                    : 'border-[#ecd6db] bg-white text-[#5f4a50] hover:bg-[#fff3f6] hover:text-[#8f1e31]'
                            }
                        >
                            Kategori
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setActiveDataTab('items')}
                            className={
                                activeDataTab === 'items'
                                    ? 'border-[#b11226] bg-[#b11226] text-white hover:bg-[#920f1f] hover:text-white'
                                    : 'border-[#ecd6db] bg-white text-[#5f4a50] hover:bg-[#fff3f6] hover:text-[#8f1e31]'
                            }
                        >
                            Menu
                        </Button>
                    </div>
                </section>

                <section className={`${activeDataTab === 'categories' ? '' : 'hidden'} rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6`}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                                <Layers3 className="size-4" />
                            </div>
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Daftar Kategori
                            </h2>
                        </div>

                        {canManageMenus ? (
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                        <Plus className="size-4" />
                                        Tambah Kategori
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                                    <DialogHeader>
                                        <DialogTitle>Tambah Kategori</DialogTitle>
                                        <DialogDescription>
                                            Kategori akan dibuat pada cabang aktif yang sedang dipilih.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <Form
                                        {...storeCategory.form()}
                                        resetOnSuccess={['name', 'sort_order']}
                                        className="grid gap-4"
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <input
                                                    type="hidden"
                                                    name="branch_id"
                                                    value={activeBranchId ?? ''}
                                                />

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_category_name">
                                                        Nama kategori
                                                    </Label>
                                                    <Input
                                                        id="create_category_name"
                                                        name="name"
                                                        placeholder="Contoh: Minuman"
                                                        required
                                                    />
                                                    <InputError message={errors.name} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_category_sort_order">
                                                        Urutan tampil
                                                    </Label>
                                                    <Input
                                                        id="create_category_sort_order"
                                                        type="number"
                                                        name="sort_order"
                                                        defaultValue={0}
                                                        min={0}
                                                    />
                                                    <InputError message={errors.sort_order} />
                                                    <InputError message={errors.branch_id} />
                                                </div>

                                                <div className="flex items-center gap-3">
                                                    <input type="hidden" name="is_active" value="0" />
                                                    <input
                                                        id="create_category_is_active"
                                                        name="is_active"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label
                                                        htmlFor="create_category_is_active"
                                                        className="text-sm"
                                                    >
                                                        Aktif saat dibuat
                                                    </Label>
                                                </div>

                                                <Button
                                                    type="submit"
                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                    disabled={
                                                        processing ||
                                                        branches.length === 0 ||
                                                        activeBranchId === null
                                                    }
                                                >
                                                    {processing ? 'Menyimpan...' : 'Simpan kategori'}
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </DialogContent>
                            </Dialog>
                        ) : null}
                    </div>

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="category_search">Cari</Label>
                            <Input
                                id="category_search"
                                value={categorySearch}
                                onChange={(event) => {
                                    setCategorySearch(event.target.value);
                                    setCategoryPage(1);
                                }}
                                placeholder="Cari nama/slug kategori..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="category_rows">Tampil</Label>
                            <select
                                id="category_rows"
                                value={categoryRowsPerPage}
                                onChange={(event) => {
                                    setCategoryRowsPerPage(Number(event.target.value) as 10 | 25 | 50);
                                    setCategoryPage(1);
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
                        Menampilkan {paginatedCategories.length} dari {visibleCategories.length} data.
                    </p>

                    {visibleCategories.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada kategori menu pada cabang ini.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllCategoriesMobileRows
                                    ? paginatedCategories
                                    : paginatedCategories.slice(0, mobileRowPreviewLimit)
                                ).map((category) => (
                                    <article key={`mobile-category-${category.id}`} className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-[#1d1d1d]">{category.name}</p>
                                                <p className="text-xs text-neutral-500">{category.slug}</p>
                                            </div>
                                            <Badge className={category.is_active ? 'bg-emerald-600 text-white' : 'bg-neutral-400 text-white'}>
                                                {category.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-600">
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Urutan</p>
                                                <p className="font-medium text-[#1d1d1d]">{category.sort_order}</p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Jumlah item</p>
                                                <p className="font-medium text-[#1d1d1d]">{category.items_count}</p>
                                            </div>
                                        </div>

                                        {canManageMenus ? (
                                            <div className="mt-3">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button type="button" size="sm" variant="outline" className="w-full justify-between">
                                                            Action
                                                            <ChevronDown className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={() => setEditingCategory(category)}>
                                                            <Pencil className="size-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <Form
                                                            {...destroyCategory.form([category.id])}
                                                            onSubmit={(event) => {
                                                                if (!confirm(`Hapus kategori ${category.name}?`)) {
                                                                    event.preventDefault();
                                                                }
                                                            }}
                                                        >
                                                            {({ processing }) => (
                                                                <DropdownMenuItem asChild>
                                                                    <button
                                                                        type="submit"
                                                                        disabled={processing}
                                                                        className="w-full text-left text-rose-700"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        Hapus
                                                                    </button>
                                                                </DropdownMenuItem>
                                                            )}
                                                        </Form>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        ) : null}
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[760px] text-sm">
                                <thead className="bg-[#fff6f8]">
                                    <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                                        <th className="px-3 py-2">Nama</th>
                                        <th className="px-3 py-2">Slug</th>
                                        <th className="px-3 py-2">Urutan</th>
                                        <th className="px-3 py-2">Jumlah Item</th>
                                        <th className="px-3 py-2">Status</th>
                                        <th className="px-3 py-2">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedCategories.map((category) => (
                                        <tr
                                            key={category.id}
                                            className="border-b border-[#f2dee2] align-top last:border-b-0"
                                        >
                                            <td className="px-3 py-3 font-medium text-[#1d1d1d]">{category.name}</td>
                                            <td className="px-3 py-3 text-neutral-700">{category.slug}</td>
                                            <td className="px-3 py-3 text-neutral-700">{category.sort_order}</td>
                                            <td className="px-3 py-3">
                                                <Badge className="bg-[#b11226] text-white">{category.items_count} item</Badge>
                                            </td>
                                            <td className="px-3 py-3">
                                                <Badge className={category.is_active ? 'bg-emerald-600 text-white' : 'bg-neutral-400 text-white'}>
                                                    {category.is_active ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-3">
                                                {canManageMenus ? (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button type="button" size="sm" variant="outline">
                                                                Action
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem onClick={() => setEditingCategory(category)}>
                                                                <Pencil className="size-4" />
                                                                Edit
                                                            </DropdownMenuItem>
                                                            <Form
                                                                {...destroyCategory.form([category.id])}
                                                                onSubmit={(event) => {
                                                                    if (!confirm(`Hapus kategori ${category.name}?`)) {
                                                                        event.preventDefault();
                                                                    }
                                                                }}
                                                            >
                                                                {({ processing }) => (
                                                                    <DropdownMenuItem asChild>
                                                                        <button
                                                                            type="submit"
                                                                            disabled={processing}
                                                                            className="w-full text-left text-rose-700"
                                                                        >
                                                                            <Trash2 className="size-4" />
                                                                            Hapus
                                                                        </button>
                                                                    </DropdownMenuItem>
                                                                )}
                                                            </Form>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                ) : null}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                        </>
                    )}

                    {visibleCategories.length > 0 && paginatedCategories.length > mobileRowPreviewLimit ? (
                        <div className="mt-3 md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowAllCategoriesMobileRows((previous) => !previous)}
                            >
                                {showAllCategoriesMobileRows
                                    ? 'Tutup daftar'
                                    : `Lihat ${paginatedCategories.length - mobileRowPreviewLimit} data lainnya`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleCategories.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Halaman {currentCategoryPage} dari {categoryTotalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentCategoryPage <= 1}
                                    onClick={() => setCategoryPage((previous) => Math.max(1, previous - 1))}
                                >
                                    Prev
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentCategoryPage >= categoryTotalPages}
                                    onClick={() => setCategoryPage((previous) => Math.min(categoryTotalPages, previous + 1))}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <section className={`${activeDataTab === 'items' ? '' : 'hidden'} rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6`}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                                <Tag className="size-4" />
                            </div>
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Daftar Item Menu
                            </h2>
                        </div>

                        {canManageMenus ? (
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button variant="outline">
                                        <Plus className="size-4" />
                                        Tambah Item
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-2xl">
                                    <DialogHeader>
                                        <DialogTitle>Tambah Item Menu</DialogTitle>
                                        <DialogDescription>
                                            Item menu baru akan otomatis masuk ke cabang aktif.
                                        </DialogDescription>
                                    </DialogHeader>

                                    {categoriesForActiveBranch.length === 0 ? (
                                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                                            Buat minimal satu kategori pada cabang aktif sebelum menambahkan item menu.
                                        </p>
                                    ) : null}

                                    <Form
                                        {...storeItem.form()}
                                        resetOnSuccess={[
                                            'name',
                                            'description',
                                            'price',
                                            'image',
                                            'stock_quantity',
                                            'stock_reset_frequency',
                                            'stock_reset_quantity',
                                        ]}
                                        onSuccess={() => setCreatePriceDisplay('')}
                                        encType="multipart/form-data"
                                        className="grid gap-4"
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <input
                                                    type="hidden"
                                                    name="branch_id"
                                                    value={activeBranchId ?? ''}
                                                />

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_menu_category_id">
                                                        Kategori
                                                    </Label>
                                                    <select
                                                        id="create_item_menu_category_id"
                                                        name="menu_category_id"
                                                        defaultValue={categoriesForActiveBranch[0]?.id ?? ''}
                                                        className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        required
                                                    >
                                                        {categoriesForActiveBranch.map((category) => (
                                                            <option key={category.id} value={category.id}>
                                                                {category.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <InputError message={errors.menu_category_id} />
                                                    <InputError message={errors.branch_id} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_name">Nama item</Label>
                                                    <Input
                                                        id="create_item_name"
                                                        name="name"
                                                        placeholder="Contoh: Nasi Goreng Spesial"
                                                        required
                                                    />
                                                    <InputError message={errors.name} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_price">Harga</Label>
                                                    <input
                                                        type="hidden"
                                                        name="price"
                                                        value={normalizePriceInput(createPriceDisplay)}
                                                    />
                                                    <Input
                                                        id="create_item_price"
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={createPriceDisplay}
                                                        onChange={(event) => setCreatePriceDisplay(formatPriceInput(event.target.value))}
                                                        placeholder="35.000"
                                                        required
                                                    />
                                                    <InputError message={errors.price} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_description">
                                                        Deskripsi
                                                    </Label>
                                                    <textarea
                                                        id="create_item_description"
                                                        name="description"
                                                        rows={2}
                                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        placeholder="Opsional"
                                                    />
                                                    <InputError message={errors.description} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label>Opsi dinamis</Label>
                                                    <input
                                                        type="hidden"
                                                        name="customization_options"
                                                        value={serializeCustomizationRows(createCustomizationRows)}
                                                    />
                                                    <div className="rounded-lg border border-[#f1d9dd] bg-[#fff8f9] px-4 py-3 text-sm text-neutral-600">
                                                        {createCustomizationRows.some((row) => row.label.trim() || row.values.trim())
                                                            ? `${createCustomizationRows.filter((row) => row.label.trim() || row.values.trim()).length} grup opsi siap diatur.`
                                                            : 'Belum ada opsi dinamis.'}
                                                    </div>
                                                    <Dialog
                                                        open={createCustomizationModalOpen}
                                                        onOpenChange={setCreateCustomizationModalOpen}
                                                    >
                                                        <DialogTrigger asChild>
                                                            <Button type="button" variant="outline" className="justify-start">
                                                                Atur Detail Opsi
                                                            </Button>
                                                        </DialogTrigger>
                                                        <DialogContent className="border-[#efd3d8] bg-white sm:max-w-2xl">
                                                            <DialogHeader>
                                                                <DialogTitle>Detail Opsi Dinamis</DialogTitle>
                                                                <DialogDescription>
                                                                    Tambahkan label dan daftar value di dalam modal ini.
                                                                </DialogDescription>
                                                            </DialogHeader>

                                                            <div className="space-y-3">
                                                                {createCustomizationRows.map((row) => (
                                                                    <div key={row.id} className="grid gap-2 rounded-lg border border-[#f1d9dd] p-3 md:grid-cols-[1fr_1.3fr_auto]">
                                                                        <Input
                                                                            value={row.label}
                                                                            onChange={(event) => {
                                                                                setCreateCustomizationRows((previous) =>
                                                                                    previous.map((item) =>
                                                                                        item.id === row.id ? { ...item, label: event.target.value } : item,
                                                                                    ),
                                                                                );
                                                                            }}
                                                                            placeholder="Label (contoh: Pedas)"
                                                                        />
                                                                        <Input
                                                                            value={row.values}
                                                                            onChange={(event) => {
                                                                                setCreateCustomizationRows((previous) =>
                                                                                    previous.map((item) =>
                                                                                        item.id === row.id ? { ...item, values: event.target.value } : item,
                                                                                    ),
                                                                                );
                                                                            }}
                                                                            placeholder="Nilai dipisah koma (contoh: 1,2,3,4)"
                                                                        />
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            onClick={() => {
                                                                                setCreateCustomizationRows((previous) => {
                                                                                    if (previous.length === 1) {
                                                                                        return [{ ...previous[0], label: '', values: '' }];
                                                                                    }

                                                                                    return previous.filter((item) => item.id !== row.id);
                                                                                });
                                                                            }}
                                                                        >
                                                                            Hapus
                                                                        </Button>
                                                                    </div>
                                                                ))}
                                                            </div>

                                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    onClick={() => {
                                                                        setCreateCustomizationRows((previous) => [
                                                                            ...previous,
                                                                            {
                                                                                id: (previous.at(-1)?.id ?? 0) + 1,
                                                                                label: '',
                                                                                values: '',
                                                                            },
                                                                        ]);
                                                                    }}
                                                                >
                                                                    Tambah Opsi
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                                    onClick={() => setCreateCustomizationModalOpen(false)}
                                                                >
                                                                    Selesai
                                                                </Button>
                                                            </div>

                                                            <p className="text-xs text-neutral-500">
                                                                Simpan detail opsi ini sebelum menekan Simpan Item.
                                                            </p>
                                                            <InputError message={errors.customization_options} />
                                                        </DialogContent>
                                                    </Dialog>
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_image">Upload gambar</Label>
                                                    <Input
                                                        id="create_item_image"
                                                        name="image"
                                                        type="file"
                                                        accept="image/png,image/jpeg,image/webp"
                                                    />
                                                    <p className="text-xs text-neutral-500">
                                                        JPG, PNG, atau WEBP. Maksimal 2MB.
                                                    </p>
                                                    <InputError message={errors.image} />
                                                </div>

                                                <div className="space-y-2">
                                                    <div className="flex items-center gap-3">
                                                        <input type="hidden" name="is_available" value="0" />
                                                        <input
                                                            id="create_item_is_available"
                                                            name="is_available"
                                                            value="1"
                                                            type="checkbox"
                                                            defaultChecked
                                                            className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                        />
                                                        <Label
                                                            htmlFor="create_item_is_available"
                                                            className="text-sm"
                                                        >
                                                            Item tersedia
                                                        </Label>
                                                    </div>

                                                    <div className="flex items-center gap-3">
                                                        <input type="hidden" name="track_inventory" value="0" />
                                                        <input
                                                            id="create_item_track_inventory"
                                                            name="track_inventory"
                                                            value="1"
                                                            type="checkbox"
                                                            className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                        />
                                                        <Label
                                                            htmlFor="create_item_track_inventory"
                                                            className="text-sm"
                                                        >
                                                            Track inventory
                                                        </Label>
                                                    </div>
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_stock_quantity">
                                                        Stok awal (jika tracking aktif)
                                                    </Label>
                                                    <Input
                                                        id="create_item_stock_quantity"
                                                        type="number"
                                                        min={0}
                                                        name="stock_quantity"
                                                        placeholder="0"
                                                    />
                                                    <InputError message={errors.stock_quantity} />
                                                </div>

                                                <div className="grid gap-2 md:grid-cols-2">
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="create_item_stock_reset_frequency">
                                                            Reset stok
                                                        </Label>
                                                        <select
                                                            id="create_item_stock_reset_frequency"
                                                            name="stock_reset_frequency"
                                                            defaultValue=""
                                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        >
                                                            <option value="">Tidak otomatis</option>
                                                            <option value="daily">Daily</option>
                                                            <option value="weekly">Weekly</option>
                                                            <option value="monthly">Monthly</option>
                                                        </select>
                                                        <InputError message={errors.stock_reset_frequency} />
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="create_item_stock_reset_quantity">
                                                            Qty reset
                                                        </Label>
                                                        <Input
                                                            id="create_item_stock_reset_quantity"
                                                            type="number"
                                                            min={0}
                                                            name="stock_reset_quantity"
                                                            placeholder="0"
                                                        />
                                                        <InputError message={errors.stock_reset_quantity} />
                                                    </div>
                                                </div>

                                                <Button
                                                    type="submit"
                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                    disabled={
                                                        processing ||
                                                        branches.length === 0 ||
                                                        categoriesForActiveBranch.length === 0 ||
                                                        activeBranchId === null
                                                    }
                                                >
                                                    {processing ? 'Menyimpan...' : 'Simpan item'}
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </DialogContent>
                            </Dialog>
                        ) : null}
                    </div>

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="item_search">Cari</Label>
                            <Input
                                id="item_search"
                                value={itemSearch}
                                onChange={(event) => {
                                    setItemSearch(event.target.value);
                                    setItemPage(1);
                                }}
                                placeholder="Cari item, kategori, slug..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="item_rows">Tampil</Label>
                            <select
                                id="item_rows"
                                value={itemRowsPerPage}
                                onChange={(event) => {
                                    setItemRowsPerPage(Number(event.target.value) as 10 | 25 | 50);
                                    setItemPage(1);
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
                        Menampilkan {paginatedItems.length} dari {visibleItems.length} data.
                    </p>

                    {visibleItems.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada item menu pada cabang ini.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllItemsMobileRows
                                    ? paginatedItems
                                    : paginatedItems.slice(0, mobileRowPreviewLimit)
                                ).map((item) => (
                                    <article key={`mobile-item-${item.id}`} className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-[#1d1d1d]">{item.name}</p>
                                                <p className="text-xs text-neutral-500">{item.category_name ?? 'No category'}</p>
                                            </div>
                                            <Badge className={item.is_available ? 'bg-emerald-600 text-white' : 'bg-neutral-400 text-white'}>
                                                {item.is_available ? 'Available' : 'Unavailable'}
                                            </Badge>
                                        </div>

                                        {item.description ? (
                                            <p className="mt-2 text-xs text-neutral-600">{item.description}</p>
                                        ) : null}

                                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-600">
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Harga</p>
                                                <p className="font-medium text-[#1d1d1d]">{currencyFormatter.format(item.price)}</p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Stok</p>
                                                <p className="font-medium text-[#1d1d1d]">{item.track_inventory ? (item.stock_quantity ?? 0) : '-'}</p>
                                            </div>
                                        </div>

                                        <p className="mt-2 text-[11px] text-neutral-500">
                                            Reset: {formatStockResetPolicy(item)}
                                        </p>

                                        <p className="mt-2 text-[11px] text-neutral-500">Slug: {item.slug}</p>

                                        {canManageMenus ? (
                                            <div className="mt-3">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button type="button" size="sm" variant="outline" className="w-full justify-between">
                                                            Action
                                                            <ChevronDown className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem
                                                            onClick={() => {
                                                                setEditingItem(item);
                                                                setEditCustomizationRows(buildCustomizationRows(item.customization_options));
                                                            }}
                                                        >
                                                            <Pencil className="size-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <Form
                                                            {...destroyItem.form([item.id])}
                                                            onSubmit={(event) => {
                                                                if (!confirm(`Hapus item ${item.name}?`)) {
                                                                    event.preventDefault();
                                                                }
                                                            }}
                                                        >
                                                            {({ processing }) => (
                                                                <DropdownMenuItem asChild>
                                                                    <button
                                                                        type="submit"
                                                                        disabled={processing}
                                                                        className="w-full text-left text-rose-700"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        Hapus
                                                                    </button>
                                                                </DropdownMenuItem>
                                                            )}
                                                        </Form>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        ) : null}
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[980px] text-sm">
                                <thead className="bg-[#fff6f8]">
                                    <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                                        <th className="px-3 py-2">Nama</th>
                                        <th className="px-3 py-2">Kategori</th>
                                        <th className="px-3 py-2">Harga</th>
                                        <th className="px-3 py-2">Ketersediaan</th>
                                        <th className="px-3 py-2">Stok</th>
                                        <th className="px-3 py-2">Reset Stok</th>
                                        <th className="px-3 py-2">Slug</th>
                                        <th className="px-3 py-2">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedItems.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="border-b border-[#f2dee2] align-top last:border-b-0"
                                        >
                                            <td className="px-3 py-3">
                                                <p className="font-medium text-[#1d1d1d]">{item.name}</p>
                                                {item.description ? (
                                                    <p className="mt-1 line-clamp-2 text-xs text-neutral-500">{item.description}</p>
                                                ) : null}
                                            </td>
                                            <td className="px-3 py-3 text-neutral-700">{item.category_name ?? 'No category'}</td>
                                            <td className="px-3 py-3 font-medium text-[#1d1d1d]">{currencyFormatter.format(item.price)}</td>
                                            <td className="px-3 py-3">
                                                <Badge className={item.is_available ? 'bg-emerald-600 text-white' : 'bg-neutral-400 text-white'}>
                                                    {item.is_available ? 'Available' : 'Unavailable'}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-3 text-neutral-700">
                                                {item.track_inventory
                                                    ? (item.stock_quantity ?? 0)
                                                    : '-'}
                                            </td>
                                            <td className="px-3 py-3 text-neutral-700">
                                                {formatStockResetPolicy(item)}
                                            </td>
                                            <td className="px-3 py-3 text-neutral-700">{item.slug}</td>
                                            <td className="px-3 py-3">
                                                {canManageMenus ? (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button type="button" size="sm" variant="outline">
                                                                Action
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem
                                                                onClick={() => {
                                                                    setEditingItem(item);
                                                                    setEditCustomizationRows(buildCustomizationRows(item.customization_options));
                                                                }}
                                                            >
                                                                <Pencil className="size-4" />
                                                                Edit
                                                            </DropdownMenuItem>
                                                            <Form
                                                                {...destroyItem.form([item.id])}
                                                                onSubmit={(event) => {
                                                                    if (!confirm(`Hapus item ${item.name}?`)) {
                                                                        event.preventDefault();
                                                                    }
                                                                }}
                                                            >
                                                                {({ processing }) => (
                                                                    <DropdownMenuItem asChild>
                                                                        <button
                                                                            type="submit"
                                                                            disabled={processing}
                                                                            className="w-full text-left text-rose-700"
                                                                        >
                                                                            <Trash2 className="size-4" />
                                                                            Hapus
                                                                        </button>
                                                                    </DropdownMenuItem>
                                                                )}
                                                            </Form>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                ) : null}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                        </>
                    )}

                    {visibleItems.length > 0 && paginatedItems.length > mobileRowPreviewLimit ? (
                        <div className="mt-3 md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowAllItemsMobileRows((previous) => !previous)}
                            >
                                {showAllItemsMobileRows
                                    ? 'Tutup daftar'
                                    : `Lihat ${paginatedItems.length - mobileRowPreviewLimit} data lainnya`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleItems.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Halaman {currentItemPage} dari {itemTotalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentItemPage <= 1}
                                    onClick={() => setItemPage((previous) => Math.max(1, previous - 1))}
                                >
                                    Prev
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentItemPage >= itemTotalPages}
                                    onClick={() => setItemPage((previous) => Math.min(itemTotalPages, previous + 1))}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <Dialog
                    open={editingCategory !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setEditingCategory(null);
                        }
                    }}
                >
                    <DialogContent className="border-[#efd3d8] bg-white sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Edit Kategori</DialogTitle>
                            <DialogDescription>
                                Ubah data kategori langsung dari popup.
                            </DialogDescription>
                        </DialogHeader>

                        {editingCategory ? (
                            <Form
                                {...updateCategory.form([editingCategory.id])}
                                className="grid gap-4"
                                onSuccess={() => setEditingCategory(null)}
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <input type="hidden" name="branch_id" value={editingCategory.branch_id} />

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_category_name">Nama kategori</Label>
                                            <Input
                                                id="edit_category_name"
                                                name="name"
                                                defaultValue={editingCategory.name}
                                                required
                                            />
                                            <InputError message={errors.name} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_category_sort">Urutan</Label>
                                            <Input
                                                id="edit_category_sort"
                                                type="number"
                                                name="sort_order"
                                                min={0}
                                                defaultValue={editingCategory.sort_order}
                                            />
                                            <InputError message={errors.sort_order} />
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <input type="hidden" name="is_active" value="0" />
                                            <input
                                                id="edit_category_active"
                                                name="is_active"
                                                value="1"
                                                type="checkbox"
                                                defaultChecked={editingCategory.is_active}
                                                className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                            />
                                            <Label htmlFor="edit_category_active">Aktif</Label>
                                        </div>

                                        <div className="flex justify-end gap-2">
                                            <Button type="button" variant="outline" onClick={() => setEditingCategory(null)}>
                                                Batal
                                            </Button>
                                            <Button
                                                type="submit"
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={processing}
                                            >
                                                {processing ? 'Menyimpan...' : 'Simpan perubahan'}
                                            </Button>
                                        </div>

                                        <InputError message={errors.branch_id} />
                                    </>
                                )}
                            </Form>
                        ) : null}
                    </DialogContent>
                </Dialog>

                <Dialog
                    open={editingItem !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setEditingItem(null);
                            setEditCustomizationRows([{ id: 1, label: '', values: '' }]);
                        }
                    }}
                >
                    <DialogContent className="border-[#efd3d8] bg-white sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>Edit Item Menu</DialogTitle>
                            <DialogDescription>
                                Update detail item menu melalui popup.
                            </DialogDescription>
                        </DialogHeader>

                        {editingItem ? (
                            <Form
                                {...updateItem.form([editingItem.id])}
                                encType="multipart/form-data"
                                className="grid gap-4"
                                onSuccess={() => setEditingItem(null)}
                            >
                                {({ processing, errors }) => {
                                    const categoryOptions = categories.filter(
                                        (category) => category.branch_id === editingItem.branch_id,
                                    );

                                    return (
                                        <>
                                            <input type="hidden" name="branch_id" value={editingItem.branch_id} />

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_category_id">Kategori</Label>
                                                <select
                                                    id="edit_item_category_id"
                                                    name="menu_category_id"
                                                    defaultValue={editingItem.menu_category_id}
                                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                    required
                                                >
                                                    {categoryOptions.map((category) => (
                                                        <option key={category.id} value={category.id}>
                                                            {category.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.menu_category_id} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_name">Nama item</Label>
                                                <Input id="edit_item_name" name="name" defaultValue={editingItem.name} required />
                                                <InputError message={errors.name} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_price">Harga</Label>
                                                <input
                                                    type="hidden"
                                                    name="price"
                                                    value={normalizePriceInput(editPriceDisplay)}
                                                />
                                                <Input
                                                    id="edit_item_price"
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={editPriceDisplay}
                                                    onChange={(event) => setEditPriceDisplay(formatPriceInput(event.target.value))}
                                                    placeholder="35.000"
                                                    required
                                                />
                                                <InputError message={errors.price} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_description">Deskripsi</Label>
                                                <textarea
                                                    id="edit_item_description"
                                                    name="description"
                                                    defaultValue={editingItem.description ?? ''}
                                                    rows={2}
                                                    className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                />
                                                <InputError message={errors.description} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_customization_options">
                                                    Opsi dinamis (mudah diisi)
                                                </Label>
                                                <input
                                                    type="hidden"
                                                    name="customization_options"
                                                    value={serializeCustomizationRows(editCustomizationRows)}
                                                />
                                                <div className="space-y-2">
                                                    {editCustomizationRows.map((row) => (
                                                        <div key={row.id} className="grid gap-2 rounded-lg border border-[#f1d9dd] p-3 md:grid-cols-[1fr_1.3fr_auto]">
                                                            <Input
                                                                value={row.label}
                                                                onChange={(event) => {
                                                                    setEditCustomizationRows((previous) =>
                                                                        previous.map((item) =>
                                                                            item.id === row.id ? { ...item, label: event.target.value } : item,
                                                                        ),
                                                                    );
                                                                }}
                                                                placeholder="Label (contoh: Pedas)"
                                                            />
                                                            <Input
                                                                value={row.values}
                                                                onChange={(event) => {
                                                                    setEditCustomizationRows((previous) =>
                                                                        previous.map((item) =>
                                                                            item.id === row.id ? { ...item, values: event.target.value } : item,
                                                                        ),
                                                                    );
                                                                }}
                                                                placeholder="Nilai dipisah koma (contoh: 1,2,3,4)"
                                                            />
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                onClick={() => {
                                                                    setEditCustomizationRows((previous) => {
                                                                        if (previous.length === 1) {
                                                                            return [{ ...previous[0], label: '', values: '' }];
                                                                        }

                                                                        return previous.filter((item) => item.id !== row.id);
                                                                    });
                                                                }}
                                                            >
                                                                Hapus
                                                            </Button>
                                                        </div>
                                                    ))}
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setEditCustomizationRows((previous) => [
                                                            ...previous,
                                                            {
                                                                id: (previous.at(-1)?.id ?? 0) + 1,
                                                                label: '',
                                                                values: '',
                                                            },
                                                        ]);
                                                    }}
                                                >
                                                    Tambah Opsi
                                                </Button>
                                                <p className="text-xs text-neutral-500">
                                                    Isi label dan nilai tanpa format rumit.
                                                </p>
                                                <InputError message={errors.customization_options} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_image">Upload gambar baru</Label>
                                                <Input
                                                    id="edit_item_image"
                                                    name="image"
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp"
                                                />
                                                {editingItem.image_url ? (
                                                    <a
                                                        href={editingItem.image_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-xs font-medium text-[#8f1e31] hover:text-[#b11226]"
                                                    >
                                                        Lihat gambar saat ini
                                                    </a>
                                                ) : (
                                                    <p className="text-xs text-neutral-500">Belum ada gambar.</p>
                                                )}
                                                <InputError message={errors.image} />
                                            </div>

                                            <div className="grid gap-2">
                                                <div className="flex flex-wrap items-center gap-3">
                                                    <input type="hidden" name="is_available" value="0" />
                                                    <input
                                                        id="edit_item_is_available"
                                                        name="is_available"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked={editingItem.is_available}
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label htmlFor="edit_item_is_available">Item tersedia</Label>

                                                    <input type="hidden" name="track_inventory" value="0" />
                                                    <input
                                                        id="edit_item_track_inventory"
                                                        name="track_inventory"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked={editingItem.track_inventory}
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label htmlFor="edit_item_track_inventory">Track inventory</Label>
                                                </div>

                                                <div className="grid gap-2 md:max-w-[280px]">
                                                    <Label htmlFor="edit_item_stock_quantity">Stock quantity</Label>
                                                    <Input
                                                        id="edit_item_stock_quantity"
                                                        type="number"
                                                        min={0}
                                                        name="stock_quantity"
                                                        defaultValue={editingItem.stock_quantity ?? ''}
                                                    />
                                                    <InputError message={errors.stock_quantity} />
                                                </div>

                                                <div className="grid gap-2 md:grid-cols-2">
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="edit_item_stock_reset_frequency">
                                                            Reset stok
                                                        </Label>
                                                        <select
                                                            id="edit_item_stock_reset_frequency"
                                                            name="stock_reset_frequency"
                                                            defaultValue={editingItem.stock_reset_frequency ?? ''}
                                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        >
                                                            <option value="">Tidak otomatis</option>
                                                            <option value="daily">Daily</option>
                                                            <option value="weekly">Weekly</option>
                                                            <option value="monthly">Monthly</option>
                                                        </select>
                                                        <InputError message={errors.stock_reset_frequency} />
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="edit_item_stock_reset_quantity">
                                                            Qty reset
                                                        </Label>
                                                        <Input
                                                            id="edit_item_stock_reset_quantity"
                                                            type="number"
                                                            min={0}
                                                            name="stock_reset_quantity"
                                                            defaultValue={editingItem.stock_reset_quantity ?? ''}
                                                        />
                                                        <InputError message={errors.stock_reset_quantity} />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex justify-end gap-2">
                                                <Button type="button" variant="outline" onClick={() => setEditingItem(null)}>
                                                    Batal
                                                </Button>
                                                <Button
                                                    type="submit"
                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                    disabled={processing}
                                                >
                                                    {processing ? 'Menyimpan...' : 'Simpan perubahan'}
                                                </Button>
                                            </div>

                                            <InputError message={errors.branch_id} />
                                        </>
                                    );
                                }}
                            </Form>
                        ) : null}
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}

MenuIndex.layout = (props: object) => ({
    breadcrumbs: [
        {
            title: 'Menu Management',
            href: menuIndex(),
        },
    ],
});