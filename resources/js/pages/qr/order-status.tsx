import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Clock3, UtensilsCrossed } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { BrandHead } from '@/components/brand-head';
import { branchBrandThemeStyle } from '@/lib/brand-theme';
import { getCurrencyFormatter } from '@/lib/currency';
import { getEcho } from '@/lib/echo';
import {
    guestBrandTextStyle,
    guestHeroStyle,
    guestPrimaryButtonStyle,
    guestText,
    normalizeGuestBranding,
} from '@/lib/guest-branding';
import { show as showQrMenu } from '@/routes/qr-menu';
import type { BranchBranding } from '@/types';

type OrderLine = {
    id: number;
    item_name: string;
    quantity: number;
    unit_price: number;
    line_subtotal: number;
    notes: string | null;
};

type StatusTimeline = {
    from_status: string | null;
    to_status: string;
    to_status_label: string;
    changed_at: string | null;
    changed_by: string | null;
};

type Props = {
    table: {
        code: string;
        qr_token: string;
    };
    branch: {
        name: string | null;
        currency_code: string | null;
    };
    branding: BranchBranding;
    order: {
        public_token: string;
        order_number: string;
        status: string;
        status_label: string;
        customer_name: string | null;
        notes: string | null;
        subtotal: number;
        discount_amount: number;
        tax_amount: number;
        service_amount: number;
        total_amount: number;
        applied_promo_name: string | null;
        applied_promo_summary: string | null;
        placed_at: string | null;
        items: OrderLine[];
    };
    statusTimeline: StatusTimeline[];
};

export default function QrOrderStatus({
    table,
    branch,
    branding,
    order,
    statusTimeline,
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
    const dateLocale = guestBranding.guest_language === 'id' ? 'id-ID' : 'en';

    useEffect(() => {
        const echo = getEcho();

        if (echo === null) {
            return;
        }

        const channelName = `qr-orders.${table.qr_token}.${order.public_token}`;
        const channel = echo.channel(channelName);

        const handleQrOrderUpdated = (): void => {
            router.reload({
                only: ['order', 'statusTimeline'],
            });
        };

        channel.listen('.qr-order.updated', handleQrOrderUpdated);

        return () => {
            channel.stopListening('.qr-order.updated', handleQrOrderUpdated);
            echo.leaveChannel(channelName);
        };
    }, [order.public_token, table.qr_token]);

    return (
        <>
            <BrandHead branding={guestBranding} />
            <Head title={`Order Status • ${order.order_number}`} />

            <main
                className="qrasa-guest-theme mx-auto min-h-screen w-full max-w-3xl space-y-5 bg-[#fff9fa] p-4 pb-24 md:p-6"
                style={branchBrandThemeStyle(guestBranding)}
            >
                <section
                    className="rounded-2xl border p-5 text-white shadow-sm"
                    style={guestHeroStyle(guestBranding)}
                >
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <p className="font-sans text-xs font-medium tracking-[0.16em] text-white/80 uppercase">
                                {t('status.orderSent')}
                            </p>
                            <h1 className="mt-1 font-sans text-3xl leading-tight font-semibold text-white md:text-[2.1rem]">
                                {order.order_number}
                            </h1>
                            <p className="mt-1 text-sm text-white/90">
                                {branch.name ?? t('status.branch')} •{' '}
                                {t('common.table')} {table.code}
                            </p>
                        </div>
                        <img
                            src={guestBranding.logo_url}
                            alt={branch.name ?? 'Branch'}
                            className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain p-2"
                            onError={(event) => {
                                event.currentTarget.style.display = 'none';
                            }}
                        />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span
                            className="rounded-full bg-white px-3 py-1 text-xs font-semibold"
                            style={guestBrandTextStyle(guestBranding)}
                        >
                            {order.status_label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/45 bg-white/12 px-3 py-1 text-xs text-white/90">
                            <Clock3 className="size-3.5 text-white/90" />
                            {order.placed_at
                                ? new Date(order.placed_at).toLocaleString(
                                      dateLocale,
                                  )
                                : '-'}
                        </span>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                    <h2 className="text-lg font-semibold text-[#1d1d1d]">
                        {t('status.orderDetails')}
                    </h2>

                    <div className="mt-3 space-y-2">
                        {order.items.map((item) => (
                            <article
                                key={item.id}
                                className="rounded-xl border border-[#f0dde1] bg-[#fffafb] px-3 py-2"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-medium text-[#1d1d1d]">
                                            {item.item_name}
                                        </p>
                                        <p className="text-xs text-neutral-600">
                                            {item.quantity} x{' '}
                                            {currencyFormatter.format(
                                                item.unit_price,
                                            )}
                                        </p>
                                        {item.notes ? (
                                            <p className="mt-1 text-xs text-neutral-500">
                                                {t('menu.itemNotes')}:{' '}
                                                {item.notes}
                                            </p>
                                        ) : null}
                                    </div>
                                    <p className="text-sm font-semibold text-[#1d1d1d]">
                                        {currencyFormatter.format(
                                            item.line_subtotal,
                                        )}
                                    </p>
                                </div>
                            </article>
                        ))}
                    </div>

                    {order.notes ? (
                        <p className="mt-3 rounded-xl border border-[#f0dde1] bg-[#fffafb] px-3 py-2 text-sm text-neutral-700">
                            {t('status.orderNotes')}: {order.notes}
                        </p>
                    ) : null}

                    <div className="mt-3 rounded-xl border border-[#f0dde1] bg-[#fffafb] px-4 py-3">
                        <div className="flex items-center justify-between text-sm text-neutral-600">
                            <span>{t('status.subtotal')}</span>
                            <span>
                                {currencyFormatter.format(order.subtotal)}
                            </span>
                        </div>
                        {order.discount_amount > 0 ? (
                            <div className="mt-2 flex items-center justify-between text-sm text-[#0d8f4a]">
                                <span>Promo Discount</span>
                                <span>
                                    -
                                    {currencyFormatter.format(
                                        order.discount_amount,
                                    )}
                                </span>
                            </div>
                        ) : null}
                        {order.tax_amount > 0 ? (
                            <div className="mt-2 flex items-center justify-between text-sm text-neutral-600">
                                <span>{t('status.tax')}</span>
                                <span>
                                    {currencyFormatter.format(order.tax_amount)}
                                </span>
                            </div>
                        ) : null}
                        {order.service_amount > 0 ? (
                            <div className="mt-2 flex items-center justify-between text-sm text-neutral-600">
                                <span>{t('status.serviceCharge')}</span>
                                <span>
                                    {currencyFormatter.format(
                                        order.service_amount,
                                    )}
                                </span>
                            </div>
                        ) : null}
                        {order.applied_promo_name ? (
                            <div className="mt-2 rounded-lg border border-[#d6efe0] bg-[#f3fbf6] px-3 py-2">
                                <p className="text-xs font-semibold text-[#0d8f4a]">
                                    {t('status.appliedPromo')}:{' '}
                                    {order.applied_promo_name}
                                </p>
                                {order.applied_promo_summary ? (
                                    <p className="mt-1 text-xs text-neutral-600">
                                        {order.applied_promo_summary}
                                    </p>
                                ) : null}
                            </div>
                        ) : null}
                        <div className="mt-3">
                            <p className="text-sm text-neutral-600">
                                {t('status.total')}
                            </p>
                            <p className="text-lg font-semibold text-[#1d1d1d]">
                                {currencyFormatter.format(order.total_amount)}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">
                                {t('status.payAtCashier')}
                            </p>
                        </div>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                    <h2 className="text-lg font-semibold text-[#1d1d1d]">
                        {t('status.progress')}
                    </h2>

                    <div className="mt-3 space-y-3">
                        {statusTimeline.map((statusLog, index) => (
                            <article
                                key={`${statusLog.to_status}-${index}`}
                                className="rounded-xl border border-[#f0dde1] bg-[#fffafb] px-3 py-2"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <p className="inline-flex items-center gap-1 font-medium text-[#1d1d1d]">
                                        <CheckCircle2 className="size-4 text-[#0d8f4a]" />
                                        {statusLog.to_status_label}
                                    </p>
                                    <p className="text-xs text-neutral-500">
                                        {statusLog.changed_at
                                            ? new Date(
                                                  statusLog.changed_at,
                                              ).toLocaleString(dateLocale)
                                            : '-'}
                                    </p>
                                </div>
                                {statusLog.changed_by ? (
                                    <p className="mt-1 text-xs text-neutral-500">
                                        {t('status.updatedBy')}:{' '}
                                        {statusLog.changed_by}
                                    </p>
                                ) : null}
                            </article>
                        ))}
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 text-center">
                    <p className="mb-3 inline-flex items-center gap-1 text-sm text-neutral-600">
                        <UtensilsCrossed className="size-4" />
                        {t('status.wantAddMore')}
                    </p>
                    <br />
                    <Link
                        href={showQrMenu(table.qr_token)}
                        className="inline-flex rounded-xl px-4 py-2 text-sm font-semibold text-white"
                        style={guestPrimaryButtonStyle(guestBranding)}
                    >
                        {t('status.orderAgain')}
                    </Link>
                </section>
            </main>
        </>
    );
}
