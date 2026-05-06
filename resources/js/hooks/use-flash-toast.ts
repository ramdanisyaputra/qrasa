import { router } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { normalizeAppLanguage, translateAppText } from '@/lib/app-language';
import type { AppLanguage } from '@/types/language';
import type { FlashToast } from '@/types/ui';

type PagePropsWithLanguage = {
    appLanguage?: unknown;
    auth?: {
        user?: {
            preferred_language?: unknown;
        };
    };
};

const resolveLanguageFromProps = (props: unknown): AppLanguage => {
    const pageProps = props as PagePropsWithLanguage | null | undefined;

    return normalizeAppLanguage(
        pageProps?.appLanguage ?? pageProps?.auth?.user?.preferred_language,
    );
};

const resolveInitialLanguage = (): AppLanguage => {
    if (typeof document === 'undefined') {
        return 'en';
    }

    const pageJson = document.getElementById('app')?.dataset.page;

    if (pageJson) {
        try {
            const page = JSON.parse(pageJson) as { props?: unknown };

            return resolveLanguageFromProps(page.props);
        } catch {
            // Fall back to the document language if the initial page payload is unavailable.
        }
    }

    return normalizeAppLanguage(document.documentElement.lang.slice(0, 2));
};

export function useFlashToast(): void {
    const languageRef = useRef<AppLanguage>(resolveInitialLanguage());

    useEffect(() => {
        const removeNavigateListener = router.on('navigate', (event) => {
            languageRef.current = resolveLanguageFromProps(
                event.detail.page.props,
            );
        });

        const removeFlashListener = router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const data = flash?.toast as FlashToast | undefined;

            if (!data) {
                return;
            }

            toast[data.type](
                translateAppText(languageRef.current, data.message),
            );
        });

        return () => {
            removeNavigateListener();
            removeFlashListener();
        };
    }, []);
}
