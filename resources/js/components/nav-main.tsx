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
    label = 'Operasional',
}: {
    items: NavItem[];
    label?: string;
}) {
    const { isCurrentUrl } = useCurrentUrl();
    const { withBranchScope } = useBranchScopedHref();
    const { setOpenMobile } = useSidebar();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel className="px-3 text-[11px] font-semibold tracking-[0.12em] text-white/75 uppercase">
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
                                className="h-10 rounded-xl px-3 text-white/90 hover:bg-white hover:text-[#8f1020] data-[active=true]:bg-white data-[active=true]:text-[#8f1020] data-[active=true]:shadow-[0_12px_30px_-18px_rgba(0,0,0,0.45)]"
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
                                        <div className="ml-auto inline-flex min-w-5 rounded-full bg-[#fff0f3] px-1.5 py-0.5 text-center text-[10px] font-semibold text-[#8f1020] group-data-[collapsible=icon]:hidden">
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
