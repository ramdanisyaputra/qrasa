import AppLogoIcon from '@/components/app-logo-icon';

type AppLogoProps = {
    containerClassName?: string;
    iconClassName?: string;
    src?: string;
};

export default function AppLogo({
    containerClassName = 'flex h-9 w-9 items-center justify-center',
    iconClassName = 'h-8 w-8 object-contain',
    src,
}: AppLogoProps) {
    return (
        <div className={containerClassName}>
            <AppLogoIcon src={src} className={iconClassName} />
        </div>
    );
}
