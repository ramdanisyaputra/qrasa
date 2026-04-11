import { Form, Head } from '@inertiajs/react';
import { Minus, Plus } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import InputError from '@/components/input-error';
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
import { store as storeQrOrder } from '@/routes/qr-orders';

type MenuItem = {
    id: number;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    track_inventory: boolean;
    stock_quantity: number | null;
    customization_options: Array<{
        label: string;
        values: string[];
    }>;
};

type MenuCategory = {
    id: number;
    name: string;
    items: MenuItem[];
};

type Props = {
    table: {
        id: number;
        code: string;
        qr_token: string;
    };
    branch: {
        id: number;
        name: string;
        address: string | null;
    };
    categories: MenuCategory[];
};

type CartLine = {
    cart_key: string;
    menu_item_id: number;
    name: string;
    unit_price: number;
    quantity: number;
    notes: string;
    customization_options: Array<{
        label: string;
        values: string[];
    }>;
    selected_options: Record<string, string>;
};

type DisplayMenuItem = MenuItem & {
    category_id: number;
    category_name: string;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const resolveImageUrl = (value: string | null): string | null => {
    if (!value) {
        return null;
    }

    if (
        value.startsWith('http://') ||
        value.startsWith('https://') ||
        value.startsWith('/') ||
        value.startsWith('data:')
    ) {
        return value;
    }

    return `/storage/${value.replace(/^storage\//, '').replace(/^\/+/, '')}`;
};

const getDefaultSelectedOptions = (menuItem: MenuItem): Record<string, string> =>
    Object.fromEntries(
        menuItem.customization_options
            .filter((option) => option.values.length > 0)
            .map((option) => [option.label, option.values[0]]),
    );

const serializeSelectedOptions = (selectedOptions: Record<string, string>): string =>
    Object.entries(selectedOptions)
        .sort(([leftLabel], [rightLabel]) => leftLabel.localeCompare(rightLabel, 'id-ID'))
        .map(([label, value]) => `${label}=${value}`)
        .join('|');

const buildCartKey = (menuItemId: number, selectedOptions: Record<string, string>): string =>
    `${menuItemId}:${serializeSelectedOptions(selectedOptions)}`;

const readGuestProfile = (token: string): { name: string; phone: string } | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    const storageKey = `qr_guest_profile:${token}`;
    const rawValue = window.localStorage.getItem(storageKey);

    if (!rawValue) {
        return null;
    }

    try {
        const parsedValue = JSON.parse(rawValue) as { name?: string; phone?: string };
        const parsedName = parsedValue.name?.trim() ?? '';
        const parsedPhone = parsedValue.phone?.trim() ?? '';

        if (parsedName === '' || parsedPhone === '') {
            return null;
        }

        return {
            name: parsedName,
            phone: parsedPhone,
        };
    } catch {
        window.localStorage.removeItem(storageKey);

        return null;
    }
};

export default function QrMenu({ table, branch, categories }: Props) {
    const [customerName, setCustomerName] = useState(() => readGuestProfile(table.qr_token)?.name ?? '');
    const [customerPhone, setCustomerPhone] = useState(() => readGuestProfile(table.qr_token)?.phone ?? '');
    const [orderNotes, setOrderNotes] = useState('');
    const [welcomeName, setWelcomeName] = useState(() => readGuestProfile(table.qr_token)?.name ?? '');
    const [welcomePhone, setWelcomePhone] = useState(() => readGuestProfile(table.qr_token)?.phone ?? '');
    const [hasEnteredGuestInfo, setHasEnteredGuestInfo] = useState(() => readGuestProfile(table.qr_token) !== null);
    const [welcomeError, setWelcomeError] = useState('');
    const [search, setSearch] = useState('');
    const [activeCategoryId, setActiveCategoryId] = useState<'all' | number>('all');
    const [activeItemId, setActiveItemId] = useState<number | null>(null);
    const [activeItemQuantity, setActiveItemQuantity] = useState(1);
    const [activeItemNotes, setActiveItemNotes] = useState('');
    const [activeItemSelectedOptions, setActiveItemSelectedOptions] = useState<Record<string, string>>({});
    const [cartDialogOpen, setCartDialogOpen] = useState(false);
    const [cart, setCart] = useState<Record<string, CartLine>>({});

    const allMenuItems = useMemo<DisplayMenuItem[]>(
        () =>
            categories.flatMap((category) =>
                category.items.map((item) => ({
                    ...item,
                    category_id: category.id,
                    category_name: category.name,
                })),
            ),
        [categories],
    );

    const visibleMenuItems = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return allMenuItems.filter((item) => {
            const matchCategory =
                activeCategoryId === 'all' || item.category_id === activeCategoryId;
            const matchSearch =
                keyword === '' ||
                [item.name, item.description ?? '', item.category_name]
                    .join(' ')
                    .toLowerCase()
                    .includes(keyword);

            return matchCategory && matchSearch;
        });
    }, [activeCategoryId, allMenuItems, search]);

    const activeItem = useMemo(
        () => allMenuItems.find((item) => item.id === activeItemId) ?? null,
        [activeItemId, allMenuItems],
    );

    const cartItems = useMemo(
        () => Object.values(cart).filter((item) => item.quantity > 0),
        [cart],
    );

    const itemQuantities = useMemo(() => {
        return cartItems.reduce<Record<number, number>>((totals, item) => {
            totals[item.menu_item_id] = (totals[item.menu_item_id] ?? 0) + item.quantity;

            return totals;
        }, {});
    }, [cartItems]);

    const subtotal = useMemo(
        () =>
            cartItems.reduce(
                (total, item) => total + item.unit_price * item.quantity,
                0,
            ),
        [cartItems],
    );

    const upsertCartLine = (
        menuItem: MenuItem,
        quantity: number,
        selectedOptions: Record<string, string> = getDefaultSelectedOptions(menuItem),
        notes = '',
    ) => {
        setCart((previousCart) => {
            const nextQuantity = Math.max(0, quantity);
            const cartKey = buildCartKey(menuItem.id, selectedOptions);
            const existing = previousCart[cartKey];

            if (nextQuantity === 0) {
                const nextCart = { ...previousCart };
                delete nextCart[cartKey];

                return nextCart;
            }

            return {
                ...previousCart,
                [cartKey]: {
                    cart_key: cartKey,
                    menu_item_id: menuItem.id,
                    name: menuItem.name,
                    unit_price: menuItem.price,
                    quantity: nextQuantity,
                    notes: notes ?? existing?.notes ?? '',
                    customization_options: menuItem.customization_options,
                    selected_options: selectedOptions,
                },
            };
        });
    };

    const openItemDetail = (menuItem: MenuItem) => {
        const defaultSelectedOptions = getDefaultSelectedOptions(menuItem);

        setActiveItemId(menuItem.id);
        setActiveItemSelectedOptions(defaultSelectedOptions);
        setActiveItemQuantity(1);
        setActiveItemNotes('');
    };

    const commitActiveItemToCart = () => {
        if (!activeItem) {
            return;
        }

        const cartKey = buildCartKey(activeItem.id, activeItemSelectedOptions);
        const existing = cart[cartKey];
        const mergedNotes = activeItemNotes.trim() !== ''
            ? activeItemNotes
            : (existing?.notes ?? '');

        upsertCartLine(
            activeItem,
            (existing?.quantity ?? 0) + activeItemQuantity,
            activeItemSelectedOptions,
            mergedNotes,
        );

        setActiveItemQuantity(1);
        setActiveItemNotes('');
        setActiveItemSelectedOptions(getDefaultSelectedOptions(activeItem));
        setActiveItemId(null);
    };

    const updateCartLineQuantity = (cartKey: string, quantity: number) => {
        setCart((previousCart) => {
            const existing = previousCart[cartKey];

            if (!existing) {
                return previousCart;
            }

            const nextQuantity = Math.max(0, quantity);

            if (nextQuantity === 0) {
                const nextCart = { ...previousCart };
                delete nextCart[cartKey];

                return nextCart;
            }

            return {
                ...previousCart,
                [cartKey]: {
                    ...existing,
                    quantity: nextQuantity,
                },
            };
        });
    };

    const removeCartLine = (cartKey: string) => {
        setCart((previousCart) => {
            const nextCart = { ...previousCart };
            delete nextCart[cartKey];

            return nextCart;
        });
    };

    const submitGuestIdentity = () => {
        const trimmedName = welcomeName.trim();
        const trimmedPhone = welcomePhone.trim();

        if (trimmedName === '' || trimmedPhone === '') {
            setWelcomeError('Nama dan nomor telepon wajib diisi dulu sebelum mulai order.');

            return;
        }

        const storageKey = `qr_guest_profile:${table.qr_token}`;

        window.localStorage.setItem(
            storageKey,
            JSON.stringify({
                name: trimmedName,
                phone: trimmedPhone,
            }),
        );

        setCustomerName(trimmedName);
        setCustomerPhone(trimmedPhone);
        setHasEnteredGuestInfo(true);
        setWelcomeError('');
    };

    const formatSelectedOptions = (item: CartLine): string => {
        return Object.entries(item.selected_options)
            .map(([label, value]) => `${label}: ${value}`)
            .join(' | ');
    };

    const formatItemNotesForSubmit = (item: CartLine): string => {
        const optionParts: string[] = [];

        item.customization_options.forEach((option) => {
            const selectedValue = item.selected_options[option.label];

            if (selectedValue) {
                optionParts.push(`${option.label}: ${selectedValue}`);
            }
        });

        const optionNote = optionParts.join(' | ');

        if (optionNote === '') {
            return item.notes.trim();
        }

        if (item.notes.trim() === '') {
            return optionNote;
        }

        return `${item.notes.trim()} | ${optionNote}`;
    };

    return (
        <>
            <Head title={`Menu QR • ${branch.name}`} />

            <main className="mx-auto min-h-screen w-full max-w-4xl space-y-5 bg-[#fff9fa] p-4 pb-40 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                    <p className="text-xs uppercase tracking-[0.12em] text-[#8f1e31]">
                        QR Ordering
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                        {branch.name}
                    </h1>
                    <p className="mt-1 text-sm text-neutral-600">
                        Meja {table.code}
                        {branch.address ? ` • ${branch.address}` : ''}
                    </p>
                </section>

                {!hasEnteredGuestInfo ? (
                    <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <h2 className="text-xl font-semibold text-[#1d1d1d]">Selamat datang</h2>
                        <p className="mt-1 text-sm text-neutral-600">
                            Isi nama dan nomor telepon dulu supaya kasir mudah mengidentifikasi pesanan Anda.
                        </p>

                        <div className="mt-4 grid gap-3">
                            <div className="grid gap-2">
                                <Label htmlFor="welcome_name">Nama</Label>
                                <Input
                                    id="welcome_name"
                                    value={welcomeName}
                                    onChange={(event) => setWelcomeName(event.target.value)}
                                    placeholder="Contoh: Budi"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="welcome_phone">Nomor telepon</Label>
                                <Input
                                    id="welcome_phone"
                                    value={welcomePhone}
                                    onChange={(event) => setWelcomePhone(event.target.value)}
                                    placeholder="Contoh: 081234567890"
                                />
                            </div>

                            {welcomeError ? <InputError message={welcomeError} /> : null}

                            <Button
                                type="button"
                                className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                onClick={submitGuestIdentity}
                            >
                                Mulai Order
                            </Button>
                        </div>
                    </section>
                ) : null}

                {hasEnteredGuestInfo ? (
                    <>
                        <section className="space-y-4">
                            {categories.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                                    Menu belum tersedia untuk meja ini.
                                </p>
                            ) : null}

                            {categories.length > 0 ? (
                                <>
                                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="menu_search">Cari menu</Label>
                                            <Input
                                                id="menu_search"
                                                value={search}
                                                onChange={(event) => setSearch(event.target.value)}
                                                placeholder="Cari nama menu, kategori, atau deskripsi..."
                                            />
                                        </div>

                                        <div className="mt-3 overflow-x-auto pb-1">
                                            <div className="flex w-max items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveCategoryId('all')}
                                                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                                                        activeCategoryId === 'all'
                                                            ? 'border-[#b11226] bg-[#b11226] text-white'
                                                            : 'border-[#e7c3ca] bg-white text-[#8f1e31]'
                                                    }`}
                                                >
                                                    Semua
                                                </button>

                                                {categories.map((category) => (
                                                    <button
                                                        key={category.id}
                                                        type="button"
                                                        onClick={() => setActiveCategoryId(category.id)}
                                                        className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                                                            activeCategoryId === category.id
                                                                ? 'border-[#b11226] bg-[#b11226] text-white'
                                                                : 'border-[#e7c3ca] bg-white text-[#8f1e31]'
                                                        }`}
                                                    >
                                                        {category.name}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {visibleMenuItems.length === 0 ? (
                                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                                            Tidak ada menu yang cocok dengan filter.
                                        </p>
                                    ) : (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {visibleMenuItems.map((item) => {
                                                const quantity = itemQuantities[item.id] ?? 0;

                                                return (
                                                    <article
                                                        key={item.id}
                                                        className="rounded-xl border border-[#f0dde1] bg-white p-3"
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            {resolveImageUrl(item.image_url) ? (
                                                                <img
                                                                    src={resolveImageUrl(item.image_url) ?? undefined}
                                                                    alt={item.name}
                                                                    className="h-24 w-24 shrink-0 rounded-lg object-cover"
                                                                    loading="lazy"
                                                                    onError={(event) => {
                                                                        event.currentTarget.style.display = 'none';
                                                                    }}
                                                                />
                                                            ) : (
                                                                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg bg-[#fff3f5] text-[11px] text-neutral-500">
                                                                    No Image
                                                                </div>
                                                            )}

                                                            <div className="min-w-0 flex-1 space-y-2">
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div className="min-w-0">
                                                                        <h3 className="truncate font-medium text-[#1d1d1d]">{item.name}</h3>
                                                                        <p className="text-xs text-neutral-500">{item.category_name}</p>
                                                                    </div>
                                                                    <p className="shrink-0 text-sm font-semibold text-[#b11226]">
                                                                        {currencyFormatter.format(item.price)}
                                                                    </p>
                                                                </div>

                                                                {item.description ? (
                                                                    <p className="line-clamp-2 text-sm text-neutral-600">{item.description}</p>
                                                                ) : null}

                                                                <div className="flex items-center justify-between gap-2">
                                                                    {quantity > 0 ? (
                                                                        <p className="text-xs font-medium text-neutral-500">
                                                                            {quantity} di keranjang
                                                                        </p>
                                                                    ) : (
                                                                        <span />
                                                                    )}

                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        onClick={() => openItemDetail(item)}
                                                                    >
                                                                        <Plus className="size-4" />
                                                                        Tambah
                                                                    </Button>
                                                                </div>
                                                            </div>
                                </div>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            ) : null}
                        </section>

                        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#efd3d8] bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
                            <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs text-neutral-500">Keranjang Anda</p>
                                    <p className="text-sm font-semibold text-[#1d1d1d]">
                                        {cartItems.length} varian • {currencyFormatter.format(subtotal)}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                    onClick={() => setCartDialogOpen(true)}
                                >
                                    Kelola Keranjang
                                </Button>
                            </div>
                        </div>

                        <Dialog open={cartDialogOpen} onOpenChange={setCartDialogOpen}>
                            <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-2xl">
                                <DialogHeader>
                                    <DialogTitle>Checkout Pesanan</DialogTitle>
                                    <DialogDescription>
                                        Kelola item di keranjang lalu kirim pesanan.
                                    </DialogDescription>
                                </DialogHeader>

                                <Form {...storeQrOrder.form(table.qr_token)} className="space-y-4">
                                    {({ processing, errors }) => (
                                        <>
                                            <div className="max-h-[260px] space-y-2 overflow-y-auto rounded-lg border border-[#f0dde1] bg-[#fffafb] p-3">
                                                {cartItems.length === 0 ? (
                                                    <p className="text-sm text-neutral-500">Keranjang masih kosong.</p>
                                                ) : (
                                                    cartItems.map((item) => (
                                                        <div key={item.cart_key} className="rounded-lg border border-[#f0dde1] bg-white p-3">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <div>
                                                                    <p className="font-medium text-[#1d1d1d]">{item.name}</p>
                                                                    {formatSelectedOptions(item) ? (
                                                                        <p className="text-xs text-neutral-500">{formatSelectedOptions(item)}</p>
                                                                    ) : null}
                                                                    {item.notes.trim() ? (
                                                                        <p className="text-xs text-neutral-500">Catatan: {item.notes}</p>
                                                                    ) : null}
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="text-xs font-medium text-rose-700 hover:text-rose-800"
                                                                    onClick={() => removeCartLine(item.cart_key)}
                                                                >
                                                                    Hapus
                                                                </button>
                                                            </div>

                                                            <div className="mt-2 flex items-center justify-between">
                                                                <p className="text-sm font-semibold text-[#b11226]">
                                                                    {currencyFormatter.format(item.unit_price * item.quantity)}
                                                                </p>
                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateCartLineQuantity(item.cart_key, item.quantity - 1)}
                                                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                                                    >
                                                                        <Minus className="size-4" />
                                                                    </button>
                                                                    <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1d]">
                                                                        {item.quantity}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateCartLineQuantity(item.cart_key, item.quantity + 1)}
                                                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                                                    >
                                                                        <Plus className="size-4" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="customer_name">Nama customer</Label>
                                                <Input
                                                    id="customer_name"
                                                    name="customer_name"
                                                    value={customerName}
                                                    onChange={(event) => setCustomerName(event.target.value)}
                                                    placeholder="Wajib"
                                                />
                                                <InputError message={errors.customer_name} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="customer_phone">Nomor telepon</Label>
                                                <Input
                                                    id="customer_phone"
                                                    name="customer_phone"
                                                    value={customerPhone}
                                                    onChange={(event) => setCustomerPhone(event.target.value)}
                                                    placeholder="Wajib"
                                                />
                                                <InputError message={errors.customer_phone} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="notes">Catatan pesanan</Label>
                                                <textarea
                                                    id="notes"
                                                    name="notes"
                                                    value={orderNotes}
                                                    onChange={(event) => setOrderNotes(event.target.value)}
                                                    rows={3}
                                                    className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                    placeholder="Opsional"
                                                />
                                                <InputError message={errors.notes} />
                                            </div>

                                            {cartItems.map((item, index) => (
                                                <Fragment key={item.cart_key}>
                                                    <input
                                                        type="hidden"
                                                        name={`items[${index}][menu_item_id]`}
                                                        value={item.menu_item_id}
                                                    />
                                                    <input
                                                        type="hidden"
                                                        name={`items[${index}][quantity]`}
                                                        value={item.quantity}
                                                    />
                                                    <input
                                                        type="hidden"
                                                        name={`items[${index}][notes]`}
                                                        value={formatItemNotesForSubmit(item)}
                                                    />
                                                </Fragment>
                                            ))}

                                            <InputError message={errors.items} />

                                            <div className="rounded-xl border border-[#f0dde1] bg-[#fffafb] px-4 py-3">
                                                <p className="text-sm text-neutral-600">
                                                    {cartItems.length} item dipilih
                                                </p>
                                                <p className="text-lg font-semibold text-[#1d1d1d]">
                                                    {currencyFormatter.format(subtotal)}
                                                </p>
                                            </div>

                                            <Button
                                                type="submit"
                                                className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={
                                                    processing ||
                                                    cartItems.length === 0 ||
                                                    customerName.trim() === '' ||
                                                    customerPhone.trim() === ''
                                                }
                                            >
                                                {processing ? 'Mengirim pesanan...' : 'Kirim Pesanan'}
                                            </Button>

                                            <Button
                                                type="button"
                                                variant="outline"
                                                className="w-full"
                                                onClick={() => setCartDialogOpen(false)}
                                            >
                                                Tutup
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </DialogContent>
                        </Dialog>
                    </>
                ) : null}

                <Dialog
                    open={activeItem !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setActiveItemId(null);
                            setActiveItemQuantity(1);
                            setActiveItemNotes('');

                            if (activeItem) {
                                setActiveItemSelectedOptions(getDefaultSelectedOptions(activeItem));
                            }
                        }
                    }}
                >
                    <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-lg">
                        {activeItem ? (
                            <>
                                <DialogHeader>
                                    <DialogTitle>{activeItem.name}</DialogTitle>
                                    <DialogDescription>{activeItem.category_name}</DialogDescription>
                                </DialogHeader>

                                {resolveImageUrl(activeItem.image_url) ? (
                                    <img
                                        src={resolveImageUrl(activeItem.image_url) ?? undefined}
                                        alt={activeItem.name}
                                        className="h-52 w-full rounded-lg object-cover"
                                        loading="lazy"
                                        onError={(event) => {
                                            event.currentTarget.style.display = 'none';
                                        }}
                                    />
                                ) : null}

                                {activeItem.description ? (
                                    <p className="text-sm text-neutral-600">{activeItem.description}</p>
                                ) : null}

                                <p className="text-sm font-semibold text-[#b11226]">
                                    {currencyFormatter.format(activeItem.price)}
                                </p>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setActiveItemQuantity((previous) => Math.max(1, previous - 1))}
                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                        aria-label={`Kurangi ${activeItem.name}`}
                                    >
                                        <Minus className="size-4" />
                                    </button>
                                    <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1d]">
                                        {activeItemQuantity}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setActiveItemQuantity((previous) => previous + 1)}
                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                        aria-label={`Tambah ${activeItem.name}`}
                                    >
                                        <Plus className="size-4" />
                                    </button>
                                </div>

                                <div className="grid gap-3">
                                    {(activeItem.customization_options ?? [])
                                        .filter((option) => option.values.length > 0)
                                        .map((option, index) => (
                                            <div key={`${activeItem.id}-${option.label}-${index}`} className="grid gap-2">
                                                <Label htmlFor={`qr_item_option_${index}`}>{option.label}</Label>
                                                <select
                                                    id={`qr_item_option_${index}`}
                                                    value={activeItemSelectedOptions[option.label] ?? option.values[0] ?? ''}
                                                    onChange={(event) => {
                                                        setActiveItemSelectedOptions((previous) => ({
                                                            ...previous,
                                                            [option.label]: event.target.value,
                                                        }));
                                                    }}
                                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-2 focus-visible:ring-[#b11226]/20"
                                                >
                                                    {option.values.map((value) => (
                                                        <option key={`${option.label}-${value}`} value={value}>
                                                            {value}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        ))}

                                    <div className="grid gap-2">
                                        <Label htmlFor="qr_item_note">Catatan item</Label>
                                        <Input
                                            id="qr_item_note"
                                            value={activeItemNotes}
                                            onChange={(event) => setActiveItemNotes(event.target.value)}
                                            placeholder="Contoh: tanpa daun bawang"
                                        />
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                    onClick={commitActiveItemToCart}
                                >
                                    Tambah ke Keranjang
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full"
                                    onClick={() => setActiveItemId(null)}
                                >
                                    Tutup
                                </Button>
                            </>
                        ) : null}
                    </DialogContent>
                </Dialog>
            </main>
        </>
    );
}
