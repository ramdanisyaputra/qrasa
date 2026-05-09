import { defaultBranchBranding } from '@/lib/brand-theme';

type RgbColor = {
    red: number;
    green: number;
    blue: number;
};

const parseHexColor = (value: string): RgbColor | null => {
    const normalizedValue = value.trim().replace(/^#/, '');

    if (!/^[0-9a-f]{6}$/i.test(normalizedValue)) {
        return null;
    }

    return {
        red: Number.parseInt(normalizedValue.slice(0, 2), 16),
        green: Number.parseInt(normalizedValue.slice(2, 4), 16),
        blue: Number.parseInt(normalizedValue.slice(4, 6), 16),
    };
};

const toHexChannel = (value: number): string =>
    Math.round(value).toString(16).padStart(2, '0');

const normalizeHexColor = (value: string, fallback: string): string => {
    const parsedColor = parseHexColor(value);

    if (parsedColor === null) {
        return fallback;
    }

    return `#${toHexChannel(parsedColor.red)}${toHexChannel(parsedColor.green)}${toHexChannel(parsedColor.blue)}`;
};

const colorChannelToLinear = (value: number): number => {
    const normalizedValue = value / 255;

    return normalizedValue <= 0.03928
        ? normalizedValue / 12.92
        : ((normalizedValue + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = (color: string): number => {
    const parsedColor = parseHexColor(color);

    if (parsedColor === null) {
        return 0;
    }

    return (
        0.2126 * colorChannelToLinear(parsedColor.red) +
        0.7152 * colorChannelToLinear(parsedColor.green) +
        0.0722 * colorChannelToLinear(parsedColor.blue)
    );
};

const contrastAgainstWhite = (color: string): number =>
    1.05 / (relativeLuminance(color) + 0.05);

export const mixHexColors = (
    color: string,
    targetColor: string,
    targetWeight: number,
): string => {
    const source = parseHexColor(color);
    const target = parseHexColor(targetColor);

    if (source === null || target === null) {
        return normalizeHexColor(color, defaultBranchBranding.primary_color);
    }

    const sourceWeight = 1 - targetWeight;

    return `#${toHexChannel(source.red * sourceWeight + target.red * targetWeight)}${toHexChannel(source.green * sourceWeight + target.green * targetWeight)}${toHexChannel(source.blue * sourceWeight + target.blue * targetWeight)}`;
};

const ensureVisibleOnLightSurface = (
    color: string,
    fallbackColor: string,
): string => {
    let visibleColor = normalizeHexColor(color, fallbackColor);

    if (contrastAgainstWhite(visibleColor) >= 2.2) {
        return visibleColor;
    }

    visibleColor = mixHexColors(visibleColor, '#111827', 0.22);

    if (contrastAgainstWhite(visibleColor) >= 2.2) {
        return visibleColor;
    }

    return mixHexColors(fallbackColor, '#111827', 0.2);
};

export const buildBrandChartPalette = (
    primaryColor: string,
    secondaryColor: string,
): string[] => {
    const primary = normalizeHexColor(
        primaryColor,
        defaultBranchBranding.primary_color,
    );
    const rawSecondary = normalizeHexColor(
        secondaryColor,
        defaultBranchBranding.secondary_color,
    );
    const secondary =
        primary.toLowerCase() !== defaultBranchBranding.primary_color &&
        rawSecondary.toLowerCase() === defaultBranchBranding.secondary_color
            ? mixHexColors(primary, '#111827', 0.18)
            : rawSecondary;
    const visibleSecondary = ensureVisibleOnLightSurface(secondary, primary);

    return [
        ensureVisibleOnLightSurface(
            primary,
            defaultBranchBranding.primary_color,
        ),
        visibleSecondary,
        ensureVisibleOnLightSurface(
            mixHexColors(primary, '#ffffff', 0.32),
            primary,
        ),
        ensureVisibleOnLightSurface(
            mixHexColors(visibleSecondary, '#ffffff', 0.32),
            primary,
        ),
        ensureVisibleOnLightSurface(
            mixHexColors(primary, '#111827', 0.22),
            primary,
        ),
        ensureVisibleOnLightSurface(
            mixHexColors(visibleSecondary, '#111827', 0.22),
            primary,
        ),
        ensureVisibleOnLightSurface(
            mixHexColors(primary, visibleSecondary, 0.5),
            primary,
        ),
    ];
};

export const buildBrandChartColors = (
    primaryColor: string,
    secondaryColor: string,
) => {
    const palette = buildBrandChartPalette(primaryColor, secondaryColor);

    return {
        palette,
        primary: palette[0],
        secondary: palette[1],
        mutedPrimary: mixHexColors(palette[0], '#ffffff', 0.5),
        softPrimary: mixHexColors(palette[0], '#ffffff', 0.78),
        grid: mixHexColors(palette[0], '#ffffff', 0.84),
        cursor: mixHexColors(palette[0], '#ffffff', 0.9),
        track: mixHexColors(palette[0], '#ffffff', 0.88),
    };
};
