import { Link, usePage } from '@inertiajs/react';
import {
    BadgeDollarSign,
    Building2,
    LayoutGrid,
    NotebookText,
    Package,
    ScanLine,
    ShieldCheck,
    Table,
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
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import { index as branchesIndex } from '@/routes/branches';
import { index as diningTablesIndex } from '@/routes/dining-tables';
import { index as menuIndex } from '@/routes/menu';
import { index as ordersIndex } from '@/routes/orders';
import { index as paymentsIndex } from '@/routes/payments';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const page = usePage();
    const dashboardUrl = page.props.currentTeam
        ? dashboard(page.props.currentTeam.slug)
        : '/';
    const branchesUrl = page.props.currentTeam
        ? branchesIndex(page.props.currentTeam.slug)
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

    const mainNavItems: NavItem[] = [
        {
            title: 'Overview',
            href: dashboardUrl,
            icon: LayoutGrid,
        },
        {
            title: 'Branches',
            href: branchesUrl,
            icon: Building2,
        },
        {
            title: 'Tables',
            href: diningTablesUrl,
            icon: Table,
        },
        {
            title: 'Menu',
            href: menuUrl,
            icon: NotebookText,
        },
        {
            title: 'QR Orders',
            href: ordersUrl,
            icon: ScanLine,
        },
        {
            title: 'Kitchen Board',
            href: dashboardUrl,
            icon: UtensilsCrossed,
        },
        {
            title: 'Payments',
            href: paymentsUrl,
            icon: BadgeDollarSign,
        },
        {
            title: 'Inventory',
            href: dashboardUrl,
            icon: Package,
        },
    ];

    const footerNavItems: NavItem[] = [
        {
            title: 'System Status',
            href: dashboardUrl,
            icon: ShieldCheck,
        },
    ];

    return (
        <Sidebar collapsible="icon" variant="inset" className="border-r-0">
            <SidebarHeader className="gap-3 border-b border-[#edd5da] p-3">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="rounded-xl border border-[#edd8dd] bg-white shadow-sm"
                        >
                            <Link href={dashboardUrl} prefetch>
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

            <SidebarFooter className="border-t border-[#edd5da] p-3">
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
