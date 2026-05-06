import type { AppLanguage } from '@/types/language';

export type User = {
    id: number;
    name: string;
    email: string;
    preferred_language: AppLanguage;
    avatar?: string;
    email_verified_at: string | null;
    two_factor_enabled?: boolean;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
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

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
