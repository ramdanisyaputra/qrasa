import type { ImgHTMLAttributes } from 'react';
import { isDefaultBranchLogo } from '@/lib/brand-theme';

export default function AppLogoIcon(
    props: ImgHTMLAttributes<HTMLImageElement>,
) {
    const {
        alt = 'QRasa logo',
        className,
        src = '/img/logo.svg',
        ...rest
    } = props;

    if (!isDefaultBranchLogo(src)) {
        return <img src={src} alt={alt} className={className} {...rest} />;
    }

    return (
        <svg
            aria-label={alt}
            className={className}
            fill="none"
            role="img"
            viewBox="0 0 64 64"
            xmlns="http://www.w3.org/2000/svg"
        >
            <rect
                width="64"
                height="64"
                rx="14"
                fill="var(--qrasa-brand-primary, #b11226)"
            />
            <circle cx="31" cy="30" r="18" fill="#ffffff" />
            <circle
                cx="31"
                cy="30"
                r="10"
                fill="var(--qrasa-brand-secondary, #8f1020)"
            />
            <path
                d="M42 42L51 51"
                stroke="#ffffff"
                strokeLinecap="round"
                strokeWidth="8"
            />
            <rect x="25" y="24" width="5" height="5" rx="1.2" fill="#fff" />
            <rect x="33" y="24" width="5" height="5" rx="1.2" fill="#fff" />
            <rect x="25" y="32" width="5" height="5" rx="1.2" fill="#fff" />
            <rect x="33" y="33" width="4" height="4" rx="1" fill="#fff" />
        </svg>
    );
}
