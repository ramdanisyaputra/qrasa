import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useBranchScopedHref } from '@/hooks/use-branch-scoped-href';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

export function NavMain({
    items = [],
    label = 'Operations',
}: {
    items: NavItem[];
    label?: string;
}) {
    const { isCurrentUrl } = useCurrentUrl();
    const { withBranchScope } = useBranchScopedHref();
    const { setOpenMobile } = useSidebar();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel className="px-3 text-[11px] font-semibold tracking-[0.12em] text-[color:var(--qrasa-sidebar-muted-foreground)] uppercase">
                {label}
            </SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => {
                    const href = withBranchScope(item.href);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={isCurrentUrl(href)}
                                tooltip={{ children: item.title }}
                                className="h-10 rounded-xl px-3 text-[color:var(--qrasa-sidebar-muted-foreground)] hover:bg-[var(--qrasa-sidebar-active-bg)] hover:text-[color:var(--qrasa-sidebar-active-fg)] data-[active=true]:bg-[var(--qrasa-sidebar-active-bg)] data-[active=true]:text-[color:var(--qrasa-sidebar-active-fg)] data-[active=true]:shadow-[0_12px_30px_-18px_rgba(0,0,0,0.45)]"
                            >
                                <Link
                                    href={href}
                                    prefetch
                                    onClick={() => setOpenMobile(false)}
                                >
                                    {item.icon && <item.icon />}
                                    <span className="truncate">
                                        {item.title}
                                    </span>
                                    {item.badge && item.badge > 0 ? (
                                        <div className="ml-auto inline-flex min-w-5 rounded-full bg-[var(--qrasa-sidebar-active-bg)] px-1.5 py-0.5 text-center text-[10px] font-semibold text-[color:var(--qrasa-sidebar-active-fg)] group-data-[collapsible=icon]:hidden">
                                            {item.badge > 99
                                                ? '99+'
                                                : item.badge}
                                        </div>
                                    ) : null}
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
