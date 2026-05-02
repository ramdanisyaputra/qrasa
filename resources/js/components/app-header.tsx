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
import type { BreadcrumbItem, NavItem } from '@/types';

type Props = {
    breadcrumbs?: BreadcrumbItem[];
};

const activeItemStyles =
    'text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100';

export function AppHeader({ breadcrumbs = [] }: Props) {
    const page = usePage();
    const { auth } = page.props;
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
            title: 'Papan Dapur',
            href: withBranchScope(kitchenIndex()),
            icon: UtensilsCrossed,
        },
        {
            title: 'Pembayaran',
            href: paymentsUrl,
            icon: BadgeDollarSign,
        },
    ];

    const mainNavItems: NavItem[] = [
        {
            title: 'Overview',
            href: dashboardUrl,
            icon: LayoutGrid,
        },
        {
            title: 'QR Orders',
            href: ordersUrl,
            icon: ScanLine,
            badge: newQrOrdersCount,
        },
        {
            title: 'Pesanan Kasir',
            href: cashierOrdersUrl,
            icon: ShoppingCart,
        },
    ];

    const [isSearchDialogOpen, setIsSearchDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const searchablePages = [
        {
            title: 'Ringkasan',
            description: 'Lihat metrik operasional utama.',
            href: dashboardUrl,
            icon: LayoutGrid,
            keywords: ['overview', 'dashboard', 'ringkasan'],
        },
        {
            title: 'Cabang',
            description: 'Kelola daftar cabang restoran.',
            href: withBranchScope(branchesIndex()),
            icon: Building2,
            keywords: ['branch', 'cabang'],
        },
        {
            title: 'Meja',
            description: 'Kelola meja dan posisi duduk.',
            href: withBranchScope(diningTablesIndex()),
            icon: Table,
            keywords: ['meja', 'table'],
        },
        {
            title: 'Menu',
            description: 'Atur kategori dan item menu.',
            href: withBranchScope(menuIndex()),
            icon: NotebookText,
            keywords: ['menu', 'kategori', 'item'],
        },
        ...(canManagePromos
            ? [
                  {
                      title: 'Promo',
                      description:
                          'Kelola voucher manual, paket hemat, bonus item, dan repeat order per cabang.',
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
            title: 'QR Orders',
            description: 'Pantau pesanan dari QR menu.',
            href: ordersUrl,
            icon: ScanLine,
            keywords: ['order', 'pesanan', 'qr'],
        },
        {
            title: 'Pesanan Kasir',
            description: 'Input pesanan langsung dari kasir tanpa QR.',
            href: cashierOrdersUrl,
            icon: ShoppingCart,
            keywords: ['cashier', 'kasir', 'order', 'pesanan'],
        },
        {
            title: 'Papan Dapur',
            description: 'Proses antrian pesanan dapur.',
            href: withBranchScope(kitchenIndex()),
            icon: UtensilsCrossed,
            keywords: ['kitchen', 'dapur'],
        },
        {
            title: 'Pembayaran',
            description: 'Kelola pembayaran dan riwayat transaksi.',
            href: paymentsUrl,
            icon: BadgeDollarSign,
            keywords: ['payment', 'pembayaran', 'transaksi'],
        },
        ...(canManageTaxSettings
            ? [
                  {
                      title: 'Pajak & Service',
                      description:
                          'Atur pajak dan service charge per cabang tanpa masuk menu settings.',
                      href: withBranchScope(taxServiceChargeIndex()),
                      icon: Landmark,
                      keywords: ['pajak', 'service', 'tax', 'charge'],
                  },
              ]
            : []),
        ...(canManageSupplyChain
            ? [
                  {
                      title: 'Bahan Baku',
                      description:
                          'Pantau stok bahan baku, supplier utama, dan batas minimum per cabang.',
                      href: withBranchScope(supplyChainIngredientsIndex()),
                      icon: Package,
                      keywords: [
                          'supply chain',
                          'stok',
                          'ingredient',
                          'bahan baku',
                      ],
                  },
                  {
                      title: 'Resep',
                      description:
                          'Atur komposisi bahan baku per menu agar stok terpotong otomatis saat order selesai.',
                      href: withBranchScope(supplyChainRecipesIndex()),
                      icon: ChefHat,
                      keywords: ['resep', 'bom', 'recipe', 'menu'],
                  },
                  {
                      title: 'Supplier',
                      description: 'Kelola vendor bahan baku per cabang.',
                      href: withBranchScope(suppliersIndex()),
                      icon: Truck,
                      keywords: ['supplier', 'vendor', 'pemasok'],
                  },
                  {
                      title: 'Mutasi Stok',
                      description:
                          'Lihat riwayat keluar-masuk stok bahan baku.',
                      href: withBranchScope(stockTransactionsIndex()),
                      icon: ArrowLeftRight,
                      keywords: ['mutasi', 'ledger', 'stock transaction'],
                  },
                  {
                      title: 'Laporan Supply Chain',
                      description:
                          'Pantau nilai stok, bahan low stock, supplier, dan konsumsi bahan untuk owner.',
                      href: withBranchScope(supplyChainReportsIndex()),
                      icon: BarChart3,
                      keywords: [
                          'laporan supply chain',
                          'stok',
                          'supplier',
                          'restock',
                          'pemakaian bahan',
                      ],
                  },
              ]
            : []),
        ...(canViewReports
            ? [
                  {
                      title: 'Laporan',
                      description:
                          'Pantau omzet, transaksi, dan performa cabang.',
                      href: reportsUrl,
                      icon: BarChart3,
                      keywords: ['laporan', 'report', 'omzet', 'analitik'],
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
                        title="Tampilkan/sembunyikan sidebar"
                    />

                    <Link
                        href={dashboardUrl}
                        prefetch
                        className="flex items-center space-x-2 lg:hidden"
                    >
                        <AppLogo />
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
                                                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-[#b11226] px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white">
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
                        <DialogTitle>Cari Halaman</DialogTitle>
                        <DialogDescription>
                            Ketik nama halaman, lalu pilih untuk berpindah.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3">
                        <Input
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                            placeholder="Contoh: pembayaran, menu, meja..."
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
                                    Halaman tidak ditemukan.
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
