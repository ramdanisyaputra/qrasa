import { Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { BrandHead } from '@/components/brand-head';
import { branchBrandThemeStyle } from '@/lib/brand-theme';
import { home } from '@/routes';
import type { AuthLayoutProps, BranchBranding } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { branding, name } = usePage().props as {
        branding?: BranchBranding;
        name: string;
    };

    return (
        <div
            className="qrasa-auth-theme relative grid min-h-svh grid-cols-1 bg-[#fff7f8] text-[#1a1a1a] lg:grid-cols-2"
            style={branchBrandThemeStyle(branding)}
        >
            <BrandHead branding={branding} />
            <div className="relative hidden h-full overflow-hidden lg:flex">
                <div className="absolute inset-0 bg-[linear-gradient(145deg,#8f1024_0%,#b11226_50%,#d9364f_100%)]" />
                <div className="absolute top-16 -left-16 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
                <div className="absolute right-[-80px] bottom-[-70px] h-72 w-72 rounded-full bg-black/20 blur-3xl" />

                <div className="relative z-10 flex h-full w-full flex-col justify-between p-12 text-white">
                    <Link
                        href={home()}
                        className="flex items-center gap-3 text-lg font-semibold"
                    >
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20">
                            <AppLogoIcon className="size-7 fill-current text-white" />
                        </div>
                        <div>
                            <p className="leading-tight font-semibold">QRasa</p>
                            <p className="text-xs text-white/80">{name}</p>
                        </div>
                    </Link>

                    <div className="space-y-6">
                        <p className="inline-flex rounded-full border border-white/25 bg-white/10 px-4 py-1 text-xs font-medium tracking-[0.1em] uppercase">
                            POS + QR Ordering
                        </p>
                        <h2 className="max-w-xl text-4xl leading-tight font-semibold tracking-tight">
                            Manage multi-branch restaurants from one dashboard.
                        </h2>
                        <ul className="space-y-3 text-sm text-white/90">
                            <li>
                                Real-time order board for cashier and kitchen
                                teams.
                            </li>
                            <li>
                                Control tables, payments, and daily performance.
                            </li>
                            <li>Ready for the owner AI assistant.</li>
                        </ul>
                    </div>
                </div>
            </div>

            <div className="flex w-full items-center justify-center px-6 py-10 sm:px-8 lg:px-10">
                <div className="w-full max-w-md rounded-2xl border border-[#efd2d7] bg-white/95 p-6 text-[#1a1a1a] shadow-[0_30px_70px_-45px_rgba(177,18,38,0.6)] backdrop-blur sm:p-8">
                    <Link
                        href={home()}
                        className="mb-6 flex items-center justify-center gap-2 lg:hidden"
                    >
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#b11226] text-white">
                            <AppLogoIcon className="size-5 fill-current text-white" />
                        </div>
                        <span className="text-sm font-semibold text-[#141414]">
                            QRasa
                        </span>
                    </Link>

                    <div className="mb-6 flex flex-col gap-2 text-left">
                        <h1 className="text-2xl font-semibold tracking-tight text-[#141414]">
                            {title}
                        </h1>
                        <p className="text-sm text-balance text-neutral-600">
                            {description}
                        </p>
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
