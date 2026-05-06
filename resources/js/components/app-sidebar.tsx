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
import type { CSSProperties } from 'react';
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
import { useAppTranslation } from '@/lib/app-language';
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
import type { BranchBranding, NavItem } from '@/types';

const hexToRgb = (
    value: string | null | undefined,
): { r: number; g: number; b: number } | null => {
    if (typeof value !== 'string') {
        return null;
    }

    const match = value.trim().match(/^#([0-9a-f]{6})$/i);

    if (!match) {
        return null;
    }

    const hex = match[1];

    return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
    };
};

const luminanceChannel = (value: number): number => {
    const normalizedValue = value / 255;

    return normalizedValue <= 0.03928
        ? normalizedValue / 12.92
        : ((normalizedValue + 0.055) / 1.055) ** 2.4;
};

const isLightColor = (value: string | null | undefined): boolean => {
    const rgb = hexToRgb(value);

    if (rgb === null) {
        return false;
    }

    const luminance =
        0.2126 * luminanceChannel(rgb.r) +
        0.7152 * luminanceChannel(rgb.g) +
        0.0722 * luminanceChannel(rgb.b);

    return luminance > 0.58;
};

export function AppSidebar() {
    const { setOpenMobile } = useSidebar();
    const { withBranchScope } = useBranchScopedHref();
    const { t } = useAppTranslation();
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
        branding?: BranchBranding;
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
    const branding = page.branding;
    const sidebarPrimary = branding?.primary_color ?? '#b11226';
    const sidebarForeground = isLightColor(sidebarPrimary)
        ? '#1f2937'
        : '#ffffff';
    const sidebarStyle = {
        '--qrasa-sidebar-primary': sidebarPrimary,
        '--qrasa-sidebar-foreground': sidebarForeground,
        '--qrasa-sidebar-muted-foreground': `color-mix(in srgb, ${sidebarForeground} 76%, transparent)`,
        '--qrasa-sidebar-surface': `color-mix(in srgb, ${sidebarForeground} 10%, transparent)`,
        '--qrasa-sidebar-border': `color-mix(in srgb, ${sidebarForeground} 24%, transparent)`,
        '--qrasa-sidebar-active-bg': sidebarForeground,
        '--qrasa-sidebar-active-fg': sidebarPrimary,
    } as CSSProperties;

    const mainNavItems: NavItem[] = [
        {
            title: t('nav.overview'),
            href: dashboard(),
            icon: LayoutGrid,
        },
        ...(canManageBranches
            ? [
                  {
                      title: t('nav.branches'),
                      href: branchesIndex(),
                      icon: Building2,
                  },
              ]
            : []),
        {
            title: t('nav.tables'),
            href: diningTablesIndex(),
            icon: Table,
        },
        {
            title: t('nav.menu'),
            href: menuIndex(),
            icon: NotebookText,
        },
        ...(canManagePromos
            ? [
                  {
                      title: t('nav.promos'),
                      href: promosIndex(),
                      icon: TicketPercent,
                  },
              ]
            : []),
        {
            title: t('nav.qrOrders'),
            href: ordersIndex(),
            icon: ScanLine,
            badge: newQrOrdersCount,
        },
        {
            title: t('nav.cashier'),
            href: cashierOrdersIndex(),
            icon: ShoppingCart,
        },
        {
            title: t('nav.kitchen'),
            href: kitchenIndex(),
            icon: UtensilsCrossed,
        },
        {
            title: t('nav.payments'),
            href: paymentsIndex(),
            icon: BadgeDollarSign,
        },
        ...(canManageTaxSettings
            ? [
                  {
                      title: t('nav.taxService'),
                      href: taxServiceChargeIndex(),
                      icon: Landmark,
                  },
              ]
            : []),
        ...(canViewReports
            ? [
                  {
                      title: t('nav.reports'),
                      href: '/reports',
                      icon: BarChart3,
                  },
              ]
            : []),
    ];

    const supplyChainNavItems: NavItem[] = canManageSupplyChain
        ? [
              {
                  title: t('nav.ingredients'),
                  href: supplyChainIngredientsIndex(),
                  icon: Package,
              },
              {
                  title: t('nav.recipes'),
                  href: supplyChainRecipesIndex(),
                  icon: ChefHat,
              },
              {
                  title: t('nav.supplier'),
                  href: suppliersIndex(),
                  icon: Truck,
              },
              {
                  title: t('nav.stockMoves'),
                  href: stockTransactionsIndex(),
                  icon: ArrowLeftRight,
              },
              {
                  title: t('nav.scReports'),
                  href: supplyChainReportsIndex(),
                  icon: BarChart3,
              },
          ]
        : [];

    return (
        <Sidebar
            collapsible="offcanvas"
            variant="inset"
            style={sidebarStyle}
            className="border-r-0 bg-[var(--qrasa-sidebar-primary)] text-[color:var(--qrasa-sidebar-foreground)] [&_[data-sidebar=sidebar]]:bg-[var(--qrasa-sidebar-primary)] [&_[data-sidebar=sidebar]]:text-[color:var(--qrasa-sidebar-foreground)]"
        >
            <SidebarHeader className="gap-3 border-b border-[color:var(--qrasa-sidebar-border)] p-3">
                <SidebarMenu className="w-full">
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="h-16 rounded-xl border border-[color:var(--qrasa-sidebar-border)] bg-[var(--qrasa-sidebar-active-bg)] text-[color:var(--qrasa-sidebar-active-fg)] shadow-sm"
                        >
                            <Link
                                href={withBranchScope(dashboard())}
                                prefetch
                                className="flex w-full items-center justify-center"
                                onClick={() => setOpenMobile(false)}
                            >
                                <AppLogo
                                    src={branding?.logo_url}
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
                    <NavMain
                        items={supplyChainNavItems}
                        label={t('nav.supplyChain')}
                    />
                ) : null}
            </SidebarContent>

            <SidebarFooter className="border-t border-[color:var(--qrasa-sidebar-border)] p-3">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
