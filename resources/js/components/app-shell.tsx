import { usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { AppLocalizationBridge } from '@/components/app-localization-bridge';
import { BrandHead } from '@/components/brand-head';
import { SidebarProvider } from '@/components/ui/sidebar';
import { branchBrandThemeStyle } from '@/lib/brand-theme';
import type { AppVariant, BranchBranding } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const page = usePage();
    const isOpen = page.props.sidebarOpen;
    const branding = page.props.branding as BranchBranding | undefined;
    const pageScrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(
        null,
    );

    useEffect(() => {
        const root = document.documentElement;

        const clearPageScrollState = (): void => {
            root.classList.remove('is-page-scrolling');
            pageScrollTimeout.current = null;
        };

        const handlePageScroll = (): void => {
            root.classList.add('is-page-scrolling');

            if (pageScrollTimeout.current !== null) {
                clearTimeout(pageScrollTimeout.current);
            }

            pageScrollTimeout.current = setTimeout(clearPageScrollState, 900);
        };

        root.classList.add('qrasa-page-scrollbar');
        document.addEventListener('scroll', handlePageScroll, {
            capture: true,
            passive: true,
        });

        return () => {
            document.removeEventListener('scroll', handlePageScroll, {
                capture: true,
            });
            root.classList.remove('qrasa-page-scrollbar', 'is-page-scrolling');

            if (pageScrollTimeout.current !== null) {
                clearTimeout(pageScrollTimeout.current);
            }
        };
    }, []);

    if (variant === 'header') {
        return (
            <div
                className="qrasa-brand-theme flex min-h-screen w-full flex-col"
                style={branchBrandThemeStyle(branding)}
            >
                <BrandHead branding={branding} />
                <AppLocalizationBridge />
                {children}
            </div>
        );
    }

    return (
        <div
            className="qrasa-brand-theme min-h-screen"
            style={branchBrandThemeStyle(branding)}
        >
            <BrandHead branding={branding} />
            <AppLocalizationBridge />
            <SidebarProvider defaultOpen={isOpen}>{children}</SidebarProvider>
        </div>
    );
}
