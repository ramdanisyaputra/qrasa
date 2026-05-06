import { router, usePage } from '@inertiajs/react';
import { Building2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    isBranchIdScopedPath,
    normalizeBranchScopedPath,
    supportsAllBranchScope,
    useBranchScopedHref,
} from '@/hooks/use-branch-scoped-href';
import { useAppTranslation } from '@/lib/app-language';
import { cn } from '@/lib/utils';
import { update as updateBranchPreference } from '@/routes/branch-preference';

type BranchOption = {
    id: number;
    name: string;
    slug: string | null;
};

type BranchPageProps = {
    userBranches?: unknown;
};

const ALL_BRANCHES = 'all';

const objectFromUnknown = (value: unknown): Record<string, unknown> | null =>
    value !== null && typeof value === 'object'
        ? (value as Record<string, unknown>)
        : null;

const numberFromUnknown = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        return value;
    }

    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
        const parsedValue = Number(value);

        return parsedValue > 0 ? parsedValue : null;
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

const buildScopedUrl = (
    pageUrl: string,
    value: string,
    branch: BranchOption | null,
): string | null => {
    const baseUrl =
        typeof window !== 'undefined'
            ? window.location.origin
            : 'http://localhost';
    const url = new URL(pageUrl, baseUrl);
    const path = normalizeBranchScopedPath(url.pathname);

    if (value === ALL_BRANCHES) {
        if (!supportsAllBranchScope(path)) {
            return null;
        }

        url.searchParams.delete('branch_id');
        url.searchParams.set('branch', ALL_BRANCHES);

        return `${url.pathname}${url.search}${url.hash}`;
    }

    if (path !== '/tax-service-charge' && !isBranchIdScopedPath(path)) {
        return null;
    }

    if (!branch?.slug) {
        return null;
    }

    url.searchParams.delete('branch_id');
    url.searchParams.set('branch', branch.slug);

    return `${url.pathname}${url.search}${url.hash}`;
};

export function BranchScopeSwitcher({ className }: { className?: string }) {
    const page = usePage();
    const { t } = useAppTranslation();
    const props = page.props as BranchPageProps;
    const branches = useMemo(
        () => normalizeBranches(props.userBranches),
        [props.userBranches],
    );
    const { branchScope } = useBranchScopedHref();
    const [isSaving, setIsSaving] = useState(false);
    const path = normalizeBranchScopedPath(page.url);
    const canSelectAllBranches =
        branches.length > 1 && supportsAllBranchScope(path);
    const selectedValue =
        branchScope.includeAllBranches && canSelectAllBranches
            ? ALL_BRANCHES
            : String(branchScope.branchId ?? branches[0]?.id ?? '');
    const canSwitchBranches = branches.length > 1 || canSelectAllBranches;

    if (branches.length === 0) {
        return null;
    }

    const handleChange = (nextValue: string): void => {
        if (nextValue === selectedValue) {
            return;
        }

        const selectedBranch =
            nextValue === ALL_BRANCHES
                ? null
                : (branches.find((branch) => branch.id === Number(nextValue)) ??
                  null);
        const scopedUrl = buildScopedUrl(page.url, nextValue, selectedBranch);

        if (nextValue === ALL_BRANCHES) {
            if (scopedUrl !== null) {
                router.visit(scopedUrl, {
                    preserveScroll: false,
                    preserveState: false,
                });
            }

            return;
        }

        if (selectedBranch === null) {
            return;
        }

        setIsSaving(true);

        router.post(
            updateBranchPreference.url(),
            {
                branch_id: selectedBranch.id,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsSaving(false),
                onSuccess: () => {
                    if (scopedUrl !== null) {
                        router.visit(scopedUrl, {
                            preserveScroll: false,
                            preserveState: false,
                        });
                    }
                },
            },
        );
    };

    return (
        <div
            className={cn(
                'mx-2 rounded-xl border border-[color:var(--qrasa-sidebar-border)] bg-[var(--qrasa-sidebar-surface)] p-2 text-[color:var(--qrasa-sidebar-foreground)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
                className,
            )}
        >
            <label
                htmlFor="sidebar_branch_scope"
                className="mb-2 flex items-center gap-2 px-1 text-[11px] font-semibold tracking-[0.12em] text-[color:var(--qrasa-sidebar-muted-foreground)] uppercase"
            >
                <Building2 className="size-3.5" />
                {t('branch.activeBranch')}
            </label>
            <select
                id="sidebar_branch_scope"
                value={selectedValue}
                onChange={(event) => handleChange(event.target.value)}
                disabled={isSaving || !canSwitchBranches}
                className="h-10 w-full rounded-lg border border-[color:var(--qrasa-sidebar-border)] bg-[var(--qrasa-sidebar-active-bg)] px-3 text-sm font-medium text-[color:var(--qrasa-sidebar-active-fg)] transition outline-none focus-visible:border-[color:var(--qrasa-sidebar-active-bg)] focus-visible:ring-2 focus-visible:ring-[var(--qrasa-sidebar-border)] disabled:cursor-wait disabled:opacity-70"
            >
                {canSelectAllBranches ? (
                    <option value={ALL_BRANCHES}>
                        {t('branch.allBranches')}
                    </option>
                ) : null}
                {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                        {branch.name}
                    </option>
                ))}
            </select>
        </div>
    );
}
