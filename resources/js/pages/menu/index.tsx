import { Form, Head, usePage } from '@inertiajs/react';
import { Layers3, Plus, Tag, Trash2 } from 'lucide-react';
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

export default function MenuIndex({
    branches,
    selectedBranchId,
    categories,
    items,
    metrics,
    canManageMenus,
}: Props) {
    const { currentTeam } = usePage().props;

    if (!currentTeam) {
        return null;
    }

    const activeBranchId = selectedBranchId ?? branches[0]?.id ?? null;
    const categoriesForActiveBranch = categories.filter(
        (category) => category.branch_id === activeBranchId,
    );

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

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Filter Cabang
                        </h2>
                    </div>

                    <Form
                        {...menuIndex.form(currentTeam.slug)}
                        className="flex flex-wrap items-end gap-3"
                    >
                        {({ processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="branch_id">Cabang</Label>
                                    <select
                                        id="branch_id"
                                        name="branch_id"
                                        defaultValue={activeBranchId ?? ''}
                                        className="h-10 min-w-[240px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        {branches.map((branch) => (
                                            <option key={branch.id} value={branch.id}>
                                                {branch.name}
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

                {canManageMenus ? (
                    <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    Tambah Data Menu
                                </h2>
                                <p className="text-sm text-neutral-600">
                                    Form tambah kategori dan item kini memakai popup modal.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                            <Layers3 className="size-4" />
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
                                            {...storeCategory.form(currentTeam.slug)}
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
                                            {...storeItem.form(currentTeam.slug)}
                                            resetOnSuccess={[
                                                'name',
                                                'description',
                                                'price',
                                                'image_url',
                                                'stock_quantity',
                                            ]}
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
                                                        <Input
                                                            id="create_item_price"
                                                            type="number"
                                                            step="0.01"
                                                            min={0}
                                                            name="price"
                                                            placeholder="35000"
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
                                                        <Label htmlFor="create_item_image_url">URL gambar</Label>
                                                        <Input
                                                            id="create_item_image_url"
                                                            name="image_url"
                                                            type="url"
                                                            placeholder="https://..."
                                                        />
                                                        <InputError message={errors.image_url} />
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
                            </div>
                        </div>

                        <p className="mt-3 text-xs text-neutral-500">
                            Cabang aktif: {branches.find((branch) => branch.id === activeBranchId)?.name ?? 'Belum ada cabang'}.
                        </p>
                    </section>
                ) : null}

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                            <Layers3 className="size-4" />
                        </div>
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Daftar Kategori
                        </h2>
                    </div>

                    <div className="space-y-3">
                        {categories.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                                Belum ada kategori menu pada cabang ini.
                            </p>
                        ) : null}

                        {categories.map((category) => (
                            <div
                                key={category.id}
                                className="rounded-xl border border-[#efd3d8] bg-[#fffcfc] p-4"
                            >
                                <Form
                                    {...updateCategory.form([currentTeam.slug, category.id])}
                                    className="grid gap-3 md:grid-cols-2"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <input
                                                type="hidden"
                                                name="branch_id"
                                                value={category.branch_id}
                                            />

                                            <div className="grid gap-2">
                                                <Label htmlFor={`category-name-${category.id}`}>
                                                    Nama kategori
                                                </Label>
                                                <Input
                                                    id={`category-name-${category.id}`}
                                                    name="name"
                                                    defaultValue={category.name}
                                                    required
                                                />
                                                <InputError message={errors.name} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`category-sort-${category.id}`}>
                                                    Urutan
                                                </Label>
                                                <Input
                                                    id={`category-sort-${category.id}`}
                                                    type="number"
                                                    name="sort_order"
                                                    min={0}
                                                    defaultValue={category.sort_order}
                                                />
                                                <InputError message={errors.sort_order} />
                                            </div>

                                            <div className="flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="hidden"
                                                        name="is_active"
                                                        value="0"
                                                    />
                                                    <input
                                                        id={`category-active-${category.id}`}
                                                        name="is_active"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked={category.is_active}
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label htmlFor={`category-active-${category.id}`}>
                                                        Aktif
                                                    </Label>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <Badge className="bg-[#b11226] text-white">
                                                        {category.items_count} item
                                                    </Badge>
                                                    {canManageMenus ? (
                                                        <Button
                                                            type="submit"
                                                            size="sm"
                                                            className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                            disabled={processing}
                                                        >
                                                            Simpan
                                                        </Button>
                                                    ) : null}
                                                </div>
                                            </div>

                                            <InputError message={errors.branch_id} />
                                        </>
                                    )}
                                </Form>

                                {canManageMenus ? (
                                    <Form
                                        {...destroyCategory.form([
                                            currentTeam.slug,
                                            category.id,
                                        ])}
                                        className="mt-3"
                                        onSubmit={(event) => {
                                            if (
                                                !confirm(
                                                    `Hapus kategori ${category.name}?`,
                                                )
                                            ) {
                                                event.preventDefault();
                                            }
                                        }}
                                    >
                                        {({ processing }) => (
                                            <Button
                                                type="submit"
                                                variant="outline"
                                                size="sm"
                                                disabled={processing}
                                                className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                            >
                                                <Trash2 className="size-4" />
                                                Hapus kategori
                                            </Button>
                                        )}
                                    </Form>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                            <Tag className="size-4" />
                        </div>
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Daftar Item Menu
                        </h2>
                    </div>

                    <div className="space-y-3">
                        {items.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                                Belum ada item menu pada cabang ini.
                            </p>
                        ) : null}

                        {items.map((item) => {
                            const categoryOptions = categories.filter(
                                (category) => category.branch_id === item.branch_id,
                            );

                            return (
                                <div
                                    key={item.id}
                                    className="rounded-xl border border-[#efd3d8] bg-[#fffcfc] p-4"
                                >
                                    <Form
                                        {...updateItem.form([currentTeam.slug, item.id])}
                                        className="grid gap-3 md:grid-cols-2"
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <input
                                                    type="hidden"
                                                    name="branch_id"
                                                    value={item.branch_id}
                                                />

                                                <div className="grid gap-2">
                                                    <Label htmlFor={`item-category-${item.id}`}>
                                                        Kategori
                                                    </Label>
                                                    <select
                                                        id={`item-category-${item.id}`}
                                                        name="menu_category_id"
                                                        defaultValue={item.menu_category_id}
                                                        className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        required
                                                    >
                                                        {categoryOptions.map((category) => (
                                                            <option
                                                                key={category.id}
                                                                value={category.id}
                                                            >
                                                                {category.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <InputError message={errors.menu_category_id} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor={`item-name-${item.id}`}>
                                                        Nama item
                                                    </Label>
                                                    <Input
                                                        id={`item-name-${item.id}`}
                                                        name="name"
                                                        defaultValue={item.name}
                                                        required
                                                    />
                                                    <InputError message={errors.name} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor={`item-price-${item.id}`}>
                                                        Harga
                                                    </Label>
                                                    <Input
                                                        id={`item-price-${item.id}`}
                                                        type="number"
                                                        step="0.01"
                                                        min={0}
                                                        name="price"
                                                        defaultValue={item.price}
                                                        required
                                                    />
                                                    <InputError message={errors.price} />
                                                </div>

                                                <div className="grid gap-2 md:col-span-2">
                                                    <Label htmlFor={`item-description-${item.id}`}>
                                                        Deskripsi
                                                    </Label>
                                                    <textarea
                                                        id={`item-description-${item.id}`}
                                                        name="description"
                                                        defaultValue={item.description ?? ''}
                                                        rows={2}
                                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                    />
                                                    <InputError message={errors.description} />
                                                </div>

                                                <div className="grid gap-2 md:col-span-2">
                                                    <Label htmlFor={`item-image-url-${item.id}`}>
                                                        URL gambar
                                                    </Label>
                                                    <Input
                                                        id={`item-image-url-${item.id}`}
                                                        name="image_url"
                                                        type="url"
                                                        defaultValue={item.image_url ?? ''}
                                                    />
                                                    <InputError message={errors.image_url} />
                                                </div>

                                                <div className="md:col-span-2 grid gap-2">
                                                    <div className="flex flex-wrap items-center gap-3">
                                                        <input
                                                            type="hidden"
                                                            name="is_available"
                                                            value="0"
                                                        />
                                                        <input
                                                            id={`item-available-${item.id}`}
                                                            name="is_available"
                                                            value="1"
                                                            type="checkbox"
                                                            defaultChecked={item.is_available}
                                                            className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                        />
                                                        <Label htmlFor={`item-available-${item.id}`}>
                                                            Item tersedia
                                                        </Label>

                                                        <input
                                                            type="hidden"
                                                            name="track_inventory"
                                                            value="0"
                                                        />
                                                        <input
                                                            id={`item-track-${item.id}`}
                                                            name="track_inventory"
                                                            value="1"
                                                            type="checkbox"
                                                            defaultChecked={item.track_inventory}
                                                            className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                        />
                                                        <Label htmlFor={`item-track-${item.id}`}>
                                                            Track inventory
                                                        </Label>
                                                    </div>

                                                    <div className="grid gap-2 md:max-w-[280px]">
                                                        <Label htmlFor={`item-stock-${item.id}`}>
                                                            Stock quantity
                                                        </Label>
                                                        <Input
                                                            id={`item-stock-${item.id}`}
                                                            type="number"
                                                            min={0}
                                                            name="stock_quantity"
                                                            defaultValue={
                                                                item.stock_quantity ?? ''
                                                            }
                                                        />
                                                        <InputError message={errors.stock_quantity} />
                                                    </div>
                                                </div>

                                                <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Badge className="bg-[#b11226] text-white">
                                                            {item.category_name ?? 'No category'}
                                                        </Badge>
                                                        <span className="text-xs text-neutral-600">
                                                            {currencyFormatter.format(
                                                                item.price,
                                                            )}
                                                        </span>
                                                        <span className="rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs text-neutral-600">
                                                            {item.slug}
                                                        </span>
                                                    </div>

                                                    {canManageMenus ? (
                                                        <Button
                                                            type="submit"
                                                            size="sm"
                                                            className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                            disabled={processing}
                                                        >
                                                            Simpan
                                                        </Button>
                                                    ) : null}
                                                </div>

                                                <InputError message={errors.branch_id} />
                                            </>
                                        )}
                                    </Form>

                                    {canManageMenus ? (
                                        <Form
                                            {...destroyItem.form([
                                                currentTeam.slug,
                                                item.id,
                                            ])}
                                            className="mt-3"
                                            onSubmit={(event) => {
                                                if (
                                                    !confirm(`Hapus item ${item.name}?`)
                                                ) {
                                                    event.preventDefault();
                                                }
                                            }}
                                        >
                                            {({ processing }) => (
                                                <Button
                                                    type="submit"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={processing}
                                                    className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                                >
                                                    <Trash2 className="size-4" />
                                                    Hapus item
                                                </Button>
                                            )}
                                        </Form>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                </section>
            </div>
        </>
    );
}

MenuIndex.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Menu Management',
            href: props.currentTeam ? menuIndex(props.currentTeam.slug) : '/',
        },
    ],
});