import { Head } from '@inertiajs/react';
import { useEffect, useMemo } from 'react';
import {
    branchFaviconHref,
    defaultBranchBranding,
    isDefaultBranchLogo,
    normalizeBranchBranding,
    readableForegroundColor,
} from '@/lib/brand-theme';
import type { BranchBranding } from '@/types';

type Props = {
    branding?: Partial<BranchBranding> | null;
};

const DEFAULT_MANIFEST_HREF = '/manifest.webmanifest';

const syncLinkHref = (
    selector: string,
    rel: string,
    href: string,
    type?: string,
): void => {
    let link = document.querySelector<HTMLLinkElement>(selector);

    if (link === null) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
    }

    link.href = href;

    if (type) {
        link.type = type;
    } else {
        link.removeAttribute('type');
    }
};

const isDefaultQrasaBranding = (branding: BranchBranding): boolean =>
    branding.primary_color === defaultBranchBranding.primary_color &&
    branding.secondary_color === defaultBranchBranding.secondary_color &&
    isDefaultBranchLogo(branding.logo_url);

const manifestHrefForBranding = (
    branding: BranchBranding,
    faviconHref: string,
): string => {
    if (isDefaultQrasaBranding(branding)) {
        return DEFAULT_MANIFEST_HREF;
    }

    const usesDefaultLogo = isDefaultBranchLogo(branding.logo_url);
    const icons = usesDefaultLogo
        ? [
              {
                  src: faviconHref,
                  sizes: 'any',
                  type: 'image/svg+xml',
                  purpose: 'any maskable',
              },
          ]
        : [
              {
                  src: branding.logo_url,
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any maskable',
              },
              {
                  src: branding.logo_url,
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'any maskable',
              },
          ];
    const manifest = {
        id: '/',
        name: 'QRasa',
        short_name: 'QRasa',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: branding.primary_color,
        icons,
    };

    return `data:application/manifest+json,${encodeURIComponent(
        JSON.stringify(manifest),
    )}`;
};

export function BrandHead({ branding }: Props) {
    const normalizedBranding = useMemo(
        () => normalizeBranchBranding(branding),
        [branding],
    );
    const faviconHref = useMemo(
        () => branchFaviconHref(normalizedBranding),
        [normalizedBranding],
    );
    const appleTouchHref = isDefaultBranchLogo(normalizedBranding.logo_url)
        ? faviconHref
        : normalizedBranding.logo_url;
    const manifestHref = useMemo(
        () => manifestHrefForBranding(normalizedBranding, faviconHref),
        [faviconHref, normalizedBranding],
    );
    const isSvgFavicon = faviconHref.startsWith('data:image/svg+xml');

    useEffect(() => {
        const root = document.documentElement;
        const themeMeta = document.querySelector<HTMLMetaElement>(
            'meta[name="theme-color"]',
        );

        root.style.setProperty(
            '--qrasa-brand-primary',
            normalizedBranding.primary_color,
        );
        root.style.setProperty(
            '--qrasa-brand-secondary',
            normalizedBranding.secondary_color,
        );
        root.style.setProperty(
            '--qrasa-brand-primary-foreground',
            readableForegroundColor(normalizedBranding.primary_color),
        );
        root.classList.add('qrasa-brand-theme');

        syncLinkHref(
            'link[rel="icon"][type="image/svg+xml"]',
            'icon',
            faviconHref,
            isSvgFavicon ? 'image/svg+xml' : undefined,
        );
        syncLinkHref(
            'link[rel="icon"][sizes="any"]',
            'icon',
            faviconHref,
            isSvgFavicon ? 'image/svg+xml' : undefined,
        );
        syncLinkHref(
            'link[rel="apple-touch-icon"]',
            'apple-touch-icon',
            appleTouchHref,
        );
        syncLinkHref('link[rel="manifest"]', 'manifest', manifestHref);

        if (themeMeta !== null) {
            themeMeta.content = normalizedBranding.primary_color;
        }

        return () => {
            root.style.removeProperty('--qrasa-brand-primary');
            root.style.removeProperty('--qrasa-brand-secondary');
            root.style.removeProperty('--qrasa-brand-primary-foreground');
            root.classList.remove('qrasa-brand-theme');

            if (themeMeta !== null) {
                themeMeta.content = defaultBranchBranding.primary_color;
            }
        };
    }, [
        appleTouchHref,
        faviconHref,
        isSvgFavicon,
        manifestHref,
        normalizedBranding,
    ]);

    return (
        <Head>
            <link
                head-key="branch-favicon"
                rel="icon"
                href={faviconHref}
                type={isSvgFavicon ? 'image/svg+xml' : undefined}
            />
            <link
                head-key="branch-apple-touch-icon"
                rel="apple-touch-icon"
                href={appleTouchHref}
            />
            <meta
                head-key="branch-theme-color"
                name="theme-color"
                content={normalizedBranding.primary_color}
            />
            <link
                head-key="branch-manifest"
                rel="manifest"
                href={manifestHref}
            />
        </Head>
    );
}
