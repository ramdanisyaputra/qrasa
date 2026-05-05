import { Form, Head, usePage } from '@inertiajs/react';
import { ChevronDown, Layers3, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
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

const emptyCustomizationRows = (): CustomizationRow[] => [
    { id: 1, label: '', values: '' },
];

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
    const [createItemDialogOpen, setCreateItemDialogOpen] = useState(false);
    const [createCustomizationModalOpen, setCreateCustomizationModalOpen] = useState(false);
    const [createPriceDisplay, setCreatePriceDisplay] = useState('');
    const [editPriceDisplay, setEditPriceDisplay] = useState('');
    const [createCustomizationRows, setCreateCustomizationRows] = useState<CustomizationRow[]>(emptyCustomizationRows);
    const [editCustomizationRows, setEditCustomizationRows] = useState<CustomizationRow[]>(emptyCustomizationRows);

    const resetCreateItemDraft = () => {
        setCreatePriceDisplay('');
        setCreateCustomizationRows(emptyCustomizationRows());
        setCreateCustomizationModalOpen(false);
    };

    const handleCreateItemDialogOpenChange = (open: boolean) => {
        setCreateItemDialogOpen(open);

        if (open) {
            resetCreateItemDraft();

            return;
        }

        setCreateCustomizationModalOpen(false);
    };

    const openItemEditor = (item: MenuItemData) => {
        setEditingItem(item);
        setEditPriceDisplay(priceInputFormatter.format(Math.round(item.price)));
        setEditCustomizationRows(buildCustomizationRows(item.customization_options));
    };

    const closeItemEditor = () => {
        setEditingItem(null);
        setEditPriceDisplay('');
        setEditCustomizationRows(emptyCustomizationRows());
    };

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
                        description="Manage menu categories and items for each branch from one place."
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
                            Categories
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
                                Category List
                            </h2>
                        </div>

                        {canManageMenus ? (
                            <Dialog
                                open={createItemDialogOpen}
                                onOpenChange={handleCreateItemDialogOpenChange}
                            >
                                <DialogTrigger asChild>
                                    <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                        <Plus className="size-4" />
                                        Add Category
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                                    <DialogHeader>
                                        <DialogTitle>Add Category</DialogTitle>
                                        <DialogDescription>
                                            The category will be created in the active branch.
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
                                                        Category name
                                                    </Label>
                                                    <Input
                                                        id="create_category_name"
                                                        name="name"
                                                        placeholder="Example: Minuman"
                                                        required
                                                    />
                                                    <InputError message={errors.name} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_category_sort_order">
                                                        Display order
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
                                                        Active when created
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
                                                    {processing ? 'Saving...' : 'Save Category'}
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
                            <Label htmlFor="category_search">Search</Label>
                            <Input
                                id="category_search"
                                value={categorySearch}
                                onChange={(event) => {
                                    setCategorySearch(event.target.value);
                                    setCategoryPage(1);
                                }}
                                placeholder="Search category name or slug..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="category_rows">Show</Label>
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
                        Showing {paginatedCategories.length} of {visibleCategories.length} records.
                    </p>

                    {visibleCategories.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            No menu categories in this branch.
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
                                                <p className="text-neutral-500">Sort order</p>
                                                <p className="font-medium text-[#1d1d1d]">{category.sort_order}</p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Item count</p>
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
                                                                if (!confirm(`Delete category ${category.name}?`)) {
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
                                                                        Delete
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
                                        <th className="px-3 py-2">Name</th>
                                        <th className="px-3 py-2">Slug</th>
                                        <th className="px-3 py-2">Sort order</th>
                                        <th className="px-3 py-2">Item Count</th>
                                        <th className="px-3 py-2">Status</th>
                                        <th className="px-3 py-2">Actions</th>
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
                                                                    if (!confirm(`Delete category ${category.name}?`)) {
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
                                                                            Delete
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
                                    ? 'Close list'
                                    : `Show ${paginatedCategories.length - mobileRowPreviewLimit} more records`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleCategories.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Page {currentCategoryPage} of {categoryTotalPages}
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
                                Menu Item List
                            </h2>
                        </div>

                        {canManageMenus ? (
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button variant="outline">
                                        <Plus className="size-4" />
                                        Add Item
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-2xl">
                                    <DialogHeader>
                                        <DialogTitle>Add Menu Item</DialogTitle>
                                        <DialogDescription>
                                            New menu items are added to the active branch.
                                        </DialogDescription>
                                    </DialogHeader>

                                    {categoriesForActiveBranch.length === 0 ? (
                                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                                            Create at least one category in the active branch before adding menu items.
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
                                        onSuccess={resetCreateItemDraft}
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
                                                        Category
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
                                                    <Label htmlFor="create_item_name">Item name</Label>
                                                    <Input
                                                        id="create_item_name"
                                                        name="name"
                                                        placeholder="Example: Nasi Goreng Spesial"
                                                        required
                                                    />
                                                    <InputError message={errors.name} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_price">Price</Label>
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
                                                        Description
                                                    </Label>
                                                    <textarea
                                                        id="create_item_description"
                                                        name="description"
                                                        rows={2}
                                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        placeholder="Optional"
                                                    />
                                                    <InputError message={errors.description} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label>Customization options</Label>
                                                    <input
                                                        type="hidden"
                                                        name="customization_options"
                                                        value={serializeCustomizationRows(createCustomizationRows)}
                                                    />
                                                    <div className="rounded-lg border border-[#f1d9dd] bg-[#fff8f9] px-4 py-3 text-sm text-neutral-600">
                                                        {createCustomizationRows.some((row) => row.label.trim() || row.values.trim())
                                                            ? `${createCustomizationRows.filter((row) => row.label.trim() || row.values.trim()).length} option groups configured.`
                                                            : 'No customization options.'}
                                                    </div>
                                                    <Dialog
                                                        open={createCustomizationModalOpen}
                                                        onOpenChange={setCreateCustomizationModalOpen}
                                                    >
                                                        <DialogTrigger asChild>
                                                            <Button type="button" variant="outline" className="justify-start">
                                                                Configure Options
                                                            </Button>
                                                        </DialogTrigger>
                                                        <DialogContent className="border-[#efd3d8] bg-white sm:max-w-2xl">
                                                            <DialogHeader>
                                                                <DialogTitle>Customization Options</DialogTitle>
                                                                <DialogDescription>
                                                                    Add option labels and comma-separated values in this dialog.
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
                                                                            placeholder="Label (example: Pedas)"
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
                                                                            placeholder="Values separated by commas (example: mild,medium,hot)"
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
                                                                            Delete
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
                                                                    Add Option
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                                    onClick={() => setCreateCustomizationModalOpen(false)}
                                                                >
                                                                    Done
                                                                </Button>
                                                            </div>

                                                            <p className="text-xs text-neutral-500">
                                                                Save these option details before saving the item.
                                                            </p>
                                                            <InputError message={errors.customization_options} />
                                                        </DialogContent>
                                                    </Dialog>
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="create_item_image">Upload image</Label>
                                                    <Input
                                                        id="create_item_image"
                                                        name="image"
                                                        type="file"
                                                        accept="image/png,image/jpeg,image/webp"
                                                    />
                                                    <p className="text-xs text-neutral-500">
                                                        JPG, PNG, or WEBP. Maximum 2MB.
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
                                                            Item available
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
                                                        Starting stock (when tracking is active)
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
                                                            Reset stock
                                                        </Label>
                                                        <select
                                                            id="create_item_stock_reset_frequency"
                                                            name="stock_reset_frequency"
                                                            defaultValue=""
                                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        >
                                                            <option value="">No automatic reset</option>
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
                                                    {processing ? 'Saving...' : 'Save Item'}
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
                            <Label htmlFor="item_search">Search</Label>
                            <Input
                                id="item_search"
                                value={itemSearch}
                                onChange={(event) => {
                                    setItemSearch(event.target.value);
                                    setItemPage(1);
                                }}
                                placeholder="Search item, category, or slug..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                            <Label htmlFor="item_rows">Show</Label>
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
                        Showing {paginatedItems.length} of {visibleItems.length} records.
                    </p>

                    {visibleItems.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            No menu items in this branch.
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
                                                <p className="text-neutral-500">Price</p>
                                                <p className="font-medium text-[#1d1d1d]">{currencyFormatter.format(item.price)}</p>
                                            </div>
                                            <div className="rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2">
                                                <p className="text-neutral-500">Stock</p>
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
                                                            onClick={() => openItemEditor(item)}
                                                        >
                                                            <Pencil className="size-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <Form
                                                            {...destroyItem.form([item.id])}
                                                            onSubmit={(event) => {
                                                                if (!confirm(`Delete item ${item.name}?`)) {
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
                                                                        Delete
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
                                        <th className="px-3 py-2">Name</th>
                                        <th className="px-3 py-2">Category</th>
                                        <th className="px-3 py-2">Price</th>
                                        <th className="px-3 py-2">Availability</th>
                                        <th className="px-3 py-2">Stock</th>
                                        <th className="px-3 py-2">Reset Stock</th>
                                        <th className="px-3 py-2">Slug</th>
                                        <th className="px-3 py-2">Actions</th>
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
                                                                onClick={() => openItemEditor(item)}
                                                            >
                                                                <Pencil className="size-4" />
                                                                Edit
                                                            </DropdownMenuItem>
                                                            <Form
                                                                {...destroyItem.form([item.id])}
                                                                onSubmit={(event) => {
                                                                    if (!confirm(`Delete item ${item.name}?`)) {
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
                                                                            Delete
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
                                    ? 'Close list'
                                    : `Show ${paginatedItems.length - mobileRowPreviewLimit} more records`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleItems.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Page {currentItemPage} of {itemTotalPages}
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
                            <DialogTitle>Edit Category</DialogTitle>
                            <DialogDescription>
                                Update category data directly from this dialog.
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
                                            <Label htmlFor="edit_category_name">Category name</Label>
                                            <Input
                                                id="edit_category_name"
                                                name="name"
                                                defaultValue={editingCategory.name}
                                                required
                                            />
                                            <InputError message={errors.name} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_category_sort">Sort order</Label>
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
                                            <Label htmlFor="edit_category_active">Active</Label>
                                        </div>

                                        <div className="flex justify-end gap-2">
                                            <Button type="button" variant="outline" onClick={() => setEditingCategory(null)}>
                                                Cancel
                                            </Button>
                                            <Button
                                                type="submit"
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={processing}
                                            >
                                                {processing ? 'Saving...' : 'Save Changes'}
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
                            closeItemEditor();
                        }
                    }}
                >
                    <DialogContent className="border-[#efd3d8] bg-white sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>Edit Menu Item</DialogTitle>
                            <DialogDescription>
                                Update menu item details in this dialog.
                            </DialogDescription>
                        </DialogHeader>

                        {editingItem ? (
                            <Form
                                {...updateItem.form([editingItem.id])}
                                encType="multipart/form-data"
                                className="grid gap-4"
                                onSuccess={closeItemEditor}
                            >
                                {({ processing, errors }) => {
                                    const categoryOptions = categories.filter(
                                        (category) => category.branch_id === editingItem.branch_id,
                                    );

                                    return (
                                        <>
                                            <input type="hidden" name="branch_id" value={editingItem.branch_id} />

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_category_id">Category</Label>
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
                                                <Label htmlFor="edit_item_name">Item name</Label>
                                                <Input id="edit_item_name" name="name" defaultValue={editingItem.name} required />
                                                <InputError message={errors.name} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_price">Price</Label>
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
                                                <Label htmlFor="edit_item_description">Description</Label>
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
                                                    Customization options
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
                                                                placeholder="Label (example: Pedas)"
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
                                                                placeholder="Values separated by commas (example: mild,medium,hot)"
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
                                                                Delete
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
                                                    Add Option
                                                </Button>
                                                <p className="text-xs text-neutral-500">
                                                    Enter simple labels and values without a complex format.
                                                </p>
                                                <InputError message={errors.customization_options} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_item_image">Upload new image</Label>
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
                                                        View current image
                                                    </a>
                                                ) : (
                                                    <p className="text-xs text-neutral-500">No image.</p>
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
                                                    <Label htmlFor="edit_item_is_available">Item available</Label>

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
                                                            Reset stock
                                                        </Label>
                                                        <select
                                                            id="edit_item_stock_reset_frequency"
                                                            name="stock_reset_frequency"
                                                            defaultValue={editingItem.stock_reset_frequency ?? ''}
                                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        >
                                                            <option value="">No automatic reset</option>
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
                                                <Button type="button" variant="outline" onClick={closeItemEditor}>
                                                    Cancel
                                                </Button>
                                                <Button
                                                    type="submit"
                                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                    disabled={processing}
                                                >
                                                    {processing ? 'Saving...' : 'Save Changes'}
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

MenuIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Menu Management',
            href: menuIndex(),
        },
    ],
});
