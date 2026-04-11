import { useSyncExternalStore } from 'react';

export type ResolvedAppearance = 'light' | 'dark';
export type Appearance = ResolvedAppearance | 'system';

export type UseAppearanceReturn = {
    readonly appearance: Appearance;
    readonly resolvedAppearance: ResolvedAppearance;
    readonly updateAppearance: (_mode: Appearance) => void;
};

const subscribe = () => {
    return () => undefined;
};

export function initializeTheme(): void {
    if (typeof document === 'undefined') {
        return;
    }

    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = 'light';
}

export function useAppearance(): UseAppearanceReturn {
    useSyncExternalStore(subscribe, () => 'light', () => 'light');

    return {
        appearance: 'light',
        resolvedAppearance: 'light',
        updateAppearance: () => {
            initializeTheme();
        },
    } as const;
}

initializeTheme();
