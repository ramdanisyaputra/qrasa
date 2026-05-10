import { Head, Link } from '@inertiajs/react';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BrandHead } from '@/components/brand-head';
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
import { show as showQrCart } from '@/routes/qr-cart';
import type { BranchBranding } from '@/types';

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
        currency_code: string | null;
    };
    branding: BranchBranding;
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

const getDefaultSelectedOptions = (
    menuItem: MenuItem,
): Record<string, string> =>
    Object.fromEntries(
        menuItem.customization_options
            .filter((option) => option.values.length > 0)
            .map((option) => [option.label, option.values[0]]),
    );

const serializeSelectedOptions = (
    selectedOptions: Record<string, string>,
): string =>
    Object.entries(selectedOptions)
        .sort(([leftLabel], [rightLabel]) =>
            leftLabel.localeCompare(rightLabel, 'id-ID'),
        )
        .map(([label, value]) => `${label}=${value}`)
        .join('|');

const buildCartKey = (
    menuItemId: number,
    selectedOptions: Record<string, string>,
): string => `${menuItemId}:${serializeSelectedOptions(selectedOptions)}`;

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

export default function QrMenu({ table, branch, branding, categories }: Props) {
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
    const [welcomeName, setWelcomeName] = useState('');
    const [welcomePhone, setWelcomePhone] = useState('');
    const [hasEnteredGuestInfo, setHasEnteredGuestInfo] = useState(false);
    const [welcomeError, setWelcomeError] = useState('');
    const [search, setSearch] = useState('');
    const [activeCategoryId, setActiveCategoryId] = useState<'all' | number>(
        'all',
    );
    const [activeItemId, setActiveItemId] = useState<number | null>(null);
    const [activeItemQuantity, setActiveItemQuantity] = useState(1);
    const [activeItemNotes, setActiveItemNotes] = useState('');
    const [activeItemSelectedOptions, setActiveItemSelectedOptions] = useState<
        Record<string, string>
    >({});
    const [cart, setCart] = useState<Record<string, CartLine>>({});
    const [isClientReady, setIsClientReady] = useState(false);

    useEffect(() => {
        const profile = readGuestProfile(table.qr_token);
        const nextCart = readGuestCart(table.qr_token);
        let isActive = true;

        queueMicrotask(() => {
            if (!isActive) {
                return;
            }

            setWelcomeName(profile?.name ?? '');
            setWelcomePhone(profile?.phone ?? '');
            setHasEnteredGuestInfo(profile !== null);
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
                activeCategoryId === 'all' ||
                item.category_id === activeCategoryId;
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
            totals[item.menu_item_id] =
                (totals[item.menu_item_id] ?? 0) + item.quantity;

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
        selectedOptions: Record<string, string> = getDefaultSelectedOptions(
            menuItem,
        ),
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
        const mergedNotes =
            activeItemNotes.trim() !== ''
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

    const submitGuestIdentity = () => {
        const trimmedName = welcomeName.trim();
        const trimmedPhone = welcomePhone.trim();

        if (trimmedName === '' || trimmedPhone === '') {
            setWelcomeError(t('menu.welcomeError'));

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

        setHasEnteredGuestInfo(true);
        setWelcomeError('');
    };

    return (
        <>
            <BrandHead branding={guestBranding} />
            <Head title={`Menu QR • ${branch.name}`} />

            <main
                className="qrasa-guest-theme mx-auto min-h-screen w-full max-w-4xl space-y-4 bg-[#fff9fa] p-3 pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:space-y-5 md:px-6 md:pt-6 md:pb-[calc(8.5rem+env(safe-area-inset-bottom))]"
                style={branchBrandThemeStyle(guestBranding)}
            >
                <section
                    className="rounded-2xl border p-4 text-white shadow-sm md:p-5"
                    style={guestHeroStyle(guestBranding)}
                >
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <p className="font-sans text-xs font-medium tracking-[0.16em] text-white/80 uppercase">
                                {t('menu.ordering')}
                            </p>
                            <h1 className="mt-1 font-sans text-2xl leading-tight font-semibold break-words text-white md:text-[1.65rem]">
                                {branch.name}
                            </h1>
                            <p className="mt-1 text-sm text-white/85">
                                {t('common.table')} {table.code}
                                {branch.address ? ` • ${branch.address}` : ''}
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

                {!hasEnteredGuestInfo ? (
                    <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <h2 className="text-xl font-semibold text-[#1d1d1d]">
                            {t('menu.welcome')}
                        </h2>
                        <p className="mt-1 text-sm text-neutral-600">
                            {t('menu.welcomeDescription')}
                        </p>

                        <div className="mt-4 grid gap-3">
                            <div className="grid gap-2">
                                <Label htmlFor="welcome_name">
                                    {t('common.name')}
                                </Label>
                                <Input
                                    id="welcome_name"
                                    value={welcomeName}
                                    onChange={(event) =>
                                        setWelcomeName(event.target.value)
                                    }
                                    placeholder="Example: Budi"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="welcome_phone">
                                    {t('common.phone')}
                                </Label>
                                <Input
                                    id="welcome_phone"
                                    value={welcomePhone}
                                    onChange={(event) =>
                                        setWelcomePhone(event.target.value)
                                    }
                                    placeholder="Example: 081234567890"
                                />
                            </div>

                            {welcomeError ? (
                                <InputError message={welcomeError} />
                            ) : null}

                            <Button
                                type="button"
                                className="w-full text-white"
                                style={guestPrimaryButtonStyle(guestBranding)}
                                onClick={submitGuestIdentity}
                            >
                                {t('menu.startOrder')}
                            </Button>
                        </div>
                    </section>
                ) : null}

                {hasEnteredGuestInfo ? (
                    <>
                        <section className="space-y-4">
                            {categories.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                                    {t('menu.empty')}
                                </p>
                            ) : null}

                            {categories.length > 0 ? (
                                <>
                                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="menu_search">
                                                {t('menu.search')}
                                            </Label>
                                            <Input
                                                id="menu_search"
                                                value={search}
                                                onChange={(event) =>
                                                    setSearch(
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder={t(
                                                    'menu.searchPlaceholder',
                                                )}
                                            />
                                        </div>

                                        <div className="mt-3 overflow-x-auto pb-1">
                                            <div className="flex w-max items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setActiveCategoryId(
                                                            'all',
                                                        )
                                                    }
                                                    className="rounded-full border px-3 py-1.5 text-xs font-medium"
                                                    style={
                                                        activeCategoryId ===
                                                        'all'
                                                            ? {
                                                                  borderColor:
                                                                      guestBranding.primary_color,
                                                                  backgroundColor:
                                                                      guestBranding.primary_color,
                                                                  color: '#ffffff',
                                                              }
                                                            : {
                                                                  ...guestBrandBorderStyle(),
                                                                  color: guestBranding.primary_color,
                                                              }
                                                    }
                                                >
                                                    {t('menu.all')}
                                                </button>

                                                {categories.map((category) => (
                                                    <button
                                                        key={category.id}
                                                        type="button"
                                                        onClick={() =>
                                                            setActiveCategoryId(
                                                                category.id,
                                                            )
                                                        }
                                                        className="rounded-full border px-3 py-1.5 text-xs font-medium"
                                                        style={
                                                            activeCategoryId ===
                                                            category.id
                                                                ? {
                                                                      borderColor:
                                                                          guestBranding.primary_color,
                                                                      backgroundColor:
                                                                          guestBranding.primary_color,
                                                                      color: '#ffffff',
                                                                  }
                                                                : {
                                                                      ...guestBrandBorderStyle(),
                                                                      color: guestBranding.primary_color,
                                                                  }
                                                        }
                                                    >
                                                        {category.name}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {visibleMenuItems.length === 0 ? (
                                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-4 py-6 text-sm text-neutral-600">
                                            {t('menu.noMatch')}
                                        </p>
                                    ) : (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {visibleMenuItems.map((item) => {
                                                const quantity =
                                                    itemQuantities[item.id] ??
                                                    0;

                                                return (
                                                    <article
                                                        key={item.id}
                                                        className="rounded-xl border border-[#f0dde1] bg-white p-3"
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            {resolveImageUrl(
                                                                item.image_url,
                                                            ) ? (
                                                                <img
                                                                    src={
                                                                        resolveImageUrl(
                                                                            item.image_url,
                                                                        ) ??
                                                                        undefined
                                                                    }
                                                                    alt={
                                                                        item.name
                                                                    }
                                                                    className="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24"
                                                                    loading="lazy"
                                                                    onError={(
                                                                        event,
                                                                    ) => {
                                                                        event.currentTarget.style.display =
                                                                            'none';
                                                                    }}
                                                                />
                                                            ) : (
                                                                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-[#fff3f5] text-[11px] text-neutral-500 sm:h-24 sm:w-24">
                                                                    {t(
                                                                        'menu.noImage',
                                                                    )}
                                                                </div>
                                                            )}

                                                            <div className="min-w-0 flex-1 space-y-2">
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div className="min-w-0">
                                                                        <h3 className="line-clamp-2 text-[0.97rem] leading-snug font-medium text-[#1d1d1d]">
                                                                            {
                                                                                item.name
                                                                            }
                                                                        </h3>
                                                                        <p className="text-xs text-neutral-500">
                                                                            {
                                                                                item.category_name
                                                                            }
                                                                        </p>
                                                                    </div>
                                                                    <p
                                                                        className="shrink-0 text-sm font-semibold"
                                                                        style={guestBrandTextStyle(
                                                                            guestBranding,
                                                                        )}
                                                                    >
                                                                        {currencyFormatter.format(
                                                                            item.price,
                                                                        )}
                                                                    </p>
                                                                </div>

                                                                {item.description ? (
                                                                    <p className="line-clamp-2 text-sm text-neutral-600">
                                                                        {
                                                                            item.description
                                                                        }
                                                                    </p>
                                                                ) : null}

                                                                <div className="flex items-center justify-between gap-2">
                                                                    {quantity >
                                                                    0 ? (
                                                                        <p className="text-xs font-medium text-neutral-500">
                                                                            {
                                                                                quantity
                                                                            }{' '}
                                                                            {t(
                                                                                'menu.inCart',
                                                                            )}
                                                                        </p>
                                                                    ) : (
                                                                        <span />
                                                                    )}

                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        onClick={() =>
                                                                            openItemDetail(
                                                                                item,
                                                                            )
                                                                        }
                                                                    >
                                                                        <Plus className="size-4" />
                                                                        {t(
                                                                            'menu.add',
                                                                        )}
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

                        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#efd3d8] bg-white/95 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
                            <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs text-neutral-500">
                                        {t('menu.yourCart')}
                                    </p>
                                    <p className="text-sm font-semibold text-[#1d1d1d]">
                                        {cartItems.length} {t('menu.variants')}{' '}
                                        • {currencyFormatter.format(subtotal)}
                                    </p>
                                </div>
                                <Link
                                    href={showQrCart.url(table.qr_token)}
                                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-md px-4 text-sm font-medium whitespace-nowrap text-white transition-colors"
                                    style={guestPrimaryButtonStyle(
                                        guestBranding,
                                    )}
                                >
                                    {t('menu.manageCart')}
                                </Link>
                            </div>
                        </div>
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
                                setActiveItemSelectedOptions(
                                    getDefaultSelectedOptions(activeItem),
                                );
                            }
                        }
                    }}
                >
                    <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-lg">
                        {activeItem ? (
                            <>
                                <DialogHeader>
                                    <DialogTitle>{activeItem.name}</DialogTitle>
                                    <DialogDescription>
                                        {activeItem.category_name}
                                    </DialogDescription>
                                </DialogHeader>

                                {resolveImageUrl(activeItem.image_url) ? (
                                    <img
                                        src={
                                            resolveImageUrl(
                                                activeItem.image_url,
                                            ) ?? undefined
                                        }
                                        alt={activeItem.name}
                                        className="max-h-[52dvh] w-full rounded-lg bg-[#12090b] object-contain"
                                        loading="lazy"
                                        onError={(event) => {
                                            event.currentTarget.style.display =
                                                'none';
                                        }}
                                    />
                                ) : null}

                                {activeItem.description ? (
                                    <p className="text-sm text-neutral-600">
                                        {activeItem.description}
                                    </p>
                                ) : null}

                                <p
                                    className="text-sm font-semibold"
                                    style={guestBrandTextStyle(guestBranding)}
                                >
                                    {currencyFormatter.format(activeItem.price)}
                                </p>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setActiveItemQuantity((previous) =>
                                                Math.max(1, previous - 1),
                                            )
                                        }
                                        className="rounded-lg border border-input bg-white p-2"
                                        style={{
                                            ...guestBrandBorderStyle(),
                                            ...guestBrandTextStyle(
                                                guestBranding,
                                            ),
                                        }}
                                        aria-label={`Decrease ${activeItem.name}`}
                                    >
                                        <Minus className="size-4" />
                                    </button>
                                    <span className="min-w-8 text-center text-sm font-semibold text-[#1d1d1d]">
                                        {activeItemQuantity}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setActiveItemQuantity(
                                                (previous) => previous + 1,
                                            )
                                        }
                                        className="rounded-lg border border-input bg-white p-2"
                                        style={{
                                            ...guestBrandBorderStyle(),
                                            ...guestBrandTextStyle(
                                                guestBranding,
                                            ),
                                        }}
                                        aria-label={`Add ${activeItem.name}`}
                                    >
                                        <Plus className="size-4" />
                                    </button>
                                </div>

                                <div className="grid gap-3">
                                    {(activeItem.customization_options ?? [])
                                        .filter(
                                            (option) =>
                                                option.values.length > 0,
                                        )
                                        .map((option, index) => (
                                            <div
                                                key={`${activeItem.id}-${option.label}-${index}`}
                                                className="grid gap-2"
                                            >
                                                <Label
                                                    htmlFor={`qr_item_option_${index}`}
                                                >
                                                    {option.label}
                                                </Label>
                                                <select
                                                    id={`qr_item_option_${index}`}
                                                    value={
                                                        activeItemSelectedOptions[
                                                            option.label
                                                        ] ??
                                                        option.values[0] ??
                                                        ''
                                                    }
                                                    onChange={(event) => {
                                                        setActiveItemSelectedOptions(
                                                            (previous) => ({
                                                                ...previous,
                                                                [option.label]:
                                                                    event.target
                                                                        .value,
                                                            }),
                                                        );
                                                    }}
                                                    className="h-10 rounded-md border border-input bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                                                >
                                                    {option.values.map(
                                                        (value) => (
                                                            <option
                                                                key={`${option.label}-${value}`}
                                                                value={value}
                                                            >
                                                                {value}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </div>
                                        ))}

                                    <div className="grid gap-2">
                                        <Label htmlFor="qr_item_note">
                                            {t('menu.itemNotes')}
                                        </Label>
                                        <Input
                                            id="qr_item_note"
                                            value={activeItemNotes}
                                            onChange={(event) =>
                                                setActiveItemNotes(
                                                    event.target.value,
                                                )
                                            }
                                            placeholder={t(
                                                'menu.itemNotesPlaceholder',
                                            )}
                                        />
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    className="w-full text-white"
                                    style={guestPrimaryButtonStyle(
                                        guestBranding,
                                    )}
                                    onClick={commitActiveItemToCart}
                                >
                                    {t('menu.addToCart')}
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full"
                                    onClick={() => setActiveItemId(null)}
                                >
                                    {t('menu.close')}
                                </Button>
                            </>
                        ) : null}
                    </DialogContent>
                </Dialog>
            </main>
        </>
    );
}
