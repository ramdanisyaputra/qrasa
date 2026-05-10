import { Form, Head, Link } from '@inertiajs/react';
import { Minus, Plus, TicketPercent } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import { BrandHead } from '@/components/brand-head';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { branchBrandThemeStyle } from '@/lib/brand-theme';
import { getCurrencyFormatter } from '@/lib/currency';
import {
    guestBrandBorderStyle,
    guestBrandTextStyle,
    guestHeroStyle,
    guestPrimaryButtonStyle,
    guestText,
    normalizeGuestBranding,
} from '@/lib/guest-branding';
import { resolveBestAutomaticPromoPreview } from '@/lib/promo-preview';
import type { ActivePromoPreview } from '@/lib/promo-preview';
import { show as showQrMenu } from '@/routes/qr-menu';
import { store as storeQrOrder } from '@/routes/qr-orders';
import type { BranchBranding } from '@/types';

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
        currency_code: string | null;
    };
    branding: BranchBranding;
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
    branding,
    activePromos,
    taxServiceCharge,
}: Props) {
    const guestBranding = useMemo(
        () => normalizeGuestBranding(branding),
        [branding],
    );
    const t = (key: Parameters<typeof guestText>[1]) =>
        guestText(guestBranding, key);
    const currencyFormatter = useMemo(
        () => getCurrencyFormatter(branch.currency_code),
        [branch.currency_code],
    );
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
            title: t('confirm.title'),
            text: t('confirm.text'),
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: t('confirm.yes'),
            cancelButtonText: t('confirm.cancel'),
            confirmButtonColor: guestBranding.primary_color,
            cancelButtonColor: '#6b7280',
        });

        if (!result.isConfirmed) {
            return;
        }

        submitButtonRef.current?.click();
    };

    return (
        <>
            <BrandHead branding={guestBranding} />
            <Head title={`Manage Cart • ${branch.name}`} />

            <main
                className="qrasa-guest-theme mx-auto min-h-screen w-full max-w-4xl space-y-5 bg-[#fff9fa] p-4 pb-10 md:p-6"
                style={branchBrandThemeStyle(guestBranding)}
            >
                <section
                    className="rounded-2xl border p-5 text-white shadow-sm"
                    style={guestHeroStyle(guestBranding)}
                >
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <p className="font-sans text-xs font-medium tracking-[0.16em] text-white/80 uppercase">
                                {t('menu.ordering')}
                            </p>
                            <h1 className="mt-1 font-sans text-3xl leading-tight font-semibold text-white md:text-[1.9rem]">
                                {t('menu.manageCart')}
                            </h1>
                            <p className="mt-1 text-sm text-white/85">
                                {branch.name} • {t('common.table')} {table.code}
                            </p>
                        </div>
                        <img
                            src={guestBranding.logo_url}
                            alt={branch.name}
                            className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain p-2"
                            onError={(event) => {
                                event.currentTarget.style.display = 'none';
                            }}
                        />
                    </div>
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
                                        {t('cart.empty')}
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
                                                            Notes: {item.notes}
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
                                                    {t('cart.delete')}
                                                </button>
                                            </div>

                                            <div className="mt-2 flex items-center justify-between">
                                                <p
                                                    className="text-sm font-semibold"
                                                    style={guestBrandTextStyle(
                                                        guestBranding,
                                                    )}
                                                >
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
                                                        className="rounded-lg border border-input bg-white p-2"
                                                        style={{
                                                            ...guestBrandBorderStyle(),
                                                            ...guestBrandTextStyle(
                                                                guestBranding,
                                                            ),
                                                        }}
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
                                                        className="rounded-lg border border-input bg-white p-2"
                                                        style={{
                                                            ...guestBrandBorderStyle(),
                                                            ...guestBrandTextStyle(
                                                                guestBranding,
                                                            ),
                                                        }}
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
                                        {t('cart.customerName')}
                                    </Label>
                                    <Input
                                        id="customer_name"
                                        name="customer_name"
                                        value={customerName}
                                        onChange={(event) =>
                                            setCustomerName(event.target.value)
                                        }
                                        placeholder={t('cart.required')}
                                    />
                                    <InputError
                                        message={errors.customer_name}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="customer_phone">
                                        {t('cart.phone')}
                                    </Label>
                                    <Input
                                        id="customer_phone"
                                        name="customer_phone"
                                        value={customerPhone}
                                        onChange={(event) =>
                                            setCustomerPhone(event.target.value)
                                        }
                                        placeholder={t('cart.required')}
                                    />
                                    <InputError
                                        message={errors.customer_phone}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="notes">
                                        {t('cart.orderNotes')}
                                    </Label>
                                    <textarea
                                        id="notes"
                                        name="notes"
                                        value={orderNotes}
                                        onChange={(event) =>
                                            setOrderNotes(event.target.value)
                                        }
                                        rows={3}
                                        className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-[#1f2937] transition outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                                        placeholder="Optional"
                                    />
                                    <InputError message={errors.notes} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="promo_code">
                                        {t('cart.promoCode')}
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
                                        placeholder="Example: PROMO10"
                                    />
                                    <p className="text-xs text-neutral-500">
                                        {t('cart.promoCodeHelp')}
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
                                        <TicketPercent
                                            className="size-4"
                                            style={guestBrandTextStyle(
                                                guestBranding,
                                            )}
                                        />
                                        <p className="text-sm font-semibold text-[#1d1d1d]">
                                            {t('cart.activePromo')}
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
                                                    <span
                                                        className="rounded-full bg-[#fdeef1] px-2 py-0.5 text-[11px] font-medium"
                                                        style={guestBrandTextStyle(
                                                            guestBranding,
                                                        )}
                                                    >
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
                                            {cartItems.length}{' '}
                                            {t('cart.selectedItems')}
                                        </span>
                                        <span>
                                            {currencyFormatter.format(subtotal)}
                                        </span>
                                    </div>
                                    {automaticDiscountAmount > 0 ? (
                                        <div className="flex items-center justify-between gap-3 text-[#0d8f4a]">
                                            <span>
                                                {t('cart.promoDiscount')}
                                            </span>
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
                                            <span>{t('cart.tax')}</span>
                                            <span>
                                                {currencyFormatter.format(
                                                    estimatedTaxAmount,
                                                )}
                                            </span>
                                        </div>
                                    ) : null}
                                    {estimatedServiceAmount > 0 ? (
                                        <div className="flex items-center justify-between gap-3 text-neutral-600">
                                            <span>
                                                {t('cart.serviceCharge')}
                                            </span>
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
                                                {t('cart.estimatedTotal')}
                                            </span>
                                            <span className="text-lg font-semibold text-[#1d1d1d]">
                                                {currencyFormatter.format(
                                                    estimatedTotal,
                                                )}
                                            </span>
                                        </div>
                                        {promoCode.trim() !== '' ? (
                                            <p className="mt-1 text-xs text-neutral-500">
                                                {t('cart.manualPromoNote')}
                                            </p>
                                        ) : null}
                                    </div>
                                </div>
                                {automaticPromoPreview ? (
                                    <div className="mt-3 rounded-lg border border-[#d6efe0] bg-[#f3fbf6] px-3 py-2">
                                        <p className="text-xs font-semibold text-[#0d8f4a]">
                                            {t('cart.promoAutomaticallyActive')}
                                            : {automaticPromoPreview.name}
                                        </p>
                                        <p className="mt-1 text-xs text-neutral-600">
                                            {automaticPromoPreview.summary}
                                        </p>
                                        <p className="mt-1 text-sm font-semibold text-[#0d8f4a]">
                                            {t('cart.save')}{' '}
                                            {currencyFormatter.format(
                                                automaticPromoPreview.discount_amount,
                                            )}
                                        </p>
                                        {automaticPromoPreview.bonus_items
                                            .length > 0 ? (
                                            <p className="mt-1 text-xs text-neutral-600">
                                                {t('cart.bonus')}:{' '}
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
                                    {t('cart.backToMenu')}
                                </Link>

                                <Button
                                    type="button"
                                    className="w-full text-white"
                                    style={guestPrimaryButtonStyle(
                                        guestBranding,
                                    )}
                                    onClick={confirmOrder}
                                    disabled={
                                        processing ||
                                        cartItems.length === 0 ||
                                        customerName.trim() === '' ||
                                        customerPhone.trim() === ''
                                    }
                                >
                                    {processing
                                        ? t('cart.sendingOrder')
                                        : t('cart.sendOrder')}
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
