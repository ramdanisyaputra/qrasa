import { usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const isOpen = usePage().props.sidebarOpen;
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
            root.classList.remove(
                'qrasa-page-scrollbar',
                'is-page-scrolling',
            );

            if (pageScrollTimeout.current !== null) {
                clearTimeout(pageScrollTimeout.current);
            }
        };
    }, []);

    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    return <SidebarProvider defaultOpen={isOpen}>{children}</SidebarProvider>;
}
