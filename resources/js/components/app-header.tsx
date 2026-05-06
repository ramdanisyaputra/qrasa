import { Link, router, usePage } from '@inertiajs/react';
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
    Search,
    ShoppingCart,
    Table,
    TicketPercent,
    Truck,
    UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import AppLogo from '@/components/app-logo';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuList,
    navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useBranchScopedHref } from '@/hooks/use-branch-scoped-href';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { useAppTranslation } from '@/lib/app-language';
import { getEcho } from '@/lib/echo';
import { cn, toUrl } from '@/lib/utils';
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
import type { BranchBranding, BreadcrumbItem, NavItem } from '@/types';

type Props = {
    breadcrumbs?: BreadcrumbItem[];
};

const activeItemStyles =
    'text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100';

export function AppHeader({ breadcrumbs = [] }: Props) {
    const page = usePage();
    const { auth } = page.props;
    const branding = page.props.branding as BranchBranding | undefined;
    const { t } = useAppTranslation();
    const getInitials = useInitials();
    const { withBranchScope } = useBranchScopedHref();
    const { isCurrentUrl, whenCurrentUrl } = useCurrentUrl();
    const dashboardUrl = withBranchScope(dashboard());
    const ordersUrl = withBranchScope(ordersIndex());
    const paymentsUrl = withBranchScope(paymentsIndex());
    const cashierOrdersUrl = withBranchScope(cashierOrdersIndex());
    const reportsUrl = withBranchScope('/reports');
    const canViewReports = auth.permissions?.canViewReports ?? false;
    const canManageTaxSettings =
        auth.permissions?.canManageTaxSettings ?? false;
    const canManageSupplyChain =
        auth.permissions?.canManageSupplyChain ?? false;
    const canManagePromos = auth.permissions?.canManagePromos ?? false;
    const newQrOrdersCount = auth.notifications?.newQrOrdersCount ?? 0;

    const rightNavItems: NavItem[] = [
        {
            title: t('nav.kitchen'),
            href: withBranchScope(kitchenIndex()),
            icon: UtensilsCrossed,
        },
        {
            title: t('nav.payments'),
            href: paymentsUrl,
            icon: BadgeDollarSign,
        },
    ];

    const mainNavItems: NavItem[] = [
        {
            title: t('nav.overview'),
            href: dashboardUrl,
            icon: LayoutGrid,
        },
        {
            title: t('nav.qrOrders'),
            href: ordersUrl,
            icon: ScanLine,
            badge: newQrOrdersCount,
        },
        {
            title: t('nav.cashier'),
            href: cashierOrdersUrl,
            icon: ShoppingCart,
        },
    ];

    const [isSearchDialogOpen, setIsSearchDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const searchablePages = [
        {
            title: t('nav.overview'),
            description: 'View key operational metrics.',
            href: dashboardUrl,
            icon: LayoutGrid,
            keywords: ['overview', 'dashboard'],
        },
        {
            title: t('nav.branches'),
            description: 'Manage restaurant branches.',
            href: withBranchScope(branchesIndex()),
            icon: Building2,
            keywords: ['branch'],
        },
        {
            title: t('nav.tables'),
            description: 'Manage tables and seating.',
            href: withBranchScope(diningTablesIndex()),
            icon: Table,
            keywords: ['table'],
        },
        {
            title: t('nav.menu'),
            description: 'Manage menu categories and items.',
            href: withBranchScope(menuIndex()),
            icon: NotebookText,
            keywords: ['menu', 'category', 'item'],
        },
        ...(canManagePromos
            ? [
                  {
                      title: t('nav.promos'),
                      description:
                          'Manage vouchers, bundles, bonus items, and repeat-order campaigns.',
                      href: withBranchScope(promosIndex()),
                      icon: TicketPercent,
                      keywords: [
                          'promo',
                          'voucher',
                          'bundle',
                          'bonus',
                          'repeat order',
                      ],
                  },
              ]
            : []),
        {
            title: t('nav.qrOrders'),
            description: 'Monitor orders from the QR menu.',
            href: ordersUrl,
            icon: ScanLine,
            keywords: ['order', 'qr'],
        },
        {
            title: t('nav.cashier'),
            description: 'Create direct cashier orders without QR scanning.',
            href: cashierOrdersUrl,
            icon: ShoppingCart,
            keywords: ['cashier', 'order'],
        },
        {
            title: t('nav.kitchen'),
            description: 'Process the kitchen order queue.',
            href: withBranchScope(kitchenIndex()),
            icon: UtensilsCrossed,
            keywords: ['kitchen'],
        },
        {
            title: t('nav.payments'),
            description: 'Manage payments and transaction history.',
            href: paymentsUrl,
            icon: BadgeDollarSign,
            keywords: ['payment', 'transaction'],
        },
        ...(canManageTaxSettings
            ? [
                  {
                      title: t('nav.taxService'),
                      description:
                          'Manage tax and service charge rates by branch.',
                      href: withBranchScope(taxServiceChargeIndex()),
                      icon: Landmark,
                      keywords: ['service', 'tax', 'charge'],
                  },
              ]
            : []),
        ...(canManageSupplyChain
            ? [
                  {
                      title: t('nav.ingredients'),
                      description:
                          'Monitor ingredients, suppliers, and minimum stock by branch.',
                      href: withBranchScope(supplyChainIngredientsIndex()),
                      icon: Package,
                      keywords: ['supply chain', 'stock', 'ingredient'],
                  },
                  {
                      title: t('nav.recipes'),
                      description: 'Configure ingredient usage per menu item.',
                      href: withBranchScope(supplyChainRecipesIndex()),
                      icon: ChefHat,
                      keywords: ['recipe', 'menu'],
                  },
                  {
                      title: t('nav.supplier'),
                      description: 'Manage ingredient vendors by branch.',
                      href: withBranchScope(suppliersIndex()),
                      icon: Truck,
                      keywords: ['supplier', 'vendor'],
                  },
                  {
                      title: t('nav.stockMoves'),
                      description: 'Review ingredient stock movement history.',
                      href: withBranchScope(stockTransactionsIndex()),
                      icon: ArrowLeftRight,
                      keywords: ['ledger', 'stock transaction'],
                  },
                  {
                      title: t('nav.scReports'),
                      description:
                          'Review stock value, low stock items, suppliers, and ingredient usage.',
                      href: withBranchScope(supplyChainReportsIndex()),
                      icon: BarChart3,
                      keywords: [
                          'supply chain report',
                          'stock',
                          'supplier',
                          'restock',
                          'ingredient usage',
                      ],
                  },
              ]
            : []),
        ...(canViewReports
            ? [
                  {
                      title: t('nav.reports'),
                      description:
                          'Monitor revenue, transactions, and branch performance.',
                      href: reportsUrl,
                      icon: BarChart3,
                      keywords: ['report', 'revenue', 'analytics'],
                  },
              ]
            : []),
    ];

    const filteredPages = (() => {
        const keyword = searchQuery.trim().toLowerCase();

        if (keyword === '') {
            return searchablePages;
        }

        return searchablePages.filter((item) => {
            return [item.title, item.description, item.keywords.join(' ')]
                .join(' ')
                .toLowerCase()
                .includes(keyword);
        });
    })();

    const navigateFromSearch = (href: NavItem['href']): void => {
        setIsSearchDialogOpen(false);
        setSearchQuery('');
        router.visit(toUrl(withBranchScope(href)));
    };

    useEffect(() => {
        const userId = auth.user?.id;

        if (typeof userId !== 'number') {
            return;
        }

        const echo = getEcho();

        if (echo === null) {
            return;
        }

        const channel = echo.private(`users.${userId}`);

        const handleOperationsUpdated = (): void => {
            router.reload({
                only: ['auth'],
            });
        };

        channel.listen('.operations.updated', handleOperationsUpdated);

        return () => {
            channel.stopListening(
                '.operations.updated',
                handleOperationsUpdated,
            );
        };
    }, [auth.user?.id]);

    return (
        <>
            <div className="border-b border-sidebar-border/80">
                <div className="flex h-16 w-full items-center px-4">
                    <SidebarTrigger
                        className="mr-2 h-9 w-9 text-neutral-700 hover:bg-neutral-100"
                        title="Show/hide sidebar"
                    />

                    <Link
                        href={dashboardUrl}
                        prefetch
                        className="flex items-center space-x-2 lg:hidden"
                    >
                        <AppLogo src={branding?.logo_url} />
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden h-full items-center space-x-6 lg:flex">
                        <NavigationMenu className="flex h-full items-stretch">
                            <NavigationMenuList className="flex h-full items-stretch space-x-2">
                                {mainNavItems.map((item, index) => (
                                    <NavigationMenuItem
                                        key={index}
                                        className="relative flex h-full items-center"
                                    >
                                        <Link
                                            href={item.href}
                                            className={cn(
                                                navigationMenuTriggerStyle(),
                                                whenCurrentUrl(
                                                    item.href,
                                                    activeItemStyles,
                                                ),
                                                'h-9 cursor-pointer px-3',
                                            )}
                                        >
                                            {item.icon && (
                                                <item.icon className="mr-2 h-4 w-4" />
                                            )}
                                            {item.title}
                                            {item.badge && item.badge > 0 ? (
                                                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--qrasa-brand-primary)] px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white">
                                                    {item.badge > 99
                                                        ? '99+'
                                                        : item.badge}
                                                </span>
                                            ) : null}
                                        </Link>
                                        {isCurrentUrl(item.href) && (
                                            <div className="absolute bottom-0 left-0 h-0.5 w-full translate-y-px bg-black dark:bg-white"></div>
                                        )}
                                    </NavigationMenuItem>
                                ))}
                            </NavigationMenuList>
                        </NavigationMenu>
                    </div>

                    <div className="ml-auto flex items-center space-x-2">
                        <div className="relative flex items-center space-x-1">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="group h-9 w-9 cursor-pointer"
                                onClick={() => setIsSearchDialogOpen(true)}
                            >
                                <Search className="size-5! opacity-80 group-hover:opacity-100" />
                            </Button>
                            <div className="ml-1 flex gap-1 lg:hidden">
                                {rightNavItems.map((item) => (
                                    <Button
                                        key={item.title}
                                        variant="ghost"
                                        size="icon"
                                        className="group h-9 w-9"
                                        asChild
                                    >
                                        <Link href={item.href} prefetch>
                                            <span className="sr-only">
                                                {item.title}
                                            </span>
                                            {item.icon && (
                                                <item.icon className="size-5 opacity-80 group-hover:opacity-100" />
                                            )}
                                        </Link>
                                    </Button>
                                ))}
                            </div>
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    className="size-10 rounded-full p-1"
                                >
                                    <Avatar className="size-8 overflow-hidden rounded-full">
                                        <AvatarImage
                                            src={auth.user.avatar}
                                            alt={auth.user.name}
                                        />
                                        <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-56" align="end">
                                <UserMenuContent user={auth.user} />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
            </div>

            <Dialog
                open={isSearchDialogOpen}
                onOpenChange={(open) => {
                    setIsSearchDialogOpen(open);

                    if (!open) {
                        setSearchQuery('');
                    }
                }}
            >
                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Search Pages</DialogTitle>
                        <DialogDescription>
                            Type a page name, then choose where to go.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3">
                        <Input
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                            placeholder="Example: payments, menu, tables..."
                            onKeyDown={(event) => {
                                if (
                                    event.key === 'Enter' &&
                                    filteredPages.length > 0
                                ) {
                                    event.preventDefault();
                                    navigateFromSearch(filteredPages[0].href);
                                }
                            }}
                            autoFocus
                        />

                        <div className="max-h-80 overflow-y-auto rounded-xl border border-[#efd3d8] bg-white">
                            {filteredPages.length > 0 ? (
                                <div className="divide-y divide-[#f3dee2]">
                                    {filteredPages.map((item) => (
                                        <button
                                            key={item.title}
                                            type="button"
                                            onClick={() =>
                                                navigateFromSearch(item.href)
                                            }
                                            className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#fff7f9]"
                                        >
                                            {item.icon ? (
                                                <item.icon className="mt-0.5 size-4 shrink-0 text-[#b11226]" />
                                            ) : null}
                                            <div className="space-y-0.5">
                                                <p className="text-sm font-medium text-[#1d1d1d]">
                                                    {item.title}
                                                </p>
                                                <p className="text-xs text-neutral-500">
                                                    {item.description}
                                                </p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <p className="px-4 py-5 text-sm text-neutral-500">
                                    No pages found.
                                </p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {breadcrumbs.length > 1 && (
                <div className="flex w-full border-b border-sidebar-border/70">
                    <div className="flex h-12 w-full items-center justify-start px-4 text-neutral-500">
                        <Breadcrumbs breadcrumbs={breadcrumbs} />
                    </div>
                </div>
            )}
        </>
    );
}
