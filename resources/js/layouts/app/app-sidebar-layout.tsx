import { AppContent } from '@/components/app-content';
import { AppHeader } from '@/components/app-header';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { OwnerAssistantWidget } from '@/components/owner-assistant-widget';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="overflow-x-hidden">
                <AppHeader breadcrumbs={breadcrumbs} />
                {children}
                <OwnerAssistantWidget />
            </AppContent>
        </AppShell>
    );
}
