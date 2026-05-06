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

    return [
        primary,
        secondary,
        mixHexColors(primary, '#ffffff', 0.36),
        mixHexColors(secondary, '#ffffff', 0.36),
        mixHexColors(primary, '#111827', 0.22),
        mixHexColors(secondary, '#111827', 0.22),
        mixHexColors(primary, secondary, 0.5),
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
