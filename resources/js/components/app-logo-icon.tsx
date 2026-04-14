import type { ImgHTMLAttributes } from 'react';

export default function AppLogoIcon(props: ImgHTMLAttributes<HTMLImageElement>) {
    const { alt = 'QRasa logo', ...rest } = props;

    return <img src="/img/logo.svg" alt={alt} {...rest} />;
}
