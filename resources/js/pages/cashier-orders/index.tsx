import { Head, useForm } from '@inertiajs/react';
import { ChevronDown, ImageIcon, Minus, Plus, ShoppingCart, TicketPercent } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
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
import { resolveBestAutomaticPromoPreview } from '@/lib/promo-preview';
import type { ActivePromoPreview } from '@/lib/promo-preview';
import { index as cashierOrdersIndex, store as cashierOrdersStore } from '@/routes/cashier-orders';

type BranchOption = {
    id: number;
    name: string;
};

type MenuItemOption = {
    id: number;
    name: string;
    category_name: string | null;
    price: number;
    image_url: string | null;
    track_inventory: boolean;
    stock_quantity: number | null;
    customization_options: Array<{
        label: string;
        values: string[];
    }>;
};

type TableOption = {
    id: number;
    code: string;
    status: 'available' | 'occupied' | 'reserved' | 'maintenance';
    seats: number;
};

type OrderSourceOption = {
    value: string;
    label: string;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number | null;
    menuItems: MenuItemOption[];
    tables: TableOption[];
    orderSourceOptions: OrderSourceOption[];
    activePromos: ActivePromoPreview[];
    canCreateCashierOrders: boolean;
};

type FormItemsPayload = Array<{
    menu_item_id: number;
    quantity: number;
    notes: string | null;
}>;

type CartLine = {
    cart_key: string;
    menu_item_id: number;
    name: string;
    unit_price: number;
    quantity: number;
    notes: string;
    track_inventory: boolean;
    stock_quantity: number | null;
    customization_options: Array<{
        label: string;
        values: string[];
    }>;
    selected_options: Record<string, string>;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const tableStatusLabels: Record<TableOption['status'], string> = {
    available: 'Available',
    occupied: 'Occupied',
    reserved: 'Reserved',
    maintenance: 'Maintenance',
};

const getDefaultSelectedOptions = (menuItem: MenuItemOption): Record<string, string> =>
    Object.fromEntries(
        menuItem.customization_options
            .filter((option) => option.values.length > 0)
            .map((option) => [option.label, option.values[0]]),
    );

const serializeSelectedOptions = (selectedOptions: Record<string, string>): string =>
    Object.entries(selectedOptions)
        .sort(([leftLabel], [rightLabel]) => leftLabel.localeCompare(rightLabel, 'en'))
        .map(([label, value]) => `${label}=${value}`)
        .join('|');

const buildCartKey = (menuItemId: number, selectedOptions: Record<string, string>): string =>
    `${menuItemId}:${serializeSelectedOptions(selectedOptions)}`;

const formatSelectedOptions = (selectedOptions: Record<string, string>): string =>
    Object.entries(selectedOptions)
        .map(([label, value]) => `${label}: ${value}`)
        .join(', ');

const formatLineNotes = (lineItem: CartLine): string | null => {
    const selectedOptions = formatSelectedOptions(lineItem.selected_options);
    const customNotes = lineItem.notes.trim();
    const noteParts = [selectedOptions, customNotes].filter((part) => part !== '');

    if (noteParts.length === 0) {
        return null;
    }

    return noteParts.join(' | ').slice(0, 500);
};

type AudioWindow = Window & {
    webkitAudioContext?: typeof AudioContext;
};

const playCashierTing = (): void => {
    if (typeof window === 'undefined') {
        return;
    }

    const AudioContextConstructor =
        window.AudioContext ??
        (window as AudioWindow).webkitAudioContext;

    if (!AudioContextConstructor) {
        return;
    }

    const audioContext = new AudioContextConstructor();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(1046.5, now);
    oscillator.frequency.exponentialRampToValueAtTime(1568, now + 0.08);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.2);
    oscillator.addEventListener('ended', () => {
        void audioContext.close();
    });
};

export default function CashierOrdersIndex(props: Props) {
    return <CashierOrdersContent key={props.selectedBranchId ?? 'no-branch'} {...props} />;
}

function CashierOrdersContent({
    selectedBranchId,
    menuItems,
    tables,
    orderSourceOptions,
    activePromos,
    canCreateCashierOrders,
}: Props) {
    const [search, setSearch] = useState('');
    const [activeItemId, setActiveItemId] = useState<number | null>(null);
    const [activeItemQuantity, setActiveItemQuantity] = useState(1);
    const [activeItemNotes, setActiveItemNotes] = useState('');
    const [activeItemSelectedOptions, setActiveItemSelectedOptions] = useState<Record<string, string>>({});
    const [showOptionalDetails, setShowOptionalDetails] = useState(false);
    const [cart, setCart] = useState<Record<string, CartLine>>({});

    const form = useForm({
        branch_id: selectedBranchId ? String(selectedBranchId) : '',
        order_source: 'manual',
        dining_table_id: '',
        customer_name: '',
        customer_phone: '',
        notes: '',
        promo_code: '',
        items: [] as FormItemsPayload,
    });

    const visibleMenuItems = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (keyword === '') {
            return menuItems;
        }

        return menuItems.filter((item) => {
            return [item.name, item.category_name ?? '']
                .join(' ')
                .toLowerCase()
                .includes(keyword);
        });
    }, [menuItems, search]);

    const activeItem = useMemo(
        () => menuItems.find((item) => item.id === activeItemId) ?? null,
        [activeItemId, menuItems],
    );

    const cartItems = useMemo(
        () => Object.values(cart).filter((item) => item.quantity > 0),
        [cart],
    );
    const isDineInOrder = form.data.order_source === 'manual';
    const optionalDetailCount = useMemo(
        () => [
            form.data.customer_name,
            form.data.customer_phone,
            form.data.notes,
            form.data.promo_code,
        ].filter((value) => value.trim() !== '').length,
        [form.data.customer_name, form.data.customer_phone, form.data.notes, form.data.promo_code],
    );
    const hasOptionalDetailErrors = Boolean(
        form.errors.customer_name ||
        form.errors.customer_phone ||
        form.errors.notes ||
        form.errors.promo_code,
    );
    const shouldShowOptionalDetails = showOptionalDetails || hasOptionalDetailErrors;

    const itemQuantities = useMemo(() => {
        return cartItems.reduce<Record<number, number>>((totals, item) => {
            totals[item.menu_item_id] = (totals[item.menu_item_id] ?? 0) + item.quantity;

            return totals;
        }, {});
    }, [cartItems]);

    const subtotal = useMemo(() => {
        return cartItems.reduce((sum, item) => {
            return sum + (item.unit_price * item.quantity);
        }, 0);
    }, [cartItems]);

    const automaticPromoPreview = useMemo(() => {
        if (form.data.promo_code.trim() !== '') {
            return null;
        }

        return resolveBestAutomaticPromoPreview(
            activePromos,
            cartItems.map((item) => ({
                menu_item_id: item.menu_item_id,
                quantity: item.quantity,
                unit_price: item.unit_price,
            })),
            form.data.order_source,
        );
    }, [activePromos, cartItems, form.data.order_source, form.data.promo_code]);

    const activeItemRemainingStock = useMemo(() => {
        if (!activeItem || !activeItem.track_inventory) {
            return null;
        }

        return Math.max(0, (activeItem.stock_quantity ?? 0) - (itemQuantities[activeItem.id] ?? 0));
    }, [activeItem, itemQuantities]);

    const upsertCartLine = (
        menuItem: MenuItemOption,
        quantity: number,
        selectedOptions: Record<string, string> = getDefaultSelectedOptions(menuItem),
        notes = '',
    ): void => {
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
                    notes: notes || existing?.notes || '',
                    track_inventory: menuItem.track_inventory,
                    stock_quantity: menuItem.stock_quantity,
                    customization_options: menuItem.customization_options,
                    selected_options: selectedOptions,
                },
            };
        });
    };

    const setCartLineQuantity = (lineItem: CartLine, nextQuantity: number): void => {
        setCart((previousCart) => {
            const existing = previousCart[lineItem.cart_key];

            if (!existing) {
                return previousCart;
            }

            const otherVariantQuantity = Object.values(previousCart).reduce((sum, item) => {
                if (item.menu_item_id !== existing.menu_item_id || item.cart_key === existing.cart_key) {
                    return sum;
                }

                return sum + item.quantity;
            }, 0);

            const stockLimit = existing.track_inventory
                ? Math.max(0, existing.stock_quantity ?? 0)
                : 99;
            const maxQuantity = existing.track_inventory
                ? Math.max(0, stockLimit - otherVariantQuantity)
                : 99;
            const clampedQuantity = Math.max(0, Math.min(nextQuantity, maxQuantity));

            if (clampedQuantity === 0) {
                const nextCart = { ...previousCart };
                delete nextCart[existing.cart_key];

                return nextCart;
            }

            return {
                ...previousCart,
                [existing.cart_key]: {
                    ...existing,
                    quantity: clampedQuantity,
                },
            };
        });
    };

    const openItemDetail = (menuItem: MenuItemOption): void => {
        setActiveItemId(menuItem.id);
        setActiveItemSelectedOptions(getDefaultSelectedOptions(menuItem));
        setActiveItemQuantity(1);
        setActiveItemNotes('');
    };

    const closeItemDetail = (): void => {
        setActiveItemId(null);
        setActiveItemQuantity(1);
        setActiveItemNotes('');
        setActiveItemSelectedOptions({});
    };

    const menuItemHasOptions = (menuItem: MenuItemOption): boolean =>
        menuItem.customization_options.some((option) => option.values.length > 0);

    const getMenuItemRemainingStock = (menuItem: MenuItemOption): number | null => {
        if (!menuItem.track_inventory) {
            return null;
        }

        return Math.max(0, (menuItem.stock_quantity ?? 0) - (itemQuantities[menuItem.id] ?? 0));
    };

    const addMenuItemDirectly = (menuItem: MenuItemOption): void => {
        const remainingStock = getMenuItemRemainingStock(menuItem);

        if (remainingStock !== null && remainingStock <= 0) {
            toast.error(`${menuItem.name} is out of stock.`);

            return;
        }

        if (menuItemHasOptions(menuItem)) {
            openItemDetail(menuItem);

            return;
        }

        const selectedOptions = getDefaultSelectedOptions(menuItem);
        const cartKey = buildCartKey(menuItem.id, selectedOptions);
        const existingLine = cart[cartKey];

        upsertCartLine(
            menuItem,
            (existingLine?.quantity ?? 0) + 1,
            selectedOptions,
            existingLine?.notes ?? '',
        );
        playCashierTing();
    };

    const commitActiveItemToCart = (): void => {
        if (!activeItem) {
            return;
        }

        const stockLimit = activeItem.track_inventory
            ? Math.max(0, activeItem.stock_quantity ?? 0)
            : null;
        const existingQuantity = itemQuantities[activeItem.id] ?? 0;

        if (stockLimit !== null && (existingQuantity + activeItemQuantity) > stockLimit) {
            toast.error(`${activeItem.name} does not have enough stock.`);

            return;
        }

        const cartKey = buildCartKey(activeItem.id, activeItemSelectedOptions);
        const existingLine = cart[cartKey];
        const mergedNotes = activeItemNotes.trim() !== ''
            ? activeItemNotes
            : (existingLine?.notes ?? '');

        upsertCartLine(
            activeItem,
            (existingLine?.quantity ?? 0) + activeItemQuantity,
            activeItemSelectedOptions,
            mergedNotes,
        );

        playCashierTing();
        closeItemDetail();
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        if (!canCreateCashierOrders) {
            toast.error('You do not have permission to create cashier orders.');

            return;
        }

        if (cartItems.length === 0) {
            toast.error('Choose at least one item before creating the order.');

            return;
        }

        if (isDineInOrder && form.data.dining_table_id === '') {
            toast.error('Choose a customer table for dine-in orders.');

            return;
        }

        form.transform((data) => ({
            ...data,
            branch_id: Number(data.branch_id),
            order_source: data.order_source,
            dining_table_id: data.dining_table_id !== '' ? Number(data.dining_table_id) : null,
            items: cartItems.map((item) => ({
                menu_item_id: item.menu_item_id,
                quantity: item.quantity,
                notes: formatLineNotes(item),
            })),
            promo_code: data.promo_code.trim() !== '' ? data.promo_code.trim() : null,
        }));

        form.post(cashierOrdersStore.url(), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Cashier order created.');
                setCart({});
                form.reset('dining_table_id', 'customer_name', 'customer_phone', 'notes', 'promo_code');
            },
            onError: (errors: Record<string, string>) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Failed to create cashier order.');
            },
        });
    };

    return (
        <>
            <Head title="Cashier Orders" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Cashier Orders"
                        description="Create dine-in, takeaway, Gojek, or Grab orders without QR scanning while keeping operations and reporting tidy."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">Cart Variants</p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">{cartItems.length}</p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">Subtotal</p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">{currencyFormatter.format(subtotal)}</p>
                        </article>
                    </div>
                </section>

                <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-3">
                    <section className="space-y-3 rounded-2xl border border-[#efd3d8] bg-white p-4 lg:col-span-2 md:p-5">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Choose Menu</h2>
                            <Badge className="bg-[#fdeef1] text-[#b11226]">
                                {visibleMenuItems.length} {visibleMenuItems.length === 1 ? 'item' : 'items'}
                            </Badge>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="menu_search">Search menu</Label>
                            <Input
                                id="menu_search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search menu name or category..."
                            />
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                            {visibleMenuItems.map((menuItem) => {
                                const quantity = itemQuantities[menuItem.id] ?? 0;
                                const inventoryLimit = menuItem.track_inventory
                                    ? Math.max(0, menuItem.stock_quantity ?? 0)
                                    : null;
                                const remainingStock = getMenuItemRemainingStock(menuItem);
                                const isOutOfStock = remainingStock !== null && remainingStock <= 0;

                                return (
                                    <article
                                        key={menuItem.id}
                                        className="overflow-hidden rounded-lg border border-[#f0dde1] bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#e6bfc7] hover:shadow-md"
                                    >
                                        <div className="relative aspect-[5/3] bg-[#f8eef1]">
                                            {menuItem.image_url ? (
                                                <img
                                                    src={menuItem.image_url}
                                                    alt={menuItem.name}
                                                    className="h-full w-full object-cover"
                                                    loading="lazy"
                                                />
                                            ) : (
                                                <div className="flex h-full flex-col items-center justify-center gap-1.5 text-neutral-400">
                                                    <ImageIcon className="size-6" />
                                                    <span className="text-[11px] font-medium">No image</span>
                                                </div>
                                            )}

                                            <Button
                                                type="button"
                                                size="icon"
                                                className="absolute top-2 right-2 h-8 w-8 rounded-full bg-[#b11226] text-white shadow-lg hover:bg-[#920f1f]"
                                                onClick={() => addMenuItemDirectly(menuItem)}
                                                disabled={isOutOfStock}
                                                aria-label={`Add ${menuItem.name}`}
                                            >
                                                <Plus className="size-4" />
                                            </Button>

                                            {quantity > 0 ? (
                                                <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#8f1020] shadow-sm">
                                                    {quantity} in cart
                                                </span>
                                            ) : null}
                                        </div>

                                        <div className="space-y-1.5 p-2.5">
                                            <div className="min-w-0">
                                                <p className="line-clamp-2 min-h-9 text-sm font-semibold leading-tight text-[#1d1d1d]">{menuItem.name}</p>
                                                <p className="truncate text-[11px] text-neutral-500">{menuItem.category_name ?? 'Uncategorized'}</p>
                                            </div>

                                            <div className="flex items-end justify-between gap-2">
                                                <div>
                                                    <p className="text-sm font-semibold text-[#b11226]">
                                                        {currencyFormatter.format(menuItem.price)}
                                                    </p>
                                                    {menuItem.track_inventory ? (
                                                        <p className="text-[11px] text-neutral-500">
                                                            Stock: {inventoryLimit}
                                                        </p>
                                                    ) : null}
                                                </div>

                                                {isOutOfStock ? (
                                                    <Badge variant="outline" className="border-neutral-200 text-neutral-500">
                                                        Out
                                                    </Badge>
                                                ) : null}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}

                            {visibleMenuItems.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600 sm:col-span-2 lg:col-span-3 xl:col-span-5">
                                    No menu items match your search.
                                </p>
                            ) : null}
                        </div>
                    </section>

                    <section className="space-y-4 rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <ShoppingCart className="size-5 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Order Details</h2>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="cashier_order_source">Order source</Label>
                            <select
                                id="cashier_order_source"
                                value={form.data.order_source}
                                onChange={(event) => {
                                    const nextSource = event.target.value;

                                    form.setData('order_source', nextSource);

                                    if (nextSource !== 'manual') {
                                        form.setData('dining_table_id', '');
                                    }
                                }}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                {orderSourceOptions.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                            <p className="text-xs text-neutral-500">
                                Select where the order came from so sales reports stay accurate.
                            </p>
                            <InputError message={form.errors.order_source} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="cashier_table">
                                Customer table
                                {isDineInOrder ? <span className="ml-1 text-[#b11226]">*</span> : null}
                            </Label>
                            {isDineInOrder ? (
                                <div className="rounded-xl border border-[#f2d5da] bg-[#fff7f8] px-3 py-2 text-xs text-[#8f1e31]">
                                    Choose a table for dine-in orders so kitchen and payment queues stay matched.
                                </div>
                            ) : null}
                            <select
                                id="cashier_table"
                                value={form.data.dining_table_id}
                                onChange={(event) => form.setData('dining_table_id', event.target.value)}
                                disabled={!isDineInOrder}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                <option value="">
                                    {isDineInOrder
                                        ? 'Choose customer table'
                                        : 'No table needed'}
                                </option>
                                {tables.map((table) => (
                                    <option key={table.id} value={table.id}>
                                        Table {table.code} - {tableStatusLabels[table.status]}
                                    </option>
                                ))}
                            </select>
                            <p className="text-xs text-neutral-500">
                                {isDineInOrder
                                    ? 'Required for dine-in orders.'
                                    : 'Takeaway and marketplace orders are saved without a table.'}
                            </p>
                            <InputError message={form.errors.dining_table_id} />
                        </div>

                        <div className="rounded-xl border border-[#f0dde1] bg-[#fffafb]">
                            <button
                                type="button"
                                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
                                onClick={() => setShowOptionalDetails((previous) => !previous)}
                                aria-expanded={shouldShowOptionalDetails}
                                aria-controls="cashier_optional_details"
                            >
                                <span>
                                    <span className="block text-sm font-semibold text-[#1d1d1d]">Optional details</span>
                                    <span className="text-xs text-neutral-500">
                                        {optionalDetailCount > 0
                                            ? `${optionalDetailCount} filled`
                                            : 'Customer info, notes, and promo code'}
                                    </span>
                                </span>
                                <ChevronDown
                                    className={`size-4 text-neutral-500 transition-transform ${shouldShowOptionalDetails ? 'rotate-180' : ''}`}
                                    aria-hidden="true"
                                />
                            </button>

                            {shouldShowOptionalDetails ? (
                                <div id="cashier_optional_details" className="grid gap-3 border-t border-[#f0dde1] px-3 py-3">
                                    <div className="grid gap-2">
                                        <Label htmlFor="cashier_customer_name">Customer name</Label>
                                        <Input
                                            id="cashier_customer_name"
                                            value={form.data.customer_name}
                                            onChange={(event) => form.setData('customer_name', event.target.value)}
                                            placeholder="Example: Andi"
                                        />
                                        <InputError message={form.errors.customer_name} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="cashier_customer_phone">Phone number</Label>
                                        <Input
                                            id="cashier_customer_phone"
                                            value={form.data.customer_phone}
                                            onChange={(event) => form.setData('customer_phone', event.target.value)}
                                            placeholder="08xxxxxxxxxx"
                                        />
                                        <InputError message={form.errors.customer_phone} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="cashier_notes">Order notes</Label>
                                        <textarea
                                            id="cashier_notes"
                                            value={form.data.notes}
                                            onChange={(event) => form.setData('notes', event.target.value)}
                                            rows={3}
                                            className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                            placeholder="General notes for the kitchen"
                                        />
                                        <InputError message={form.errors.notes} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="cashier_promo_code">Promo code</Label>
                                        <Input
                                            id="cashier_promo_code"
                                            value={form.data.promo_code}
                                            onChange={(event) => form.setData('promo_code', event.target.value.toUpperCase())}
                                            placeholder="Example: PROMO10"
                                        />
                                        <p className="text-xs text-neutral-500">
                                            Leave this empty to let the system choose the best automatic promo when a bundle or bonus matches.
                                        </p>
                                        <InputError message={form.errors.promo_code} />
                                    </div>
                                </div>
                            ) : null}
                        </div>

                        {activePromos.length > 0 ? (
                            <div className="rounded-xl border border-[#f0dde1] bg-white p-3">
                                <div className="flex items-center gap-2">
                                    <TicketPercent className="size-4 text-[#b11226]" />
                                    <p className="text-sm font-semibold text-[#1d1d1d]">Active promos for this branch</p>
                                </div>
                                <div className="mt-3 space-y-2">
                                    {activePromos.map((promo) => (
                                        <article key={promo.id} className="rounded-lg border border-[#efdde1] bg-[#fffafb] px-3 py-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-sm font-semibold text-[#1d1d1d]">{promo.name}</p>
                                                <span className="rounded-full bg-[#fdeef1] px-2 py-0.5 text-[11px] font-medium text-[#b11226]">
                                                    {promo.campaign_label}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-xs text-neutral-600">{promo.summary}</p>
                                        </article>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        <div className="rounded-xl border border-[#f0dde1] bg-[#fffafb] p-3">
                            <p className="text-sm font-semibold text-[#1d1d1d]">Item Summary</p>
                            <div className="mt-2 space-y-2">
                                {cartItems.length > 0 ? (
                                    cartItems.map((item) => {
                                        const totalWithoutCurrent = (itemQuantities[item.menu_item_id] ?? 0) - item.quantity;
                                        const maxQuantity = item.track_inventory
                                            ? Math.max(0, (item.stock_quantity ?? 0) - totalWithoutCurrent)
                                            : 99;

                                        return (
                                            <article
                                                key={item.cart_key}
                                                className="rounded-lg border border-[#efdde1] bg-white p-2.5"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-medium text-[#1d1d1d]">
                                                            {item.name}
                                                        </p>
                                                        {formatSelectedOptions(item.selected_options) !== '' ? (
                                                            <p className="text-xs text-neutral-500">
                                                                {formatSelectedOptions(item.selected_options)}
                                                            </p>
                                                        ) : null}
                                                        {item.notes.trim() !== '' ? (
                                                            <p className="text-xs text-neutral-500">
                                                                Notes: {item.notes}
                                                            </p>
                                                        ) : null}
                                                    </div>

                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 px-2 text-xs text-neutral-500"
                                                        onClick={() => setCartLineQuantity(item, 0)}
                                                    >
                                                        Remove
                                                    </Button>
                                                </div>

                                                <div className="mt-2 flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-1 rounded-md border border-[#e7d5d9] bg-white p-1">
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-7 w-7"
                                                            onClick={() => setCartLineQuantity(item, item.quantity - 1)}
                                                        >
                                                            <Minus className="size-4" />
                                                        </Button>
                                                        <span className="min-w-6 text-center text-sm font-medium text-[#1d1d1d]">
                                                            {item.quantity}
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-7 w-7"
                                                            onClick={() => setCartLineQuantity(item, item.quantity + 1)}
                                                            disabled={item.track_inventory && item.quantity >= maxQuantity}
                                                        >
                                                            <Plus className="size-4" />
                                                        </Button>
                                                    </div>

                                                    <p className="text-sm font-semibold text-[#1d1d1d]">
                                                        {currencyFormatter.format(item.unit_price * item.quantity)}
                                                    </p>
                                                </div>
                                            </article>
                                        );
                                    })
                                ) : (
                                    <p className="text-sm text-neutral-500">No items selected yet.</p>
                                )}
                            </div>
                            <hr className="my-3 border-[#efdde1]" />
                            <div className="flex items-center justify-between">
                                <span className="text-sm text-neutral-600">Subtotal</span>
                                <span className="font-semibold text-[#1d1d1d]">{currencyFormatter.format(subtotal)}</span>
                            </div>
                            {automaticPromoPreview ? (
                                <div className="mt-3 rounded-lg border border-[#d6efe0] bg-[#f3fbf6] px-3 py-2">
                                    <p className="text-xs font-semibold text-[#0d8f4a]">
                                        Automatic active promo: {automaticPromoPreview.name}
                                    </p>
                                    <p className="mt-1 text-xs text-neutral-600">
                                        {automaticPromoPreview.summary}
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-[#0d8f4a]">
                                        Save {currencyFormatter.format(automaticPromoPreview.discount_amount)}
                                    </p>
                                    {automaticPromoPreview.bonus_items.length > 0 ? (
                                        <p className="mt-1 text-xs text-neutral-600">
                                            Bonus: {automaticPromoPreview.bonus_items.map((item) => `${item.quantity}x ${item.menu_item_name}`).join(', ')}
                                        </p>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        <InputError message={form.errors.items} />

                        <Button
                            type="submit"
                            className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                            disabled={form.processing || !canCreateCashierOrders}
                        >
                            {form.processing ? 'Saving...' : 'Create Cashier Order'}
                        </Button>
                    </section>
                </form>
            </div>

            <Dialog open={activeItem !== null} onOpenChange={(open) => !open && closeItemDetail()}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-xl">
                    {activeItem ? (
                        <>
                            <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                                <div className="overflow-hidden rounded-lg border border-[#f0dde1] bg-[#f8eef1]">
                                    <div className="aspect-[5/3] sm:aspect-square">
                                        {activeItem.image_url ? (
                                            <img
                                                src={activeItem.image_url}
                                                alt={activeItem.name}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-full flex-col items-center justify-center gap-1.5 text-neutral-400">
                                                <ImageIcon className="size-7" />
                                                <span className="text-xs font-medium">No image</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-2 pr-6">
                                    <DialogHeader>
                                        <DialogTitle>{activeItem.name}</DialogTitle>
                                        <DialogDescription>{activeItem.category_name ?? 'Menu item'}</DialogDescription>
                                    </DialogHeader>

                                    <p className="text-sm font-semibold text-[#b11226]">
                                        {currencyFormatter.format(activeItem.price)}
                                    </p>

                                    {activeItem.track_inventory ? (
                                        <p className="text-xs text-neutral-500">
                                            Available stock: {activeItem.stock_quantity ?? 0}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setActiveItemQuantity((previous) => Math.max(1, previous - 1))}
                                    className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                    aria-label={`Decrease ${activeItem.name}`}
                                >
                                    <Minus className="size-4" />
                                </button>
                                <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1d]">
                                    {activeItemQuantity}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveItemQuantity((previous) => {
                                            const maxQuantity = activeItemRemainingStock ?? 99;

                                            return Math.min(previous + 1, Math.max(1, maxQuantity));
                                        });
                                    }}
                                    className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                    aria-label={`Increase ${activeItem.name}`}
                                    disabled={activeItemRemainingStock !== null && activeItemRemainingStock <= 0}
                                >
                                    <Plus className="size-4" />
                                </button>
                            </div>

                            <div className="grid gap-3">
                                {activeItem.customization_options
                                    .filter((option) => option.values.length > 0)
                                    .map((option, index) => (
                                        <div key={`${activeItem.id}-${option.label}-${index}`} className="grid gap-2">
                                            <Label htmlFor={`cashier_item_option_${index}`}>{option.label}</Label>
                                            <select
                                                id={`cashier_item_option_${index}`}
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
                                    <Label htmlFor="cashier_item_note">Item notes</Label>
                                    <Input
                                        id="cashier_item_note"
                                        value={activeItemNotes}
                                        onChange={(event) => setActiveItemNotes(event.target.value)}
                                        placeholder="Example: no scallions"
                                    />
                                </div>
                            </div>

                            <Button
                                type="button"
                                className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                onClick={commitActiveItemToCart}
                                disabled={activeItemRemainingStock !== null && activeItemRemainingStock <= 0}
                            >
                                Add to Cart
                            </Button>

                            <Button
                                type="button"
                                variant="outline"
                                className="w-full"
                                onClick={closeItemDetail}
                            >
                                Close
                            </Button>
                        </>
                    ) : null}
                </DialogContent>
            </Dialog>
        </>
    );
}

CashierOrdersIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Cashier Orders',
            href: cashierOrdersIndex(),
        },
    ],
});
