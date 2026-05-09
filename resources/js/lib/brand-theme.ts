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
    const primaryColor = safeHexColor(
        normalizedBranding.primary_color,
        defaultBranchBranding.primary_color,
    );
    const secondaryColor = safeHexColor(
        normalizedBranding.secondary_color,
        defaultBranchBranding.secondary_color,
    );
    const primaryForegroundColor = readableForegroundColor(primaryColor);

    return {
        '--qrasa-brand-primary': primaryColor,
        '--qrasa-brand-secondary': secondaryColor,
        '--qrasa-brand-primary-foreground': primaryForegroundColor,
        '--qrasa-sidebar-primary': primaryColor,
        '--qrasa-sidebar-secondary': secondaryColor,
    } as CSSProperties;
};

const safeHexColor = (value: string, fallback: string): string =>
    /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

const hexColorToRgb = (
    value: string,
): { red: number; green: number; blue: number } => {
    const hex = value.replace('#', '');

    return {
        red: Number.parseInt(hex.slice(0, 2), 16),
        green: Number.parseInt(hex.slice(2, 4), 16),
        blue: Number.parseInt(hex.slice(4, 6), 16),
    };
};

const colorChannelToLinear = (value: number): number => {
    const normalizedValue = value / 255;

    return normalizedValue <= 0.03928
        ? normalizedValue / 12.92
        : ((normalizedValue + 0.055) / 1.055) ** 2.4;
};

export const readableForegroundColor = (
    color: string,
): '#111827' | '#ffffff' => {
    const rgb = hexColorToRgb(
        safeHexColor(color, defaultBranchBranding.primary_color),
    );
    const luminance =
        0.2126 * colorChannelToLinear(rgb.red) +
        0.7152 * colorChannelToLinear(rgb.green) +
        0.0722 * colorChannelToLinear(rgb.blue);

    return luminance > 0.5 ? '#111827' : '#ffffff';
};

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
