import { Link, usePage } from '@inertiajs/react';
import {
    ArrowLeftRight,
    BadgeDollarSign,
    BarChart3,
    Building2,
    ChefHat,
    Landmark,
    LayoutGrid,
    NotebookText,
    Package,
    ScanLine,
    ShoppingCart,
    Table,
    TicketPercent,
    Truck,
    UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AppLogo from '@/components/app-logo';
import { BranchScopeSwitcher } from '@/components/branch-scope-switcher';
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
import { useBranchScopedHref } from '@/hooks/use-branch-scoped-href';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as branchesIndex } from '@/routes/branches';
import { index as cashierOrdersIndex } from '@/routes/cashier-orders';
import { index as diningTablesIndex } from '@/routes/dining-tables';
import { index as kitchenIndex } from '@/routes/kitchen';
import { index as menuIndex } from '@/routes/menu';
import { index as ordersIndex } from '@/routes/orders';
import { index as paymentsIndex } from '@/routes/payments';
import { index as promosIndex } from '@/routes/promos';
import { index as supplyChainIngredientsIndex } from '@/routes/supply-chain/ingredients';
import { index as supplyChainRecipesIndex } from '@/routes/supply-chain/recipes';
import { index as supplyChainReportsIndex } from '@/routes/supply-chain/reports';
import { index as stockTransactionsIndex } from '@/routes/supply-chain/stock-transactions';
import { index as suppliersIndex } from '@/routes/supply-chain/suppliers';
import { index as taxServiceChargeIndex } from '@/routes/tax-service-charge';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { setOpenMobile } = useSidebar();
    const { withBranchScope } = useBranchScopedHref();
    const sidebarScrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(
        null,
    );
    const [isSidebarScrolling, setIsSidebarScrolling] = useState(false);

    useEffect(() => {
        return () => {
            if (sidebarScrollTimeout.current !== null) {
                clearTimeout(sidebarScrollTimeout.current);
            }
        };
    }, []);

    const handleSidebarScroll = (): void => {
        setIsSidebarScrolling(true);

        if (sidebarScrollTimeout.current !== null) {
            clearTimeout(sidebarScrollTimeout.current);
        }

        sidebarScrollTimeout.current = setTimeout(() => {
            setIsSidebarScrolling(false);
            sidebarScrollTimeout.current = null;
        }, 900);
    };

    const page = usePage().props as {
        auth?: {
            permissions?: {
                canManageBranches?: boolean;
                canViewReports?: boolean;
                canManageTaxSettings?: boolean;
                canManageSupplyChain?: boolean;
                canManagePromos?: boolean;
            };
            notifications?: {
                newQrOrdersCount?: number;
            };
        };
    };

    const canManageBranches =
        page.auth?.permissions?.canManageBranches ?? false;
    const canViewReports = page.auth?.permissions?.canViewReports ?? false;
    const canManageTaxSettings =
        page.auth?.permissions?.canManageTaxSettings ?? false;
    const canManageSupplyChain =
        page.auth?.permissions?.canManageSupplyChain ?? false;
    const canManagePromos = page.auth?.permissions?.canManagePromos ?? false;
    const newQrOrdersCount = page.auth?.notifications?.newQrOrdersCount ?? 0;

    const mainNavItems: NavItem[] = [
        {
            title: 'Overview',
            href: dashboard(),
            icon: LayoutGrid,
        },
        ...(canManageBranches
            ? [
                  {
                      title: 'Branches',
                      href: branchesIndex(),
                      icon: Building2,
                  },
              ]
            : []),
        {
            title: 'Tables',
            href: diningTablesIndex(),
            icon: Table,
        },
        {
            title: 'Menu',
            href: menuIndex(),
            icon: NotebookText,
        },
        ...(canManagePromos
            ? [
                  {
                      title: 'Promos',
                      href: promosIndex(),
                      icon: TicketPercent,
                  },
              ]
            : []),
        {
            title: 'QR Orders',
            href: ordersIndex(),
            icon: ScanLine,
            badge: newQrOrdersCount,
        },
        {
            title: 'Cashier',
            href: cashierOrdersIndex(),
            icon: ShoppingCart,
        },
        {
            title: 'Kitchen',
            href: kitchenIndex(),
            icon: UtensilsCrossed,
        },
        {
            title: 'Payments',
            href: paymentsIndex(),
            icon: BadgeDollarSign,
        },
        ...(canManageTaxSettings
            ? [
                  {
                      title: 'Tax & Service',
                      href: taxServiceChargeIndex(),
                      icon: Landmark,
                  },
              ]
            : []),
        ...(canViewReports
            ? [
                  {
                      title: 'Reports',
                      href: '/reports',
                      icon: BarChart3,
                  },
              ]
            : []),
    ];

    const supplyChainNavItems: NavItem[] = canManageSupplyChain
        ? [
              {
                  title: 'Ingredients',
                  href: supplyChainIngredientsIndex(),
                  icon: Package,
              },
              {
                  title: 'Recipes',
                  href: supplyChainRecipesIndex(),
                  icon: ChefHat,
              },
              {
                  title: 'Supplier',
                  href: suppliersIndex(),
                  icon: Truck,
              },
              {
                  title: 'Stock Moves',
                  href: stockTransactionsIndex(),
                  icon: ArrowLeftRight,
              },
              {
                  title: 'SC Reports',
                  href: supplyChainReportsIndex(),
                  icon: BarChart3,
              },
          ]
        : [];

    return (
        <Sidebar
            collapsible="offcanvas"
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
                                href={withBranchScope(dashboard())}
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

            <SidebarContent
                onScroll={handleSidebarScroll}
                className={cn(
                    'qrasa-sidebar-scrollbar overflow-x-hidden px-1 py-2',
                    isSidebarScrolling && 'is-scrolling',
                )}
            >
                <BranchScopeSwitcher className="mb-2" />
                <NavMain items={mainNavItems} />
                {supplyChainNavItems.length > 0 ? (
                    <NavMain items={supplyChainNavItems} label="Supply Chain" />
                ) : null}
            </SidebarContent>

            <SidebarFooter className="border-t border-white/25 p-3">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
