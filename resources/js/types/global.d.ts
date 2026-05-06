import type { Auth } from '@/types/auth';
import type { BranchBranding } from '@/types/branding';
import type { AppLanguage, LanguageOption } from '@/types/language';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            appLanguage: AppLanguage;
            languageOptions: LanguageOption[];
            branding: BranchBranding;
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
