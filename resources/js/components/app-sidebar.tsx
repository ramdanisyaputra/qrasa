import { Link, usePage } from '@inertiajs/react';
import {
    BadgeDollarSign,
    Building2,
    LayoutGrid,
    NotebookText,
    ScanLine,
    ShieldCheck,
    Table,
    Users,
    UtensilsCrossed,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { TeamSwitcher } from '@/components/team-switcher';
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
import { edit as teamsEdit } from '@/routes/teams';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const page = usePage();
    const { setOpenMobile } = useSidebar();
    const dashboardUrl = page.props.currentTeam
        ? dashboard(page.props.currentTeam.slug)
        : '/';
    const branchesUrl = page.props.currentTeam
        ? branchesIndex(page.props.currentTeam.slug)
        : dashboardUrl;
    const teamSettingsUrl = page.props.currentTeam
        ? teamsEdit(page.props.currentTeam.slug)
        : dashboardUrl;
    const diningTablesUrl = page.props.currentTeam
        ? diningTablesIndex(page.props.currentTeam.slug)
        : dashboardUrl;
    const menuUrl = page.props.currentTeam
        ? menuIndex(page.props.currentTeam.slug)
        : dashboardUrl;
    const ordersUrl = page.props.currentTeam
        ? ordersIndex(page.props.currentTeam.slug)
        : dashboardUrl;
    const paymentsUrl = page.props.currentTeam
        ? paymentsIndex(page.props.currentTeam.slug)
        : dashboardUrl;
    const kitchenUrl = page.props.currentTeam
        ? kitchenIndex(page.props.currentTeam.slug)
        : dashboardUrl;

    const mainNavItems: NavItem[] = [
        {
            title: 'Ringkasan',
            href: dashboardUrl,
            icon: LayoutGrid,
        },
        {
            title: 'Pengaturan Tim',
            href: teamSettingsUrl,
            icon: Users,
        },
        {
            title: 'Cabang',
            href: branchesUrl,
            icon: Building2,
        },
        {
            title: 'Meja',
            href: diningTablesUrl,
            icon: Table,
        },
        {
            title: 'Menu',
            href: menuUrl,
            icon: NotebookText,
        },
        {
            title: 'Pesanan QR',
            href: ordersUrl,
            icon: ScanLine,
        },
        {
            title: 'Papan Dapur',
            href: kitchenUrl,
            icon: UtensilsCrossed,
        },
        {
            title: 'Pembayaran',
            href: paymentsUrl,
            icon: BadgeDollarSign,
        },
    ];

    const footerNavItems: NavItem[] = [
        {
            title: 'Status Sistem',
            href: dashboardUrl,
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
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="rounded-xl border border-white/35 bg-white text-[#7d1120] shadow-sm"
                        >
                            <Link
                                href={dashboardUrl}
                                prefetch
                                onClick={() => setOpenMobile(false)}
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <TeamSwitcher />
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
