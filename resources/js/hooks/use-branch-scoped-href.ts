import type { InertiaLinkProps } from '@inertiajs/react';
import { usePage } from '@inertiajs/react';
import { useCallback, useMemo } from 'react';
import { toUrl } from '@/lib/utils';

type Href = NonNullable<InertiaLinkProps['href']>;

type BranchOption = {
    id: number;
    name: string;
    slug?: string | null;
};

type BranchScope = {
    branchId: number | null;
    branchSlug: string | null;
    includeAllBranches: boolean;
};

type BranchScopedPageProps = {
    userBranches?: unknown;
    branches?: unknown;
    branch?: unknown;
    filters?: unknown;
    preferredBranchId?: unknown;
    selectedBranch?: unknown;
    selectedBranchId?: unknown;
};

export const branchIdScopedPaths = new Set([
    '/dashboard',
    '/dining-tables',
    '/menu',
    '/promos',
    '/orders',
    '/cashier-orders',
    '/kitchen',
    '/payments',
    '/reports',
    '/supply-chain/ingredients',
    '/supply-chain/recipes',
    '/supply-chain/suppliers',
    '/supply-chain/stock-transactions',
    '/supply-chain/reports',
]);

export const allBranchScopedPaths = new Set([
    '/dashboard',
    '/orders',
    '/kitchen',
    '/payments',
]);

export const normalizeBranchScopedPath = (value: string): string => {
    const baseUrl =
        typeof window !== 'undefined'
            ? window.location.origin
            : 'http://localhost';
    const url = new URL(value, baseUrl);

    return url.pathname.replace(/\/$/, '') || '/';
};

export const isBranchIdScopedPath = (value: string): boolean =>
    branchIdScopedPaths.has(normalizeBranchScopedPath(value));

export const supportsAllBranchScope = (value: string): boolean =>
    allBranchScopedPaths.has(normalizeBranchScopedPath(value));

const objectFromUnknown = (value: unknown): Record<string, unknown> | null =>
    value !== null && typeof value === 'object'
        ? (value as Record<string, unknown>)
        : null;

const numberFromUnknown = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        return value;
    }

    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
        const parsed = Number(value);

        return parsed > 0 ? parsed : null;
    }

    return null;
};

const stringFromUnknown = (value: unknown): string | null => {
    if (typeof value !== 'string') {
        return null;
    }

    const trimmedValue = value.trim();

    return trimmedValue === '' ? null : trimmedValue;
};

const normalizeBranches = (value: unknown): BranchOption[] => {
    if (!Array.isArray(value)) {
        return [];
    }

    return value
        .map((branch): BranchOption | null => {
            const branchObject = objectFromUnknown(branch);

            if (branchObject === null) {
                return null;
            }

            const id = numberFromUnknown(branchObject.id);
            const name = stringFromUnknown(branchObject.name);

            if (id === null || name === null) {
                return null;
            }

            return {
                id,
                name,
                slug: stringFromUnknown(branchObject.slug),
            };
        })
        .filter((branch): branch is BranchOption => branch !== null);
};

const withQueryValues = (
    href: Href,
    values: Record<string, string | null>,
): Href => {
    const rawUrl = toUrl(href);
    const baseUrl =
        typeof window !== 'undefined'
            ? window.location.origin
            : 'http://localhost';
    const url = new URL(rawUrl, baseUrl);

    Object.entries(values).forEach(([key, value]) => {
        if (value === null) {
            url.searchParams.delete(key);

            return;
        }

        url.searchParams.set(key, value);
    });

    const scopedUrl = `${url.pathname}${url.search}${url.hash}`;

    if (typeof href === 'string') {
        return scopedUrl;
    }

    return {
        ...href,
        url: scopedUrl,
    };
};

const withBranchSlugScope = (href: Href, slug: string): Href =>
    withQueryValues(href, {
        branch: slug,
        branch_id: null,
    });

const withAllBranchesScope = (href: Href): Href =>
    withQueryValues(href, {
        branch: 'all',
        branch_id: null,
    });

const resolveBranchScope = (
    props: BranchScopedPageProps,
    pageUrl: string,
): BranchScope => {
    const filters = objectFromUnknown(props.filters);
    const selectedBranch = objectFromUnknown(props.selectedBranch);
    const branch = objectFromUnknown(props.branch);
    const query = new URLSearchParams(pageUrl.split('?')[1] ?? '');
    const queryBranchId = query.get('branch_id');
    const queryBranchSlug = query.get('branch');
    const pageBranches = normalizeBranches(props.branches);
    const userBranches = normalizeBranches(props.userBranches);
    const branches = userBranches.length > 0 ? userBranches : pageBranches;

    if (
        filters?.show_all_branches === true ||
        (typeof queryBranchId === 'string' &&
            queryBranchId.toLowerCase() === 'all') ||
        (typeof queryBranchSlug === 'string' &&
            queryBranchSlug.toLowerCase() === 'all')
    ) {
        return {
            branchId: null,
            branchSlug: null,
            includeAllBranches: true,
        };
    }

    const branchId =
        numberFromUnknown(filters?.branch_id) ??
        numberFromUnknown(props.selectedBranchId) ??
        numberFromUnknown(selectedBranch?.id) ??
        numberFromUnknown(branch?.id) ??
        numberFromUnknown(queryBranchId) ??
        numberFromUnknown(props.preferredBranchId);
    const branchSlug =
        stringFromUnknown(selectedBranch?.slug) ??
        stringFromUnknown(branch?.slug) ??
        stringFromUnknown(queryBranchSlug);
    const resolvedBranch =
        branchId !== null
            ? branches.find((branchOption) => branchOption.id === branchId)
            : branchSlug !== null
              ? branches.find(
                    (branchOption) => branchOption.slug === branchSlug,
                )
              : undefined;

    return {
        branchId: branchId ?? resolvedBranch?.id ?? null,
        branchSlug: resolvedBranch?.slug ?? branchSlug ?? null,
        includeAllBranches: false,
    };
};

export function useBranchScopedHref(): {
    branchScope: BranchScope;
    withBranchScope: (href: Href) => Href;
} {
    const page = usePage();
    const props = page.props as BranchScopedPageProps;
    const branchScope = useMemo(
        () => resolveBranchScope(props, page.url),
        [page.url, props],
    );

    const withBranchScope = useCallback(
        (href: Href): Href => {
            const rawUrl = toUrl(href);
            const baseUrl =
                typeof window !== 'undefined'
                    ? window.location.origin
                    : 'http://localhost';
            const url = new URL(rawUrl, baseUrl);
            const path = url.pathname.replace(/\/$/, '') || '/';

            if (path === '/tax-service-charge') {
                return branchScope.branchSlug !== null
                    ? withBranchSlugScope(href, branchScope.branchSlug)
                    : href;
            }

            if (!branchIdScopedPaths.has(path)) {
                return href;
            }

            if (branchScope.includeAllBranches) {
                return allBranchScopedPaths.has(path)
                    ? withAllBranchesScope(href)
                    : href;
            }

            return branchScope.branchSlug !== null
                ? withBranchSlugScope(href, branchScope.branchSlug)
                : href;
        },
        [branchScope.branchSlug, branchScope.includeAllBranches],
    );

    return {
        branchScope,
        withBranchScope,
    };
}
