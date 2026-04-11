import { usePage } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { currentTeam } = usePage().props;
    const todayLabel = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(new Date());

    return (
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#f0dbe0] bg-white/90 px-4 backdrop-blur-xl transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-6">
            <div className="flex min-w-0 items-center gap-3">
                <SidebarTrigger className="text-[#7f2f3d] hover:bg-[#f9ebef] hover:text-[#b11226]" />
                <div className="min-w-0">
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
            </div>

            <div className="hidden items-center gap-3 md:flex">
                {currentTeam ? (
                    <span className="inline-flex max-w-[260px] items-center truncate rounded-full border border-[#e8c7ce] bg-[#fff6f8] px-3 py-1 text-xs font-medium text-[#8f1e31]">
                        Workspace: {currentTeam.name}
                    </span>
                ) : null}
                <span className="inline-flex items-center gap-1 rounded-full border border-[#e8dce0] bg-white px-3 py-1 text-xs text-neutral-600">
                    <CalendarDays className="size-3.5" />
                    {todayLabel}
                </span>
            </div>
        </header>
    );
}
