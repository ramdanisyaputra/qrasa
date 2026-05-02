import { Form, Head, Link } from '@inertiajs/react';
import { Minus, Plus, TicketPercent } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { resolveBestAutomaticPromoPreview } from '@/lib/promo-preview';
import type { ActivePromoPreview } from '@/lib/promo-preview';
import { show as showQrMenu } from '@/routes/qr-menu';
import { store as storeQrOrder } from '@/routes/qr-orders';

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
    activePromos: ActivePromoPreview[];
    taxServiceCharge: {
        is_tax_active: boolean;
        tax_type: 'percent' | 'nominal';
        tax_rate: number;
        is_service_charge_active: boolean;
        service_charge_type: 'percent' | 'nominal';
        service_charge_rate: number;
    };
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

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const readGuestProfile = (
    token: string,
): { name: string; phone: string } | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    const storageKey = `qr_guest_profile:${token}`;
    const rawValue = window.localStorage.getItem(storageKey);

    if (!rawValue) {
        return null;
    }

    try {
        const parsedValue = JSON.parse(rawValue) as {
            name?: string;
            phone?: string;
        };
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

const readGuestCart = (token: string): Record<string, CartLine> => {
    if (typeof window === 'undefined') {
        return {};
    }

    const storageKey = `qr_guest_cart:${token}`;
    const rawValue = window.localStorage.getItem(storageKey);

    if (!rawValue) {
        return {};
    }

    try {
        const parsedValue = JSON.parse(rawValue) as unknown;

        if (
            !parsedValue ||
            typeof parsedValue !== 'object' ||
            Array.isArray(parsedValue)
        ) {
            return {};
        }

        return parsedValue as Record<string, CartLine>;
    } catch {
        window.localStorage.removeItem(storageKey);

        return {};
    }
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

const calculateCharge = (
    amount: number,
    isActive: boolean,
    type: 'percent' | 'nominal',
    rate: number,
): number => {
    if (!isActive || rate <= 0) {
        return 0;
    }

    return type === 'percent' ? Math.round((amount * rate) / 100) : rate;
};

export default function QrCart({
    table,
    branch,
    activePromos,
    taxServiceCharge,
}: Props) {
    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [orderNotes, setOrderNotes] = useState('');
    const [promoCode, setPromoCode] = useState('');
    const [cart, setCart] = useState<Record<string, CartLine>>({});
    const [isClientReady, setIsClientReady] = useState(false);
    const submitButtonRef = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
        const profile = readGuestProfile(table.qr_token);
        const nextCart = readGuestCart(table.qr_token);
        let isActive = true;

        queueMicrotask(() => {
            if (!isActive) {
                return;
            }

            setCustomerName(profile?.name ?? '');
            setCustomerPhone(profile?.phone ?? '');
            setCart(nextCart);
            setIsClientReady(true);
        });

        return () => {
            isActive = false;
        };
    }, [table.qr_token]);

    useEffect(() => {
        if (!isClientReady || typeof window === 'undefined') {
            return;
        }

        const storageKey = `qr_guest_cart:${table.qr_token}`;

        if (Object.keys(cart).length === 0) {
            window.localStorage.removeItem(storageKey);

            return;
        }

        window.localStorage.setItem(storageKey, JSON.stringify(cart));
    }, [cart, isClientReady, table.qr_token]);

    useEffect(() => {
        if (!isClientReady || typeof window === 'undefined') {
            return;
        }

        const storageKey = `qr_guest_profile:${table.qr_token}`;
        const trimmedName = customerName.trim();
        const trimmedPhone = customerPhone.trim();

        if (trimmedName === '' || trimmedPhone === '') {
            window.localStorage.removeItem(storageKey);

            return;
        }

        window.localStorage.setItem(
            storageKey,
            JSON.stringify({
                name: trimmedName,
                phone: trimmedPhone,
            }),
        );
    }, [customerName, customerPhone, isClientReady, table.qr_token]);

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

    const automaticPromoPreview = useMemo(() => {
        if (promoCode.trim() !== '') {
            return null;
        }

        return resolveBestAutomaticPromoPreview(
            activePromos,
            cartItems.map((item) => ({
                menu_item_id: item.menu_item_id,
                quantity: item.quantity,
                unit_price: item.unit_price,
            })),
            'qr_menu',
        );
    }, [activePromos, cartItems, promoCode]);

    const automaticDiscountAmount = automaticPromoPreview?.discount_amount ?? 0;
    const taxableAmount = Math.max(subtotal - automaticDiscountAmount, 0);
    const estimatedTaxAmount = calculateCharge(
        taxableAmount,
        taxServiceCharge.is_tax_active,
        taxServiceCharge.tax_type,
        taxServiceCharge.tax_rate,
    );
    const estimatedServiceAmount = calculateCharge(
        taxableAmount,
        taxServiceCharge.is_service_charge_active,
        taxServiceCharge.service_charge_type,
        taxServiceCharge.service_charge_rate,
    );
    const estimatedTotal =
        taxableAmount + estimatedTaxAmount + estimatedServiceAmount;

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

    const confirmOrder = async () => {
        if (
            cartItems.length === 0 ||
            customerName.trim() === '' ||
            customerPhone.trim() === ''
        ) {
            return;
        }

        const result = await Swal.fire({
            title: 'Pesanan sudah sesuai?',
            text: 'Pastikan jumlah dan catatan item sudah benar sebelum dikirim.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sudah sesuai, kirim',
            cancelButtonText: 'Belum, cek lagi',
            confirmButtonColor: '#b11226',
            cancelButtonColor: '#6b7280',
        });

        if (!result.isConfirmed) {
            return;
        }

        submitButtonRef.current?.click();
    };

    return (
        <>
            <Head title={`Kelola Keranjang • ${branch.name}`} />

            <main className="mx-auto min-h-screen w-full max-w-4xl space-y-5 bg-[#fff9fa] p-4 pb-10 md:p-6">
                <section className="rounded-2xl border border-[#cf1b33] bg-[linear-gradient(140deg,#cf1b33_0%,#99152a_72%,#7f1223_100%)] p-5 text-white shadow-sm">
                    <p className="font-sans text-xs font-medium tracking-[0.16em] text-white/80 uppercase">
                        QR Ordering
                    </p>
                    <h1 className="mt-1 font-sans text-3xl leading-tight font-semibold text-white md:text-[1.9rem]">
                        Kelola Keranjang
                    </h1>
                    <p className="mt-1 text-sm text-white/85">
                        {branch.name} • Meja {table.code}
                    </p>
                </section>

                <Form
                    {...storeQrOrder.form(table.qr_token)}
                    className="space-y-4"
                    onSuccess={() => {
                        if (typeof window === 'undefined') {
                            return;
                        }

                        window.localStorage.removeItem(
                            `qr_guest_cart:${table.qr_token}`,
                        );
                    }}
                >
                    {({ processing, errors }) => (
                        <>
                            <section className="space-y-2 rounded-2xl border border-[#f0dde1] bg-white p-4">
                                {cartItems.length === 0 ? (
                                    <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fffafb] px-4 py-5 text-sm text-neutral-600">
                                        Keranjang masih kosong. Tambahkan menu
                                        dulu dari halaman menu.
                                    </p>
                                ) : (
                                    cartItems.map((item) => (
                                        <article
                                            key={item.cart_key}
                                            className="rounded-lg border border-[#f0dde1] bg-[#fffafb] p-3"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <p className="font-medium text-[#1d1d1d]">
                                                        {item.name}
                                                    </p>
                                                    {formatSelectedOptions(
                                                        item,
                                                    ) ? (
                                                        <p className="text-xs text-neutral-500">
                                                            {formatSelectedOptions(
                                                                item,
                                                            )}
                                                        </p>
                                                    ) : null}
                                                    {item.notes.trim() ? (
                                                        <p className="text-xs text-neutral-500">
                                                            Catatan:{' '}
                                                            {item.notes}
                                                        </p>
                                                    ) : null}
                                                </div>
                                                <button
                                                    type="button"
                                                    className="text-xs font-medium text-rose-700 hover:text-rose-800"
                                                    onClick={() =>
                                                        removeCartLine(
                                                            item.cart_key,
                                                        )
                                                    }
                                                >
                                                    Hapus
                                                </button>
                                            </div>

                                            <div className="mt-2 flex items-center justify-between">
                                                <p className="text-sm font-semibold text-[#b11226]">
                                                    {currencyFormatter.format(
                                                        item.unit_price *
                                                            item.quantity,
                                                    )}
                                                </p>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateCartLineQuantity(
                                                                item.cart_key,
                                                                item.quantity -
                                                                    1,
                                                            )
                                                        }
                                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                                    >
                                                        <Minus className="size-4" />
                                                    </button>
                                                    <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1d]">
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateCartLineQuantity(
                                                                item.cart_key,
                                                                item.quantity +
                                                                    1,
                                                            )
                                                        }
                                                        className="rounded-lg border border-[#e7c3ca] bg-white p-2 text-[#8f1e31]"
                                                    >
                                                        <Plus className="size-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    ))
                                )}
                            </section>

                            <section className="space-y-4 rounded-2xl border border-[#f0dde1] bg-white p-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="customer_name">
                                        Nama customer
                                    </Label>
                                    <Input
                                        id="customer_name"
                                        name="customer_name"
                                        value={customerName}
                                        onChange={(event) =>
                                            setCustomerName(event.target.value)
                                        }
                                        placeholder="Wajib"
                                    />
                                    <InputError
                                        message={errors.customer_name}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="customer_phone">
                                        Nomor telepon
                                    </Label>
                                    <Input
                                        id="customer_phone"
                                        name="customer_phone"
                                        value={customerPhone}
                                        onChange={(event) =>
                                            setCustomerPhone(event.target.value)
                                        }
                                        placeholder="Wajib"
                                    />
                                    <InputError
                                        message={errors.customer_phone}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="notes">
                                        Catatan pesanan
                                    </Label>
                                    <textarea
                                        id="notes"
                                        name="notes"
                                        value={orderNotes}
                                        onChange={(event) =>
                                            setOrderNotes(event.target.value)
                                        }
                                        rows={3}
                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] transition outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                        placeholder="Opsional"
                                    />
                                    <InputError message={errors.notes} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="promo_code">
                                        Kode promo (opsional)
                                    </Label>
                                    <Input
                                        id="promo_code"
                                        name="promo_code"
                                        value={promoCode}
                                        onChange={(event) =>
                                            setPromoCode(
                                                event.target.value.toUpperCase(),
                                            )
                                        }
                                        placeholder="Contoh: PROMO10"
                                    />
                                    <p className="text-xs text-neutral-500">
                                        Jika diisi, kode promo akan
                                        diprioritaskan. Jika kosong, promo
                                        otomatis terbaik akan dipakai bila
                                        memenuhi syarat.
                                    </p>
                                    <InputError message={errors.promo_code} />
                                </div>
                            </section>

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

                            {activePromos.length > 0 ? (
                                <section className="rounded-2xl border border-[#f0dde1] bg-white p-4">
                                    <div className="flex items-center gap-2">
                                        <TicketPercent className="size-4 text-[#b11226]" />
                                        <p className="text-sm font-semibold text-[#1d1d1d]">
                                            Promo aktif
                                        </p>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                        {activePromos.map((promo) => (
                                            <article
                                                key={promo.id}
                                                className="rounded-xl border border-[#f0dde1] bg-[#fffafb] px-3 py-2"
                                            >
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-semibold text-[#1d1d1d]">
                                                        {promo.name}
                                                    </p>
                                                    <span className="rounded-full bg-[#fdeef1] px-2 py-0.5 text-[11px] font-medium text-[#b11226]">
                                                        {promo.campaign_label}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-xs text-neutral-600">
                                                    {promo.summary}
                                                </p>
                                            </article>
                                        ))}
                                    </div>
                                </section>
                            ) : null}

                            <section className="rounded-xl border border-[#f0dde1] bg-[#fffafb] px-4 py-3">
                                <div className="space-y-2 text-sm">
                                    <div className="flex items-center justify-between gap-3 text-neutral-600">
                                        <span>
                                            {cartItems.length} item dipilih
                                        </span>
                                        <span>
                                            {currencyFormatter.format(subtotal)}
                                        </span>
                                    </div>
                                    {automaticDiscountAmount > 0 ? (
                                        <div className="flex items-center justify-between gap-3 text-[#0d8f4a]">
                                            <span>Diskon promo otomatis</span>
                                            <span>
                                                -
                                                {currencyFormatter.format(
                                                    automaticDiscountAmount,
                                                )}
                                            </span>
                                        </div>
                                    ) : null}
                                    {estimatedTaxAmount > 0 ? (
                                        <div className="flex items-center justify-between gap-3 text-neutral-600">
                                            <span>Pajak</span>
                                            <span>
                                                {currencyFormatter.format(
                                                    estimatedTaxAmount,
                                                )}
                                            </span>
                                        </div>
                                    ) : null}
                                    {estimatedServiceAmount > 0 ? (
                                        <div className="flex items-center justify-between gap-3 text-neutral-600">
                                            <span>Service charge</span>
                                            <span>
                                                {currencyFormatter.format(
                                                    estimatedServiceAmount,
                                                )}
                                            </span>
                                        </div>
                                    ) : null}
                                    <div className="border-t border-[#f0dde1] pt-2">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="font-medium text-[#1d1d1d]">
                                                Estimasi total
                                            </span>
                                            <span className="text-lg font-semibold text-[#1d1d1d]">
                                                {currencyFormatter.format(
                                                    estimatedTotal,
                                                )}
                                            </span>
                                        </div>
                                        {promoCode.trim() !== '' ? (
                                            <p className="mt-1 text-xs text-neutral-500">
                                                Kode promo manual akan
                                                divalidasi saat pesanan dikirim.
                                            </p>
                                        ) : null}
                                    </div>
                                </div>
                                {automaticPromoPreview ? (
                                    <div className="mt-3 rounded-lg border border-[#d6efe0] bg-[#f3fbf6] px-3 py-2">
                                        <p className="text-xs font-semibold text-[#0d8f4a]">
                                            Promo otomatis aktif:{' '}
                                            {automaticPromoPreview.name}
                                        </p>
                                        <p className="mt-1 text-xs text-neutral-600">
                                            {automaticPromoPreview.summary}
                                        </p>
                                        <p className="mt-1 text-sm font-semibold text-[#0d8f4a]">
                                            Hemat{' '}
                                            {currencyFormatter.format(
                                                automaticPromoPreview.discount_amount,
                                            )}
                                        </p>
                                        {automaticPromoPreview.bonus_items
                                            .length > 0 ? (
                                            <p className="mt-1 text-xs text-neutral-600">
                                                Bonus:{' '}
                                                {automaticPromoPreview.bonus_items
                                                    .map(
                                                        (item) =>
                                                            `${item.quantity}x ${item.menu_item_name}`,
                                                    )
                                                    .join(', ')}
                                            </p>
                                        ) : null}
                                    </div>
                                ) : null}
                            </section>

                            <div className="grid gap-2 sm:grid-cols-2">
                                <Link
                                    href={showQrMenu.url(table.qr_token)}
                                    className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium text-[#1d1d1d] transition-colors hover:bg-accent"
                                >
                                    Kembali ke Menu
                                </Link>

                                <Button
                                    type="button"
                                    className="w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                    onClick={confirmOrder}
                                    disabled={
                                        processing ||
                                        cartItems.length === 0 ||
                                        customerName.trim() === '' ||
                                        customerPhone.trim() === ''
                                    }
                                >
                                    {processing
                                        ? 'Mengirim pesanan...'
                                        : 'Kirim Pesanan'}
                                </Button>
                            </div>

                            <button
                                ref={submitButtonRef}
                                type="submit"
                                className="hidden"
                                aria-hidden="true"
                            />
                        </>
                    )}
                </Form>
            </main>
        </>
    );
}
