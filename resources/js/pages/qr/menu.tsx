import { Form, Head } from '@inertiajs/react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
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
    menu_item_id: number;
    name: string;
    unit_price: number;
    quantity: number;
    notes: string;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

export default function QrMenu({ table, branch, categories }: Props) {
    const [customerName, setCustomerName] = useState('');
    const [orderNotes, setOrderNotes] = useState('');
    const [cart, setCart] = useState<Record<number, CartLine>>({});

    const cartItems = useMemo(
        () => Object.values(cart).filter((item) => item.quantity > 0),
        [cart],
    );

    const subtotal = useMemo(
        () =>
            cartItems.reduce(
                (total, item) => total + item.unit_price * item.quantity,
                0,
            ),
        [cartItems],
    );

    const updateQuantity = (menuItem: MenuItem, quantity: number) => {
        setCart((previousCart) => {
            const nextQuantity = Math.max(0, quantity);
            const existing = previousCart[menuItem.id];

            if (nextQuantity === 0) {
                const nextCart = { ...previousCart };
                delete nextCart[menuItem.id];

                return nextCart;
            }

            return {
                ...previousCart,
                [menuItem.id]: {
                    menu_item_id: menuItem.id,
                    name: menuItem.name,
                    unit_price: menuItem.price,
                    quantity: nextQuantity,
                    notes: existing?.notes ?? '',
                },
            };
        });
    };

    const updateItemNotes = (menuItemId: number, notes: string) => {
        setCart((previousCart) => {
            const existing = previousCart[menuItemId];

            if (!existing) {
                return previousCart;
            }

            return {
                ...previousCart,
                [menuItemId]: {
                    ...existing,
                    notes,
                },
            };
        });
    };

    return (
        <>
            <Head title={`Menu QR • ${branch.name}`} />

            <main className="mx-auto min-h-screen w-full max-w-4xl space-y-5 bg-[#fff9fa] p-4 pb-24 md:p-6">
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

                <section className="space-y-4">
                    {categories.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                            Menu belum tersedia untuk meja ini.
                        </p>
                    ) : null}

                    {categories.map((category) => (
                        <article
                            key={category.id}
                            className="rounded-2xl border border-[#efd3d8] bg-white p-4"
                        >
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                {category.name}
                            </h2>

                            <div className="mt-3 space-y-3">
                                {category.items.map((item) => {
                                    const quantity = cart[item.id]?.quantity ?? 0;

                                    return (
                                        <div
                                            key={item.id}
                                            className="rounded-xl border border-[#f0dde1] bg-[#fffafb] p-3"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <h3 className="font-medium text-[#1d1d1d]">
                                                        {item.name}
                                                    </h3>
                                                    {item.description ? (
                                                        <p className="mt-1 text-sm text-neutral-600">
                                                            {item.description}
                                                        </p>
                                                    ) : null}
                                                    <p className="mt-1 text-sm font-semibold text-[#b11226]">
                                                        {currencyFormatter.format(item.price)}
                                                    </p>
                                                    {item.track_inventory &&
                                                    item.stock_quantity !== null ? (
                                                        <p className="mt-1 text-xs text-neutral-500">
                                                            Stok tersedia: {item.stock_quantity}
                                                        </p>
                                                    ) : null}
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQuantity(
                                                                item,
                                                                quantity - 1,
                                                            )
                                                        }
                                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                                        aria-label={`Kurangi ${item.name}`}
                                                    >
                                                        <Minus className="size-4" />
                                                    </button>
                                                    <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1d]">
                                                        {quantity}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQuantity(
                                                                item,
                                                                quantity + 1,
                                                            )
                                                        }
                                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                                        aria-label={`Tambah ${item.name}`}
                                                    >
                                                        <Plus className="size-4" />
                                                    </button>
                                                </div>
                                            </div>

                                            {quantity > 0 ? (
                                                <div className="mt-3">
                                                    <Label
                                                        htmlFor={`item-note-${item.id}`}
                                                        className="text-xs"
                                                    >
                                                        Catatan untuk item ini
                                                    </Label>
                                                    <Input
                                                        id={`item-note-${item.id}`}
                                                        value={
                                                            cart[item.id]?.notes ?? ''
                                                        }
                                                        onChange={(event) =>
                                                            updateItemNotes(
                                                                item.id,
                                                                event.target.value,
                                                            )
                                                        }
                                                        placeholder="Contoh: tanpa sambal"
                                                        className="mt-1"
                                                    />
                                                </div>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        </article>
                    ))}
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                    <div className="mb-3 flex items-center gap-2 text-[#8f1e31]">
                        <ShoppingCart className="size-4" />
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Checkout Pesanan
                        </h2>
                    </div>

                    <Form
                        {...storeQrOrder.form(table.qr_token)}
                        className="space-y-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="customer_name">Nama customer</Label>
                                    <Input
                                        id="customer_name"
                                        name="customer_name"
                                        value={customerName}
                                        onChange={(event) =>
                                            setCustomerName(event.target.value)
                                        }
                                        placeholder="Opsional"
                                    />
                                    <InputError message={errors.customer_name} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="notes">Catatan pesanan</Label>
                                    <textarea
                                        id="notes"
                                        name="notes"
                                        value={orderNotes}
                                        onChange={(event) =>
                                            setOrderNotes(event.target.value)
                                        }
                                        rows={3}
                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                        placeholder="Opsional"
                                    />
                                    <InputError message={errors.notes} />
                                </div>

                                {cartItems.map((item, index) => (
                                    <Fragment key={item.menu_item_id}>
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
                                            value={item.notes}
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
                                    disabled={processing || cartItems.length === 0}
                                >
                                    {processing
                                        ? 'Mengirim pesanan...'
                                        : 'Kirim Pesanan'}
                                </Button>
                            </>
                        )}
                    </Form>
                </section>
            </main>
        </>
    );
}
