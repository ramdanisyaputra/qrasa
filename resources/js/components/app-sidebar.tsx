import { Link, usePage } from '@inertiajs/react';
import {
    BadgeDollarSign,
    Building2,
    LayoutGrid,
    NotebookText,
    ScanLine,
    ShieldCheck,
    ShoppingCart,
    Table,
    UtensilsCrossed,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import { index as branchesIndex } from '@/routes/branches';
import { index as diningTablesIndex } from '@/routes/dining-tables';
import { index as kitchenIndex } from '@/routes/kitchen';
import { index as menuIndex } from '@/routes/menu';
import { index as ordersIndex } from '@/routes/orders';
import { index as paymentsIndex } from '@/routes/payments';
import { index as cashierOrdersIndex } from '@/routes/cashier-orders';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { setOpenMobile } = useSidebar();

    const page = usePage().props as {
        auth?: {
            permissions?: {
                canManageBranches?: boolean;
            };
            notifications?: {
                newQrOrdersCount?: number;
            };
        };
    };

    const canManageBranches = page.auth?.permissions?.canManageBranches ?? false;
    const newQrOrdersCount = page.auth?.notifications?.newQrOrdersCount ?? 0;

    const mainNavItems: NavItem[] = [
        {
            title: 'Ringkasan',
            href: dashboard(),
            icon: LayoutGrid,
        },
        ...(canManageBranches
            ? [
                {
                    title: 'Cabang',
                    href: branchesIndex(),
                    icon: Building2,
                },
            ]
            : []),
        {
            title: 'Meja',
            href: diningTablesIndex(),
            icon: Table,
        },
        {
            title: 'Menu',
            href: menuIndex(),
            icon: NotebookText,
        },
        {
            title: 'Pesanan QR',
            href: ordersIndex(),
            icon: ScanLine,
            badge: newQrOrdersCount,
        },
        {
            title: 'Pesanan Kasir',
            href: cashierOrdersIndex(),
            icon: ShoppingCart,
        },
        {
            title: 'Papan Dapur',
            href: kitchenIndex(),
            icon: UtensilsCrossed,
        },
        {
            title: 'Pembayaran',
            href: paymentsIndex(),
            icon: BadgeDollarSign,
        },
    ];

    const footerNavItems: NavItem[] = [
        {
            title: 'Status Sistem',
            href: dashboard(),
            icon: ShieldCheck,
        },
    ];

    return (
        <Sidebar
            collapsible="icon"
            variant="inset"
            className="border-r-0 bg-gradient-to-b from-[#b11226] to-[#8f1020] [&_[data-sidebar=sidebar]]:bg-gradient-to-b [&_[data-sidebar=sidebar]]:from-[#b11226] [&_[data-sidebar=sidebar]]:to-[#8f1020] [&_[data-sidebar=sidebar]]:text-[#fff4f6]"
        >
            <SidebarHeader className="gap-3 border-b border-white/25 p-3">
                <SidebarMenu className="w-full">
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="h-16 rounded-xl border border-white/35 bg-white text-[#7d1120] shadow-sm"
                        >
                            <Link
                                href={dashboard()}
                                prefetch
                                className="flex w-full items-center justify-center"
                                onClick={() => setOpenMobile(false)}
                            >
                                <AppLogo
                                    containerClassName="flex h-12 w-12 items-center justify-center"
                                    iconClassName="h-11 w-11 object-contain"
                                />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="px-1 py-2">
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter className="border-t border-white/25 p-3">
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
