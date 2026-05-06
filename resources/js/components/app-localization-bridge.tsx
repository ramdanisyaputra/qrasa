import { useEffect, useRef } from 'react';
import { translateAppText, useAppLanguage } from '@/lib/app-language';
import type { AppLanguage } from '@/types';

const translatedAttributes = ['aria-label', 'placeholder', 'title'] as const;

const ignoredParentTags = new Set([
    'SCRIPT',
    'STYLE',
    'TEXTAREA',
    'CODE',
    'PRE',
]);

const shouldSkipElement = (element: Element): boolean =>
    element.closest('[data-no-translate]') !== null ||
    element.closest('[contenteditable="true"]') !== null;

const withOriginalWhitespace = (original: string, translated: string): string =>
    `${original.match(/^\s*/)?.[0] ?? ''}${translated}${original.match(/\s*$/)?.[0] ?? ''}`;

const translateVisibleText = (language: AppLanguage, value: string): string => {
    const trimmedValue = value.trim();

    if (trimmedValue === '') {
        return value;
    }

    const translatedValue = translateAppText(language, trimmedValue);

    if (translatedValue !== trimmedValue) {
        return withOriginalWhitespace(value, translatedValue);
    }

    if (language !== 'id') {
        return value;
    }

    const patternTranslations: Array<
        [RegExp, (match: RegExpMatchArray) => string]
    > = [
        [
            /^Table (.+) - (Available|Occupied|Reserved|Maintenance)$/i,
            (match) =>
                `Meja ${match[1]} - ${translateAppText(language, match[2])}`,
        ],
        [/^Table (.+)$/i, (match) => `Meja ${match[1]}`],
        [/^Paid: (.+)$/i, (match) => `Dibayar: ${match[1]}`],
        [/^By (.+)$/i, (match) => `Oleh ${match[1]}`],
        [
            /^Page (\d+) of (\d+)$/i,
            (match) => `Halaman ${match[1]} dari ${match[2]}`,
        ],
        [
            /^Page (\d+) from (\d+)$/i,
            (match) => `Halaman ${match[1]} dari ${match[2]}`,
        ],
        [
            /^Showing (\d+) of (\d+) records\.$/i,
            (match) => `Menampilkan ${match[1]} dari ${match[2]} data.`,
        ],
        [
            /^Show (\d+) more records$/i,
            (match) => `Tampilkan ${match[1]} data lagi`,
        ],
        [/^(\d+) orders?$/i, (match) => `${match[1]} pesanan`],
        [
            /^(\d+) orders? in 7 days$/i,
            (match) => `${match[1]} pesanan dalam 7 hari`,
        ],
        [/^(\d+) transactions?$/i, (match) => `${match[1]} transaksi`],
        [/^(\d+) movements?$/i, (match) => `${match[1]} mutasi`],
        [/^(\d+) records?$/i, (match) => `${match[1]} data`],
        [/^(\d+) seats?$/i, (match) => `${match[1]} kursi`],
        [/^(\d+) servings? sold$/i, (match) => `${match[1]} porsi terjual`],
        [
            /^(\d+) permissions? assigned$/i,
            (match) => `${match[1]} izin ditetapkan`,
        ],
        [/^(.+) selected$/i, (match) => `${match[1]} dipilih`],
        [/^Show (\d+)$/i, (match) => `Tampilkan ${match[1]}`],
        [/^Available stock: (.+)$/i, (match) => `Stok tersedia: ${match[1]}`],
    ];

    for (const [pattern, resolver] of patternTranslations) {
        const match = trimmedValue.match(pattern);

        if (match) {
            return withOriginalWhitespace(value, resolver(match));
        }
    }

    return value;
};

export function AppLocalizationBridge() {
    const language = useAppLanguage();
    const originalTextByNode = useRef<WeakMap<Text, string>>(new WeakMap());
    const translatedTextByNode = useRef<WeakMap<Text, string>>(new WeakMap());
    const originalAttributesByElement = useRef<
        WeakMap<
            Element,
            Partial<Record<(typeof translatedAttributes)[number], string>>
        >
    >(new WeakMap());
    const translatedAttributesByElement = useRef<
        WeakMap<
            Element,
            Partial<Record<(typeof translatedAttributes)[number], string>>
        >
    >(new WeakMap());

    useEffect(() => {
        const translateTextNode = (node: Text): void => {
            const parent = node.parentElement;

            if (
                parent === null ||
                ignoredParentTags.has(parent.tagName) ||
                shouldSkipElement(parent)
            ) {
                return;
            }

            const currentText = node.nodeValue ?? '';
            const previousOriginalText = originalTextByNode.current.get(node);
            const previousTranslatedText =
                translatedTextByNode.current.get(node);
            const originalText =
                previousOriginalText !== undefined &&
                currentText === previousTranslatedText
                    ? previousOriginalText
                    : currentText;

            originalTextByNode.current.set(node, originalText);

            const translatedText = translateVisibleText(language, originalText);
            translatedTextByNode.current.set(node, translatedText);

            if (node.nodeValue !== translatedText) {
                node.nodeValue = translatedText;
            }
        };

        const translateElementAttributes = (element: Element): void => {
            if (shouldSkipElement(element)) {
                return;
            }

            const originalAttributes =
                originalAttributesByElement.current.get(element) ?? {};
            const translatedAttributeValues =
                translatedAttributesByElement.current.get(element) ?? {};

            translatedAttributes.forEach((attribute) => {
                const currentValue = element.getAttribute(attribute);

                if (currentValue === null) {
                    return;
                }

                const previousOriginalValue = originalAttributes[attribute];
                const previousTranslatedValue =
                    translatedAttributeValues[attribute];
                const originalValue =
                    previousOriginalValue !== undefined &&
                    currentValue === previousTranslatedValue
                        ? previousOriginalValue
                        : currentValue;

                originalAttributes[attribute] = originalValue;

                const translatedValue = translateVisibleText(
                    language,
                    originalValue,
                );
                translatedAttributeValues[attribute] = translatedValue;

                if (currentValue !== translatedValue) {
                    element.setAttribute(attribute, translatedValue);
                }
            });

            originalAttributesByElement.current.set(
                element,
                originalAttributes,
            );
            translatedAttributesByElement.current.set(
                element,
                translatedAttributeValues,
            );
        };

        const translateNode = (node: Node): void => {
            if (node.nodeType === Node.TEXT_NODE) {
                translateTextNode(node as Text);

                return;
            }

            if (node.nodeType !== Node.ELEMENT_NODE) {
                return;
            }

            const element = node as Element;

            translateElementAttributes(element);

            element
                .querySelectorAll('*')
                .forEach((child) => translateElementAttributes(child));

            const walker = document.createTreeWalker(
                element,
                NodeFilter.SHOW_TEXT,
            );
            let currentNode = walker.nextNode();

            while (currentNode !== null) {
                translateTextNode(currentNode as Text);
                currentNode = walker.nextNode();
            }
        };

        translateNode(document.body);

        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach(translateNode);

                if (mutation.type === 'characterData') {
                    translateNode(mutation.target);
                }

                if (mutation.type === 'attributes') {
                    translateNode(mutation.target);
                }
            });
        });

        observer.observe(document.body, {
            attributes: true,
            attributeFilter: [...translatedAttributes],
            characterData: true,
            childList: true,
            subtree: true,
        });

        return () => observer.disconnect();
    }, [language]);

    return null;
}
