import type { AppLanguage } from '@/types/language';

export type Branch = {
    id: number;
    name: string;
    slug: string;
    phone: string | null;
    address: string | null;
    currency_code: string;
    primary_color: string | null;
    secondary_color: string | null;
    logo_path: string | null;
    logo_url: string;
    receipt_logo_path: string | null;
    receipt_logo_url: string;
    guest_language: AppLanguage;
    is_active: boolean;
    is_owner?: boolean;
};
