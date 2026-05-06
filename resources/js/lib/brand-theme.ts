import type { CSSProperties } from 'react';
import type { BranchBranding } from '@/types';

export const defaultBranchBranding: BranchBranding = {
    primary_color: '#b11226',
    secondary_color: '#8f1020',
    logo_url: '/img/logo.svg',
    receipt_logo_url: '/img/logo.png',
    guest_language: 'en',
};

export const normalizeBranchBranding = (
    branding?: Partial<BranchBranding> | null,
): BranchBranding => ({
    ...defaultBranchBranding,
    ...branding,
    guest_language: branding?.guest_language === 'id' ? 'id' : 'en',
});

export const branchBrandThemeStyle = (
    branding?: Partial<BranchBranding> | null,
): CSSProperties => {
    const normalizedBranding = normalizeBranchBranding(branding);

    return {
        '--qrasa-brand-primary': normalizedBranding.primary_color,
        '--qrasa-brand-secondary': normalizedBranding.secondary_color,
        '--qrasa-sidebar-primary': normalizedBranding.primary_color,
        '--qrasa-sidebar-secondary': normalizedBranding.secondary_color,
    } as CSSProperties;
};

const safeHexColor = (value: string, fallback: string): string =>
    /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

export const isDefaultBranchLogo = (logoUrl: string): boolean => {
    const normalizedLogoUrl = logoUrl.split('?')[0];

    return (
        normalizedLogoUrl === defaultBranchBranding.logo_url ||
        normalizedLogoUrl === '/img/logo.svg'
    );
};

export const branchFaviconHref = (
    branding?: Partial<BranchBranding> | null,
): string => {
    const normalizedBranding = normalizeBranchBranding(branding);

    if (!isDefaultBranchLogo(normalizedBranding.logo_url)) {
        return normalizedBranding.logo_url;
    }

    const primaryColor = safeHexColor(
        normalizedBranding.primary_color,
        defaultBranchBranding.primary_color,
    );
    const secondaryColor = safeHexColor(
        normalizedBranding.secondary_color,
        defaultBranchBranding.secondary_color,
    );
    const svg = `<svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><title>QRasa</title><rect width="64" height="64" rx="14" fill="${primaryColor}"/><circle cx="31" cy="30" r="18" fill="#FFFFFF"/><circle cx="31" cy="30" r="10" fill="${secondaryColor}"/><path d="M42 42L51 51" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/><rect x="25" y="24" width="5" height="5" rx="1.2" fill="#FFFFFF"/><rect x="33" y="24" width="5" height="5" rx="1.2" fill="#FFFFFF"/><rect x="25" y="32" width="5" height="5" rx="1.2" fill="#FFFFFF"/><rect x="33" y="33" width="4" height="4" rx="1" fill="#FFFFFF"/></svg>`;

    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
