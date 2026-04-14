import AppLogoIcon from '@/components/app-logo-icon';

type AppLogoProps = {
    containerClassName?: string;
    iconClassName?: string;
};

export default function AppLogo({
    containerClassName = 'flex h-9 w-9 items-center justify-center',
    iconClassName = 'h-8 w-8 object-contain',
}: AppLogoProps) {
    return (
        <div className={containerClassName}>
            <AppLogoIcon className={iconClassName} />
        </div>
    );
}
