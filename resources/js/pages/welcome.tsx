import type { UrlMethodPair } from '@inertiajs/core';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    AnimatePresence,
    motion,
    useReducedMotion,
    useScroll,
} from 'framer-motion';
import type { Variants } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import 'lenis/dist/lenis.css';
import {
    ArrowRight,
    BadgeCheck,
    Check,
    ChevronDown,
    LayoutDashboard,
    Menu,
    PackageCheck,
    ReceiptText,
    ScanQrCode,
    ShieldCheck,
    Sparkles,
    Star,
    Store,
    TabletSmartphone,
    TicketPercent,
    Users,
    WalletCards,
    X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { dashboard, login, register } from '@/routes';

type NavLink = {
    label: string;
    href: string;
};

type HighlightStat = {
    value: string;
    label: string;
};

type WorkflowStep = {
    title: string;
    description: string;
    icon: LucideIcon;
};

type FeatureCard = {
    title: string;
    description: string;
    icon: LucideIcon;
    badge: string;
    bullets: string[];
};

type Testimonial = {
    quote: string;
    author: string;
    role: string;
    initials: string;
};

type FaqItem = {
    question: string;
    answer: string;
};

const navLinks: NavLink[] = [
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Features', href: '#features' },
    { label: 'Branches', href: '#branches-roles' },
    { label: 'AI Assistant', href: '#ai-assistant' },
    { label: 'FAQ', href: '#faq' },
];

const heroHighlights = [
    'Built-in AI assistant for owners',
    'Multi-branch roles and reporting',
    'No customer app required',
    'Orders arrive in real time at the cashier',
];

const heroStats: HighlightStat[] = [
    {
        value: '100+',
        label: 'restaurants, cafes, and service teams start digital with QRasa',
    },
    {
        value: '< 1 hour',
        label: 'estimated onboarding for outlets with prepared data',
    },
    {
        value: 'AI insights',
        label: 'ask about sales, best sellers, promos, busy hours, and stock',
    },
];

const heroGuestPreviewCategories = ['All', 'Food', 'Drinks'];

const heroGuestPreviewItems = [
    {
        name: 'Special Fried Rice',
        description: 'Best seller today',
        price: 'Rp 32.000',
        accent: 'border-[#f2d4da] bg-[#fff8f9]',
    },
    {
        name: 'Large Iced Tea',
        description: 'A favorite for sharing',
        price: 'Rp 12.000',
        accent: 'border-[#edf1f5] bg-[#fbfdff]',
    },
];

const heroGuestOrderItems = [
    {
        name: 'Special Fried Rice',
        quantity: 1,
        price: 'Rp 32.000',
    },
    {
        name: 'Large Iced Tea',
        quantity: 1,
        price: 'Rp 12.000',
    },
];

const heroFloatingFeatures = [
    {
        title: 'QRasa AI',
        description: 'Ask sales, best sellers, busy hours, promos, and stock.',
        badge: 'Owner insights',
        icon: Sparkles,
        iconClassName: 'bg-[#fef2f3] text-[#b11226]',
        placementClassName: 'xl:-left-20 xl:top-8 2xl:-left-24 2xl:top-10',
    },
    {
        title: 'Stock & Promos',
        description:
            'Connect recipes, ingredients, vouchers, bundles, and restock work.',
        badge: 'Connected',
        icon: PackageCheck,
        iconClassName: 'bg-[#fff7ed] text-[#ea580c]',
        placementClassName:
            'xl:-right-8 xl:bottom-72 2xl:-right-24 2xl:bottom-10',
    },
];

const brandLoop = [
    'Northside Cafe',
    'Harbor Grill',
    'Market Kitchen',
    'City Bistro',
    'Garden Deli',
    'Corner Coffee',
    'Sushi House',
    'Taco Street',
];

const workflowSteps: WorkflowStep[] = [
    {
        title: 'Scan & Order',
        description:
            'Customers scan the QR at the table, view the menu, and send orders directly from their phone.',
        icon: ScanQrCode,
    },
    {
        title: 'Automated Flow',
        description:
            'Orders arrive directly at the cashier and kitchen without repeated writing or misheard items.',
        icon: TabletSmartphone,
    },
    {
        title: 'Easy Management',
        description:
            'Owners can monitor tables, transactions, stock, daily performance, and AI recommendations from one place.',
        icon: LayoutDashboard,
    },
];

const coreFeatures: FeatureCard[] = [
    {
        title: 'Digital Menu',
        description:
            'Update menus, prices, photos, and stock status in seconds without reprinting.',
        icon: Store,
        badge: 'Fast updates',
        bullets: [
            'Menus stay accurate',
            'Promos are easy to show',
            'Cleaner customer experience',
        ],
    },
    {
        title: 'Table Management',
        description:
            'See empty, active, waiting, and ready-to-pay tables in real time.',
        icon: BadgeCheck,
        badge: 'Real-time status',
        bullets: [
            'Reduce staff miscommunication',
            'Helps during rush hours',
            'More organized outlet monitoring',
        ],
    },
    {
        title: 'Centralized Payments',
        description:
            'Cash, bank transfer, QR payment, or card payments can be processed from the same cashier dashboard.',
        icon: WalletCards,
        badge: 'One dashboard',
        bullets: [
            'Faster cashier work',
            'Clear transaction history',
            'Easier daily closing',
        ],
    },
];

const branchRoleFeatures: FeatureCard[] = [
    {
        title: 'Multi-Branch Workspace',
        description:
            'Owners can manage more than one outlet from one QRasa account while keeping daily operations separated by branch.',
        icon: Store,
        badge: 'Many outlets',
        bullets: [
            'Branch switch stays in the sidebar',
            'Menus, tables, orders, and payments stay branch-scoped',
            'Owner reports can compare or combine branch performance',
        ],
    },
    {
        title: 'Roles Per Branch',
        description:
            'Assign staff access by branch and job, so a user can be manager in one outlet and cashier in another.',
        icon: Users,
        badge: 'Per-branch access',
        bullets: [
            'Different role per outlet',
            'Cleaner cashier, kitchen, and supply permissions',
            'Less risk from shared admin access',
        ],
    },
    {
        title: 'Owner Oversight',
        description:
            'Owners get all-branch visibility for reports and decisions while branch teams only see the tools they need.',
        icon: ShieldCheck,
        badge: 'Central control',
        bullets: [
            'All-branch reporting for owners',
            'Branch-level accountability',
            'Ready for growing restaurant groups',
        ],
    },
];

const branchAccessRows = [
    {
        branch: 'Downtown',
        focus: 'Flagship outlet',
        roles: ['Owner', 'Manager', 'Cashier', 'Kitchen'],
        note: 'Full dine-in flow',
    },
    {
        branch: 'Harbor',
        focus: 'Weekend outlet',
        roles: ['Owner', 'Manager', 'Cashier'],
        note: 'Branch-scoped sales',
    },
    {
        branch: 'Airport',
        focus: 'Supply-heavy outlet',
        roles: ['Owner', 'Supply', 'Kitchen'],
        note: 'Stock and recipes',
    },
    {
        branch: 'Mall',
        focus: 'High-traffic outlet',
        roles: ['Owner', 'Manager', 'Cashier', 'Kitchen'],
        note: 'Peak-hour controls',
    },
    {
        branch: 'Campus',
        focus: 'Fast-service outlet',
        roles: ['Owner', 'Manager', 'Cashier'],
        note: 'Quick counter sales',
    },
    {
        branch: 'Central',
        focus: 'Admin-led outlet',
        roles: ['Owner', 'Manager', 'Supply'],
        note: 'Role-limited tools',
    },
];

const advancedFeatures: FeatureCard[] = [
    {
        title: 'Promos & Bundles',
        description:
            'Create vouchers, bonus items, bundles, and repeat-order promos without manual cashier calculations.',
        icon: TicketPercent,
        badge: 'Encourage repeat orders',
        bullets: [
            'Manual vouchers',
            'Automatic promos',
            'Works for QR, cashier, and takeaway',
        ],
    },
    {
        title: 'Supply Chain',
        description:
            'Ingredients, recipes, suppliers, and stock movements stay connected so operations are better prepared.',
        icon: PackageCheck,
        badge: 'Better stock control',
        bullets: [
            'Recipes per menu',
            'Automatic stock deduction',
            'Better planned restocking',
        ],
    },
    {
        title: 'Owner Reports',
        description:
            'See revenue, order sources, best-selling menus, and branch performance in owner-friendly reports.',
        icon: ReceiptText,
        badge: 'Decision-ready',
        bullets: [
            'Chart per filter',
            'Export owner-ready',
            'Faster decision-making',
        ],
    },
];

const aiAssistantHighlights = [
    'Check sales, best-selling menus, order sources, and busy hours in real time',
    'See the most effective promos without opening many pages',
    'Get more relevant operations, stock, and restock suggestions',
    'Fast answers in language owners can understand',
];

const promoPreviewCampaigns = [
    {
        name: 'Lunch Value Combo',
        badge: 'Auto',
        detail: 'Chicken rice + iced tea at your branch currency',
        meta: 'QR Menu • Cashier • Takeaway',
    },
    {
        name: 'Buy 2 Coffees, Get a Donut',
        badge: 'Bonus',
        detail: 'Bonus item applies automatically without cashier input',
        meta: 'Great for afternoon traffic and repeat orders',
    },
    {
        name: 'COMEBACK10',
        badge: 'Voucher',
        detail: 'Customers get 10% off on their second order',
        meta: 'Useful for outlet loyalty campaigns',
    },
];

const promoPreviewPerformance = [
    {
        label: 'Takeaway',
        count: '6x',
        progress: 78,
        tone: 'bg-[#ea580c]',
    },
    {
        label: 'QR Menu',
        count: '5x',
        progress: 66,
        tone: 'bg-[#b11226]',
    },
    {
        label: 'Cashier',
        count: '3x',
        progress: 44,
        tone: 'bg-[#2563eb]',
    },
];

const ownerReportBars = [
    { label: 'Mon', value: 42 },
    { label: 'Tue', value: 58 },
    { label: 'Wed', value: 49 },
    { label: 'Thu', value: 73 },
    { label: 'Fri', value: 86 },
    { label: 'Sat', value: 69 },
];

const ownerReportSources = [
    { label: 'QR Menu', value: '42%', tone: 'bg-[#b11226]/10 text-[#b11226]' },
    { label: 'Takeaway', value: '27%', tone: 'bg-[#fff7ed] text-[#ea580c]' },
    {
        label: 'Delivery App',
        value: '18%',
        tone: 'bg-[#ecfdf3] text-[#15803d]',
    },
    { label: 'Marketplace', value: '13%', tone: 'bg-[#eef2ff] text-[#4338ca]' },
];

const supplyChainAlerts = [
    {
        name: 'Chicken Fillet',
        stock: '6.2 kg',
        progress: 24,
        tone: 'bg-[#ef4444]',
    },
    {
        name: 'Red Chili',
        stock: '1.4 kg',
        progress: 38,
        tone: 'bg-[#f97316]',
    },
    {
        name: 'Premium Rice',
        stock: '18 kg',
        progress: 72,
        tone: 'bg-[#22c55e]',
    },
];

const aiAssistantPreview = [
    'Signature Fried Rice is still this week’s best seller',
    'Peak orders happen around 19:00 - 21:00',
    'Lunch Value Combo is used most often from takeaway orders',
    'Chicken and chili stock should be increased before rush hour',
];

const testimonials: Testimonial[] = [
    {
        quote: 'Weekends are much calmer now. Customers scan the QR themselves, cashiers can focus on closing and the kitchen stays more organized.',
        author: 'Maya Chen',
        role: 'Owner Harbor Grill',
        initials: 'MC',
    },
    {
        quote: 'Before QRasa, rush-hour orders were often misrouted. Now the flow is clearer and staff are less overwhelmed.',
        author: 'Daniel Reyes',
        role: 'Owner Corner Coffee',
        initials: 'DR',
    },
    {
        quote: 'I like that daily reports are ready right away. We no longer need manual recaps before closing.',
        author: 'Aisha Karim',
        role: 'Owner Market Kitchen',
        initials: 'AK',
    },
];

const faqs: FaqItem[] = [
    {
        question: 'Do customers need to install an app?',
        answer: 'No. Customers simply scan the QR from their phone camera and the menu opens directly in the browser.',
    },
    {
        question: 'Do I need expensive hardware to start using QRasa?',
        answer: 'No. You can start with an existing tablet, laptop, or phone as long as it has a browser and internet connection.',
    },
    {
        question:
            'Is the initial setup difficult or does it need a technician?',
        answer: 'Setup is designed to be simple. The QRasa team can help with onboarding, initial menu entry, and basic operation adjustments.',
    },
    {
        question: 'Is QRasa suitable for small restaurants and growing teams?',
        answer: 'Yes. QRasa is built for cafes, quick-service restaurants, casual dining teams, and multi-branch operators that want simpler digital operations.',
    },
    {
        question: 'Can QRasa support multiple branches and staff roles?',
        answer: 'Yes. Owners can manage multiple branches from one workspace, assign staff roles per branch, and combine branch data for owner-level reports.',
    },
];

const EASE = [0.22, 1, 0.36, 1] as const;

const staggerVariants: Variants = {
    hidden: {},
    visible: {
        transition: {
            staggerChildren: 0.12,
        },
    },
};

const itemVariants: Variants = {
    hidden: {
        opacity: 0,
        y: 28,
    },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.7,
            ease: EASE,
        },
    },
};

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(' ');
}

function SmartLink({
    href,
    className,
    children,
}: {
    href: string | UrlMethodPair;
    className: string;
    children: ReactNode;
}) {
    if (
        typeof href === 'string' &&
        (href.startsWith('#') || href.startsWith('mailto:'))
    ) {
        return (
            <a href={href} className={className}>
                {children}
            </a>
        );
    }

    return (
        <Link href={href} className={className}>
            {children}
        </Link>
    );
}

function SectionHeading({
    eyebrow,
    title,
    description,
    centered = true,
}: {
    eyebrow: string;
    title: string;
    description: string;
    centered?: boolean;
}) {
    return (
        <div className={cx('space-y-3', centered && 'text-center')}>
            <div
                className={cx(
                    'inline-flex items-center gap-2 rounded-full border border-[#f3d6db] bg-white px-3 py-1 text-xs font-semibold tracking-[0.18em] text-[#b11226] uppercase',
                    centered && 'mx-auto',
                )}
            >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{eyebrow}</span>
            </div>
            <div className="space-y-3">
                <h2 className="font-[Plus_Jakarta_Sans] text-2xl leading-tight font-bold tracking-tight text-[#111827] sm:text-4xl">
                    {title}
                </h2>
                <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#6b7280] sm:text-lg">
                    {description}
                </p>
            </div>
        </div>
    );
}

function TestimonialStars() {
    return (
        <div className="flex items-center gap-1 text-[#f59e0b]">
            {Array.from({ length: 5 }).map((_, index) => (
                <Star key={index} className="h-4 w-4 fill-current" />
            ))}
        </div>
    );
}

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { auth } = usePage<{ auth: { user?: unknown } }>().props;
    const shouldReduceMotion = useReducedMotion();
    const { scrollYProgress } = useScroll();
    const [openFaq, setOpenFaq] = useState(0);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    const dashboardUrl = dashboard();
    const primaryHref = auth.user
        ? dashboardUrl
        : canRegister
          ? register()
          : login();
    const primaryLabel = auth.user
        ? 'Open Dashboard'
        : canRegister
          ? 'Try AI POS Free'
          : 'Log in to Start';
    const finalPrimaryLabel = auth.user
        ? 'Open Dashboard'
        : canRegister
          ? 'Start AI POS Free'
          : 'Log in Now';

    const revealProps = shouldReduceMotion
        ? {}
        : {
              initial: 'hidden' as const,
              whileInView: 'visible' as const,
              viewport: { once: true, amount: 0.2 },
          };

    useEffect(() => {
        if (shouldReduceMotion || typeof window === 'undefined') {
            return;
        }

        let frameId = 0;
        let isMounted = true;
        let lenis: {
            destroy: () => void;
            raf: (teame: number) => void;
        } | null = null;

        const setupLenis = async () => {
            const { default: Lenis } = await import('lenis');

            if (!isMounted) {
                return;
            }

            lenis = new Lenis({
                anchors: true,
                duration: 1.05,
                wheelMultiplier: 0.95,
                touchMultiplier: 1,
                easing: (t: number) => 1 - Math.pow(1 - t, 4),
            });

            const raf = (teame: number) => {
                lenis?.raf(teame);
                frameId = window.requestAnimationFrame(raf);
            };

            frameId = window.requestAnimationFrame(raf);
        };

        void setupLenis();

        return () => {
            isMounted = false;

            if (frameId) {
                window.cancelAnimationFrame(frameId);
            }

            lenis?.destroy();
        };
    }, [shouldReduceMotion]);

    return (
        <>
            <Head title="QRasa | AI-Powered Restaurant POS + QR Menu Ordering">
                <meta
                    head-key="description"
                    name="description"
                    content="QRasa is an AI-powered restaurant POS and QR menu platform for multi-branch operations, branch roles, cashier orders, kitchen display, payments, promos, stock, reports, and owner AI insights."
                />
                <meta
                    head-key="keywords"
                    name="keywords"
                    content="QRasa, AI restaurant POS, global restaurant POS, multi currency restaurant POS, multi branch restaurant POS, branch role permissions, restaurant QR menu, restaurant cashier system, kitchen display, restaurant reports, owner AI assistant"
                />
                <meta
                    head-key="og-title"
                    property="og:title"
                    content="QRasa - AI-Powered Restaurant POS and QR Menu"
                />
                <meta
                    head-key="og-description"
                    property="og:description"
                    content="Run multi-branch QR ordering, branch roles, cashier, kitchen, payments, promos, stock, reports, and owner AI insights from one restaurant platform."
                />
                <meta
                    head-key="twitter-title"
                    name="twitter:title"
                    content="QRasa - AI-Powered Restaurant POS and QR Menu"
                />
                <meta
                    head-key="twitter-description"
                    name="twitter:description"
                    content="AI-powered restaurant operations for multi-branch teams, QR menus, cashier orders, kitchen display, payments, stock, reports, and owner decisions."
                />
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=plus-jakarta-sans:500,600,700,800|inter:400,500,600,700"
                    rel="stylesheet"
                />
            </Head>

            <div className="relative min-h-screen overflow-x-clip bg-[#fcfbfc] text-[#111827]">
                {/* ── Scroll progress bar ── */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-1 bg-white/40 backdrop-blur-sm"
                >
                    <motion.div
                        className="h-full bg-[linear-gradient(90deg,#b11226_0%,#ef4444_62%,#f97316_100%)] shadow-[0_10px_24px_-10px_rgba(177,18,38,0.7)]"
                        style={{ scaleX: scrollYProgress, originX: 0 }}
                    />
                </div>

                <div className="pointer-events-none absolute inset-x-0 top-0 h-[42rem] bg-[radial-gradient(circle_at_top_left,_rgba(177,18,38,0.12),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(177,18,38,0.08),_transparent_28%),linear-gradient(180deg,_#fff_0%,_#fcfbfc_52%,_#f8fafc_100%)]" />
                <div className="pointer-events-none absolute top-24 left-[-6rem] h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(177,18,38,0.15)_0%,_rgba(177,18,38,0)_70%)] blur-2xl" />
                <div className="pointer-events-none absolute top-[28rem] right-[-5rem] h-80 w-80 rounded-full bg-[radial-gradient(circle,_rgba(17,24,39,0.08)_0%,_rgba(17,24,39,0)_72%)] blur-2xl" />

                <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6 sm:pt-4 lg:px-10">
                    <div className="mx-auto max-w-7xl">
                        {/* Liquid Glass Navbar — macOS Tahoe style */}
                        <nav
                            className="relative rounded-[1.75rem] px-3 py-3 sm:px-4 lg:px-5"
                            style={{
                                background:
                                    'linear-gradient(135deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.52) 40%, rgba(245,240,255,0.48) 70%, rgba(255,255,255,0.60) 100%)',
                                backdropFilter: 'blur(32px) saturate(1.8)',
                                WebkitBackdropFilter: 'blur(32px) saturate(1.8)',
                                boxShadow:
                                    '0 0 0 1px rgba(255,255,255,0.55) inset, 0 0 0 1.5px rgba(177,18,38,0.08) inset, 0 8px 32px -8px rgba(17,24,39,0.18), 0 2px 8px -2px rgba(177,18,38,0.10), 0 24px 55px -38px rgba(17,24,39,0.32)',
                                border: '1px solid transparent',
                                backgroundClip: 'padding-box',
                            }}
                        >
                            {/* Iridescent shimmer border (pseudo-element via absolute div) */}
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 rounded-[1.75rem]"
                                style={{
                                    background:
                                        'linear-gradient(120deg, rgba(255,200,200,0.55) 0%, rgba(200,180,255,0.38) 25%, rgba(180,220,255,0.35) 50%, rgba(255,220,180,0.38) 75%, rgba(255,200,220,0.50) 100%)',
                                    mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                                    WebkitMask:
                                        'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                                    maskComposite: 'exclude',
                                    WebkitMaskComposite: 'xor',
                                    padding: '1.5px',
                                    zIndex: 0,
                                }}
                            />
                            {/* Specular highlight strip at the top */}
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-6 top-0 h-[1px] rounded-full"
                                style={{
                                    background:
                                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.9) 30%, rgba(255,255,255,0.95) 50%, rgba(255,255,255,0.9) 70%, transparent 100%)',
                                    zIndex: 1,
                                }}
                            />
                            <div className="flex items-center justify-between gap-3">
                                <a
                                    href="#hero"
                                    className="flex min-w-0 items-center gap-3"
                                >
                                    <div className="min-w-0 leading-tight">
                                        <picture>
                                            <source
                                                media="(min-width: 640px)"
                                                srcSet="/img/logo-512.png"
                                            />
                                            <img
                                                src="/img/logo-192.png"
                                                alt="QRasa"
                                                className="h-10 w-10 object-contain sm:h-11 sm:w-11"
                                            />
                                        </picture>
                                    </div>
                                </a>

                                <div
                                    className="relative hidden items-center rounded-full p-1 lg:flex"
                                    style={{
                                        background:
                                            'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(245,242,255,0.40) 100%)',
                                        backdropFilter: 'blur(12px)',
                                        WebkitBackdropFilter: 'blur(12px)',
                                        boxShadow:
                                            '0 0 0 1px rgba(255,255,255,0.70) inset, 0 0 0 1px rgba(177,18,38,0.07)',
                                    }}
                                >
                                    {navLinks.map((item) => (
                                        <a
                                            key={item.label}
                                            href={item.href}
                                            className="relative rounded-full px-3 py-2 text-sm font-medium text-[#374151] transition-all duration-200 hover:text-[#b11226] xl:px-4"
                                            style={{
                                                // subtle glass pill on hover handled via onMouseEnter inline for purity,
                                                // but we rely on group/class approach
                                            }}
                                            onMouseEnter={(e) => {
                                                const el = e.currentTarget;
                                                el.style.background =
                                                    'linear-gradient(135deg, rgba(255,255,255,0.85) 0%, rgba(255,240,244,0.70) 100%)';
                                                el.style.boxShadow =
                                                    '0 0 0 1px rgba(255,255,255,0.9) inset, 0 2px 8px -2px rgba(177,18,38,0.12)';
                                            }}
                                            onMouseLeave={(e) => {
                                                const el = e.currentTarget;
                                                el.style.background = '';
                                                el.style.boxShadow = '';
                                            }}
                                        >
                                            {item.label}
                                        </a>
                                    ))}
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    {!auth.user && (
                                        <Link
                                            href={login()}
                                            className="hidden rounded-full px-4 py-2 text-sm font-medium text-[#4b5563] transition hover:bg-[#f8fafc] hover:text-[#111827] md:inline-flex"
                                        >
                                            Log in
                                        </Link>
                                    )}

                                    {!auth.user && (
                                        <Link
                                            href={login()}
                                            aria-label="Log in"
                                            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#e7ebf0] bg-white text-[#4b5563] transition hover:border-[#f0d4d9] hover:text-[#b11226] md:hidden"
                                        >
                                            <LayoutDashboard className="h-4 w-4" />
                                        </Link>
                                    )}

                                    <motion.div
                                        className="hidden sm:block"
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 1.03 }
                                        }
                                        whileTap={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 0.98 }
                                        }
                                    >
                                        <SmartLink
                                            href={primaryHref}
                                            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#b11226] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-white shadow-[0_18px_40px_-20px_rgba(177,18,38,0.95)] transition hover:bg-[#920f1f]"
                                        >
                                            <span>{primaryLabel}</span>
                                            <ArrowRight className="h-4 w-4" />
                                        </SmartLink>
                                    </motion.div>

                                    <motion.div
                                        className="sm:hidden"
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 1.02 }
                                        }
                                        whileTap={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 0.98 }
                                        }
                                    >
                                        <SmartLink
                                            href={primaryHref}
                                            className="inline-flex shrink-0 items-center rounded-full bg-[#b11226] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_16px_34px_-22px_rgba(177,18,38,0.95)] transition hover:bg-[#920f1f]"
                                        >
                                            {auth.user ? 'Dashboard' : 'AI POS'}
                                        </SmartLink>
                                    </motion.div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setMobileNavOpen(
                                                (current) => !current,
                                            )
                                        }
                                        aria-label={
                                            mobileNavOpen
                                                ? 'Close navigation'
                                                : 'Open navigation'
                                        }
                                        aria-expanded={mobileNavOpen}
                                        aria-controls="mobile-nav"
                                        className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#374151] transition-all duration-200 hover:text-[#b11226] lg:hidden"
                                        style={{
                                            background:
                                                'linear-gradient(135deg, rgba(255,255,255,0.72) 0%, rgba(245,242,255,0.55) 100%)',
                                            backdropFilter: 'blur(12px)',
                                            WebkitBackdropFilter: 'blur(12px)',
                                            boxShadow:
                                                '0 0 0 1px rgba(255,255,255,0.80) inset, 0 0 0 1px rgba(17,24,39,0.08)',
                                        }}
                                    >
                                        {mobileNavOpen ? (
                                            <X className="h-4 w-4" />
                                        ) : (
                                            <Menu className="h-4 w-4" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <AnimatePresence initial={false}>
                                {mobileNavOpen && (
                                    <motion.div
                                        id="mobile-nav"
                                        initial={
                                            shouldReduceMotion
                                                ? false
                                                : { height: 0, opacity: 0 }
                                        }
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={
                                            shouldReduceMotion
                                                ? { height: 0, opacity: 0 }
                                                : { height: 0, opacity: 0 }
                                        }
                                        transition={{
                                            duration: 0.28,
                                            ease: EASE,
                                        }}
                                        className="overflow-hidden lg:hidden"
                                    >
                                        <div
                                            className="mt-3 pt-3"
                                            style={{
                                                borderTop:
                                                    '1px solid rgba(255,255,255,0.55)',
                                            }}
                                        >
                                            <div className="grid gap-2">
                                                {navLinks.map((item) => (
                                                    <a
                                                        key={item.label}
                                                        href={item.href}
                                                        onClick={() =>
                                                            setMobileNavOpen(
                                                                false,
                                                            )
                                                        }
                                                        className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium text-[#374151] transition-all duration-200 hover:text-[#b11226]"
                                                        style={{
                                                            background:
                                                                'linear-gradient(135deg, rgba(255,255,255,0.65) 0%, rgba(245,242,255,0.48) 100%)',
                                                            backdropFilter: 'blur(12px)',
                                                            WebkitBackdropFilter:
                                                                'blur(12px)',
                                                            boxShadow:
                                                                '0 0 0 1px rgba(255,255,255,0.75) inset, 0 0 0 1px rgba(17,24,39,0.06)',
                                                        }}
                                                    >
                                                        <span>
                                                            {item.label}
                                                        </span>
                                                        <ArrowRight className="h-4 w-4 text-[#9ca3af]" />
                                                    </a>
                                                ))}
                                            </div>

                                            {!auth.user && (
                                                <div className="mt-3 grid gap-2 md:hidden">
                                                    <Link
                                                        href={login()}
                                                        className="inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-semibold text-[#374151] transition-all duration-200 hover:text-[#b11226]"
                                                        style={{
                                                            background:
                                                                'linear-gradient(135deg, rgba(255,255,255,0.75) 0%, rgba(245,242,255,0.55) 100%)',
                                                            backdropFilter:
                                                                'blur(12px)',
                                                            WebkitBackdropFilter:
                                                                'blur(12px)',
                                                            boxShadow:
                                                                '0 0 0 1px rgba(255,255,255,0.85) inset, 0 0 0 1px rgba(17,24,39,0.07)',
                                                        }}
                                                    >
                                                        Log in
                                                    </Link>
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </nav>
                    </div>
                </header>

                <main className="relative mx-auto w-full max-w-7xl px-4 pt-3 pb-8 sm:px-6 sm:pt-5 sm:pb-12 lg:px-10 lg:pt-6 lg:pb-16">
                    <motion.section
                        id="hero"
                        className="grid scroll-mt-28 items-center gap-10 pt-0 pb-20 sm:scroll-mt-32 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.78fr)] lg:gap-10 lg:pb-24 xl:grid-cols-[minmax(0,0.98fr)_minmax(24rem,0.82fr)] xl:gap-12 2xl:grid-cols-[1.04fr_0.96fr] 2xl:gap-14"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div
                            className="relative z-10 min-w-0 space-y-8"
                            variants={itemVariants}
                        >
                            <div className="space-y-5">
                                <div className="inline-flex items-center gap-2 rounded-full border border-[#f3d6db] bg-white px-3 py-1.5 text-xs font-semibold text-[#b11226] shadow-[0_10px_24px_-18px_rgba(17,24,39,0.45)]">
                                    <ShieldCheck className="h-4 w-4" />
                                    <span>
                                        AI-powered platform for restaurants
                                        worldwide
                                    </span>
                                </div>
                                <h1 className="max-w-3xl font-[Plus_Jakarta_Sans] text-[2rem] leading-[1.08] font-extrabold tracking-tight text-[#111827] sm:text-5xl sm:leading-[1.02] lg:text-6xl">
                                    AI-Powered Restaurant POS, QR Menu,
                                    <span className="text-[#b11226]">
                                        {' '}
                                        and Cashier
                                    </span>
                                </h1>
                                <p className="max-w-2xl text-sm leading-relaxed text-[#4b5563] sm:text-lg">
                                    QRasa helps restaurants take orders, serve
                                    tables, manage payments, watch stock, and
                                    ask AI about sales, best sellers, busy
                                    hours, and restock decisions.
                                </p>
                            </div>

                            <motion.div
                                className="flex flex-col gap-3 sm:flex-row"
                                variants={itemVariants}
                            >
                                <motion.div
                                    whileHover={
                                        shouldReduceMotion
                                            ? undefined
                                            : { scale: 1.03, y: -1 }
                                    }
                                    whileTap={
                                        shouldReduceMotion
                                            ? undefined
                                            : { scale: 0.98 }
                                    }
                                >
                                    <SmartLink
                                        href={primaryHref}
                                        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#b11226] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_20px_45px_-20px_rgba(177,18,38,0.9)] transition hover:bg-[#920f1f] sm:w-auto"
                                    >
                                        <span>{primaryLabel}</span>
                                        <ArrowRight className="h-4 w-4" />
                                    </SmartLink>
                                </motion.div>
                                <motion.div
                                    whileHover={
                                        shouldReduceMotion
                                            ? undefined
                                            : { scale: 1.02, y: -1 }
                                    }
                                    whileTap={
                                        shouldReduceMotion
                                            ? undefined
                                            : { scale: 0.98 }
                                    }
                                >
                                    <a
                                        href="#ai-assistant"
                                        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#ead8dc] bg-white px-6 py-3.5 text-sm font-semibold text-[#111827] transition hover:border-[#b11226] hover:text-[#b11226] sm:w-auto"
                                    >
                                        <span>See QRasa AI</span>
                                        <Sparkles className="h-4 w-4" />
                                    </a>
                                </motion.div>
                            </motion.div>

                            <motion.div
                                className="flex flex-wrap gap-2.5"
                                variants={itemVariants}
                            >
                                {heroHighlights.map((item) => (
                                    <div
                                        key={item}
                                        className="inline-flex items-center gap-2 rounded-full border border-[#eceef1] bg-white px-3 py-2 text-sm text-[#4b5563] shadow-[0_10px_25px_-22px_rgba(17,24,39,0.45)]"
                                    >
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ecfdf3] text-[#16a34a]">
                                            <Check className="h-3.5 w-3.5" />
                                        </span>
                                        <span>{item}</span>
                                    </div>
                                ))}
                            </motion.div>

                            <motion.div
                                className="grid gap-3 sm:grid-cols-3"
                                variants={itemVariants}
                            >
                                {heroStats.map((stat) => (
                                    <div
                                        key={stat.label}
                                        className="rounded-2xl border border-white/70 bg-white/80 p-4 shadow-[0_20px_35px_-28px_rgba(17,24,39,0.45)] backdrop-blur"
                                    >
                                        <p className="font-[Plus_Jakarta_Sans] text-xl font-bold text-[#111827] sm:text-2xl">
                                            {stat.value}
                                        </p>
                                        <p className="mt-2 text-xs leading-relaxed text-[#6b7280] sm:text-sm">
                                            {stat.label}
                                        </p>
                                    </div>
                                ))}
                            </motion.div>
                        </motion.div>

                        <motion.div
                            className="relative flex w-full min-w-0 justify-self-center pt-4 sm:pt-6 lg:justify-self-end"
                            variants={itemVariants}
                        >
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                <div className="h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(177,18,38,0.12)_0%,_rgba(177,18,38,0)_70%)] blur-3xl" />
                            </div>

                            <div className="relative mx-auto w-full max-w-[24rem] xl:max-w-[26rem] 2xl:max-w-[35rem] 2xl:translate-x-8">
                                <div className="pointer-events-none absolute inset-0 z-20 hidden xl:block">
                                    {heroFloatingFeatures.map(
                                        (feature, index) => {
                                            const Icon = feature.icon;

                                            return (
                                                <motion.article
                                                    key={feature.title}
                                                    className={cx(
                                                        'absolute w-40 rounded-2xl border border-[#e8edf3] bg-white/95 p-3 shadow-[0_22px_44px_-30px_rgba(17,24,39,0.55)] backdrop-blur 2xl:w-48 2xl:p-3.5',
                                                        feature.placementClassName,
                                                    )}
                                                    animate={
                                                        shouldReduceMotion
                                                            ? undefined
                                                            : {
                                                                  y: [
                                                                      0,
                                                                      index ===
                                                                      0
                                                                          ? -6
                                                                          : 6,
                                                                      0,
                                                                  ],
                                                              }
                                                    }
                                                    transition={{
                                                        duration: 6.5 + index,
                                                        repeat: Infinity,
                                                        ease: 'easeInOut',
                                                    }}
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <span
                                                            className={cx(
                                                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl 2xl:h-10 2xl:w-10',
                                                                feature.iconClassName,
                                                            )}
                                                        >
                                                            <Icon className="h-4 w-4 2xl:h-5 2xl:w-5" />
                                                        </span>
                                                        <span className="rounded-full border border-[#eef2f7] bg-[#fbfdff] px-2 py-0.5 text-[10px] font-semibold text-[#4b5563]">
                                                            {feature.badge}
                                                        </span>
                                                    </div>
                                                    <h3 className="mt-3 font-[Plus_Jakarta_Sans] text-sm font-bold text-[#111827]">
                                                        {feature.title}
                                                    </h3>
                                                    <p className="mt-1.5 text-xs leading-relaxed text-[#6b7280]">
                                                        {feature.description}
                                                    </p>
                                                </motion.article>
                                            );
                                        },
                                    )}
                                </div>

                                <motion.div
                                    className="relative z-10 mx-auto w-full max-w-[20.5rem] shrink-0 sm:max-w-[22rem] xl:max-w-[23rem]"
                                    animate={
                                        shouldReduceMotion
                                            ? undefined
                                            : { y: [0, -8, 0] }
                                    }
                                    transition={{
                                        duration: 7,
                                        repeat: Infinity,
                                        ease: 'easeInOut',
                                    }}
                                >
                                    <div className="rounded-[2.5rem] bg-[#111827] p-3 shadow-[0_34px_80px_-42px_rgba(17,24,39,0.85)]">
                                        <div className="overflow-hidden rounded-[2rem] bg-[#fff9fa]">
                                            <div className="bg-[linear-gradient(140deg,#cf1b33_0%,#99152a_72%,#7f1223_100%)] p-4 text-white">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div>
                                                        <p className="text-[11px] font-semibold tracking-[0.18em] text-white/75 uppercase">
                                                            QR Ordering
                                                        </p>
                                                        <p className="mt-1.5 font-[Plus_Jakarta_Sans] text-lg font-bold sm:text-xl">
                                                            QRasa Bistro
                                                        </p>
                                                        <p className="mt-1 text-xs text-white/85">
                                                            Table 07 • Opens
                                                            directly from QR
                                                        </p>
                                                    </div>
                                                    <div className="rounded-2xl bg-white/12 p-2.5">
                                                        <ScanQrCode className="h-5 w-5" />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-3 p-3">
                                                <div className="rounded-2xl border border-[#efd3d8] bg-white px-3.5 py-2.5 text-sm text-[#9ca3af]">
                                                    Search menu, drinks, or
                                                    promos...
                                                </div>

                                                <div className="flex gap-2 overflow-x-auto pb-1">
                                                    {heroGuestPreviewCategories.map(
                                                        (category, index) => (
                                                            <span
                                                                key={category}
                                                                className={cx(
                                                                    'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                                                                    index === 0
                                                                        ? 'border-[#b11226] bg-[#b11226] text-white'
                                                                        : 'border-[#e7c3ca] bg-white text-[#8f1e31]',
                                                                )}
                                                            >
                                                                {category}
                                                            </span>
                                                        ),
                                                    )}
                                                </div>

                                                <div className="space-y-3">
                                                    {heroGuestPreviewItems.map(
                                                        (item) => (
                                                            <div
                                                                key={item.name}
                                                                className={cx(
                                                                    'rounded-2xl border p-3.5',
                                                                    item.accent,
                                                                )}
                                                            >
                                                                <div className="flex items-start gap-3">
                                                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#b11226] shadow-[inset_0_0_0_1px_rgba(239,213,218,0.9)]">
                                                                        <span className="font-[Plus_Jakarta_Sans] text-base font-bold">
                                                                            {item.name
                                                                                .split(
                                                                                    ' ',
                                                                                )
                                                                                .map(
                                                                                    (
                                                                                        part,
                                                                                    ) =>
                                                                                        part[0],
                                                                                )
                                                                                .join(
                                                                                    '',
                                                                                )
                                                                                .slice(
                                                                                    0,
                                                                                    2,
                                                                                )}
                                                                        </span>
                                                                    </div>
                                                                    <div className="min-w-0 flex-1">
                                                                        <div className="flex items-start justify-between gap-3">
                                                                            <div>
                                                                                <p className="text-sm font-semibold text-[#111827]">
                                                                                    {
                                                                                        item.name
                                                                                    }
                                                                                </p>
                                                                                <p className="mt-0.5 text-xs text-[#6b7280]">
                                                                                    {
                                                                                        item.description
                                                                                    }
                                                                                </p>
                                                                            </div>
                                                                            <span className="rounded-full bg-[#111827] px-2.5 py-1 text-[11px] font-semibold text-white">
                                                                                Choose
                                                                            </span>
                                                                        </div>
                                                                        <p className="mt-2 text-sm font-semibold text-[#b11226]">
                                                                            {
                                                                                item.price
                                                                            }
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>

                                                <div className="rounded-[1.6rem] border border-[#f0dde1] bg-white p-3 shadow-[0_18px_35px_-30px_rgba(17,24,39,0.35)]">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <p className="font-[Plus_Jakarta_Sans] text-sm font-bold text-[#111827] sm:text-base">
                                                            Your Order
                                                        </p>
                                                        <span className="rounded-full bg-[#fef2f3] px-2.5 py-1 text-[11px] font-semibold text-[#b11226]">
                                                            {
                                                                heroGuestOrderItems.length
                                                            }{' '}
                                                            item
                                                        </span>
                                                    </div>

                                                    <div className="mt-2.5 space-y-2">
                                                        {heroGuestOrderItems.map(
                                                            (item) => (
                                                                <div
                                                                    key={
                                                                        item.name
                                                                    }
                                                                    className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#f4f6f8] bg-[#fbfdff] px-2.5 py-2"
                                                                >
                                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-[10px] font-semibold text-white">
                                                                            {
                                                                                item.quantity
                                                                            }
                                                                            x
                                                                        </span>
                                                                        <span className="truncate text-[13px] font-medium text-[#111827]">
                                                                            {
                                                                                item.name
                                                                            }
                                                                        </span>
                                                                    </div>
                                                                    <span className="shrink-0 text-[13px] font-semibold text-[#111827]">
                                                                        {
                                                                            item.price
                                                                        }
                                                                    </span>
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>

                                                    <div className="mt-2.5 rounded-2xl bg-[#f8fafc] px-3 py-2.5">
                                                        <div className="flex items-end justify-between gap-3">
                                                            <div>
                                                                <p className="text-[11px] font-medium text-[#6b7280]">
                                                                    Payment
                                                                    total
                                                                </p>
                                                                <p className="mt-1 text-sm font-semibold text-[#111827]">
                                                                    Pay at
                                                                    cashier
                                                                </p>
                                                            </div>
                                                            <span className="font-[Plus_Jakarta_Sans] text-2xl leading-none font-bold text-[#111827] sm:text-[1.75rem]">
                                                                Rp 44.000
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="mt-2.5 flex items-center justify-between rounded-2xl bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white">
                                                        <span>Pay Order</span>
                                                        <ArrowRight className="h-4 w-4" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>

                                <div className="relative z-10 mt-5 grid gap-3 sm:grid-cols-2 xl:hidden">
                                    {heroFloatingFeatures.map(
                                        (feature, index) => {
                                            const Icon = feature.icon;

                                            return (
                                                <motion.article
                                                    key={feature.title}
                                                    className="rounded-2xl border border-[#e8edf3] bg-white/95 p-3.5 shadow-[0_18px_38px_-30px_rgba(17,24,39,0.48)] backdrop-blur 2xl:p-3"
                                                    animate={
                                                        shouldReduceMotion
                                                            ? undefined
                                                            : {
                                                                  y: [
                                                                      0,
                                                                      index %
                                                                          2 ===
                                                                      0
                                                                          ? -5
                                                                          : 5,
                                                                      0,
                                                                  ],
                                                              }
                                                    }
                                                    transition={{
                                                        duration: 6.5 + index,
                                                        repeat: Infinity,
                                                        ease: 'easeInOut',
                                                    }}
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <span
                                                            className={cx(
                                                                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                                                                feature.iconClassName,
                                                            )}
                                                        >
                                                            <Icon className="h-5 w-5" />
                                                        </span>
                                                        <span className="rounded-full border border-[#eef2f7] bg-[#fbfdff] px-2 py-0.5 text-[10px] font-semibold text-[#4b5563]">
                                                            {feature.badge}
                                                        </span>
                                                    </div>
                                                    <h3 className="mt-3 font-[Plus_Jakarta_Sans] text-sm font-bold text-[#111827]">
                                                        {feature.title}
                                                    </h3>
                                                    <p className="mt-1.5 text-xs leading-relaxed text-[#6b7280]">
                                                        {feature.description}
                                                    </p>
                                                </motion.article>
                                            );
                                        },
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </motion.section>

                    <motion.section
                        className="space-y-6 pb-20"
                        {...revealProps}
                        variants={itemVariants}
                    >
                        <div className="flex flex-col gap-3 text-center">
                            <p className="text-sm font-semibold tracking-[0.18em] text-[#6b7280] uppercase">
                                Trusted by 100+ restaurant teams worldwide
                            </p>
                            <p className="mx-auto max-w-2xl text-sm text-[#6b7280] sm:text-base">
                                Small brands and growing outlets use QRasa to
                                serve faster and keep transactions organized.
                            </p>
                        </div>

                        <div className="overflow-hidden rounded-3xl border border-[#e8edf3] bg-white/90 py-4 shadow-[0_20px_50px_-42px_rgba(17,24,39,0.5)] backdrop-blur">
                            <motion.div
                                className="flex w-max items-center gap-3"
                                animate={
                                    shouldReduceMotion
                                        ? undefined
                                        : { x: ['0%', '-50%'] }
                                }
                                transition={{
                                    duration: 24,
                                    repeat: Infinity,
                                    ease: 'linear',
                                }}
                            >
                                {[...brandLoop, ...brandLoop].map(
                                    (brand, index) => (
                                        <div
                                            key={`${brand}-${index}`}
                                            className="mx-1 inline-flex items-center gap-3 rounded-2xl border border-[#f1f5f9] bg-[#fbfdff] px-4 py-3 text-sm font-semibold text-[#4b5563]"
                                        >
                                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fef2f3] text-[#b11226]">
                                                <Store className="h-4 w-4" />
                                            </span>
                                            <span>{brand}</span>
                                        </div>
                                    ),
                                )}
                            </motion.div>
                        </div>
                    </motion.section>

                    <motion.section
                        id="how-it-works"
                        className="scroll-mt-28 space-y-10 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="How It Works"
                                title="Three simple steps to speed up operations"
                                description="From seated customers to completed payments, the flow stays short so your team can focus on service."
                            />
                        </motion.div>

                        <motion.div
                            className="grid gap-4 lg:grid-cols-3"
                            variants={staggerVariants}
                        >
                            {workflowSteps.map((step, index) => {
                                const Icon = step.icon;

                                return (
                                    <motion.article
                                        key={step.title}
                                        variants={itemVariants}
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { y: -6, scale: 1.01 }
                                        }
                                        className="group relative overflow-hidden rounded-3xl border border-[#e7ebf0] bg-white p-6 shadow-[0_22px_40px_-34px_rgba(17,24,39,0.45)]"
                                    >
                                        <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#b11226_0%,#ef4444_100%)] opacity-90" />
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fef2f3] text-[#b11226]">
                                                <Icon className="h-6 w-6" />
                                            </div>
                                            <div className="rounded-full bg-[#111827] px-3 py-1 text-xs font-semibold text-white">
                                                0{index + 1}
                                            </div>
                                        </div>
                                        <h3 className="mt-6 font-[Plus_Jakarta_Sans] text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
                                            {step.title}
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed text-[#6b7280] sm:text-base">
                                            {step.description}
                                        </p>
                                        <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#b11226]">
                                            <span>See the flow</span>
                                            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                                        </div>
                                    </motion.article>
                                );
                            })}
                        </motion.div>
                    </motion.section>

                    <motion.section
                        id="features"
                        className="scroll-mt-28 space-y-10 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Core Features"
                                title="Focused on benefits you feel in daily operations"
                                description="QRasa helps outlets serve faster, control tables more easily, and close each day more neatly."
                            />
                        </motion.div>

                        <motion.div
                            className="grid gap-4 lg:grid-cols-3"
                            variants={staggerVariants}
                        >
                            {coreFeatures.map((feature) => {
                                const Icon = feature.icon;

                                return (
                                    <motion.article
                                        key={feature.title}
                                        variants={itemVariants}
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { y: -6, scale: 1.01 }
                                        }
                                        className="rounded-3xl border border-[#e7ebf0] bg-white p-6 shadow-[0_24px_45px_-34px_rgba(17,24,39,0.4)]"
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fef2f3] text-[#b11226]">
                                                <Icon className="h-6 w-6" />
                                            </div>
                                            <span className="rounded-full border border-[#f3d6db] bg-[#fff6f7] px-3 py-1 text-xs font-semibold text-[#b11226]">
                                                {feature.badge}
                                            </span>
                                        </div>
                                        <h3 className="mt-6 font-[Plus_Jakarta_Sans] text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
                                            {feature.title}
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed text-[#6b7280] sm:text-base">
                                            {feature.description}
                                        </p>
                                        <div className="mt-6 space-y-3">
                                            {feature.bullets.map((bullet) => (
                                                <div
                                                    key={bullet}
                                                    className="flex items-center gap-3 text-sm text-[#4b5563]"
                                                >
                                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#ecfdf3] text-[#16a34a]">
                                                        <Check className="h-3.5 w-3.5" />
                                                    </span>
                                                    <span>{bullet}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </motion.article>
                                );
                            })}
                        </motion.div>
                    </motion.section>

                    <motion.section
                        id="branches-roles"
                        className="scroll-mt-28 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Branches & Roles"
                                title="Built for restaurant groups, not just one counter"
                                description="QRasa supports multiple branches under one owner account, with access that can change per outlet so each team sees the right tools."
                            />
                        </motion.div>

                        <motion.div
                            className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(24rem,1.1fr)]"
                            variants={staggerVariants}
                        >
                            <motion.div
                                className="grid gap-4"
                                variants={staggerVariants}
                            >
                                {branchRoleFeatures.map((feature) => {
                                    const Icon = feature.icon;

                                    return (
                                        <motion.article
                                            key={feature.title}
                                            variants={itemVariants}
                                            whileHover={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : { y: -4, scale: 1.005 }
                                            }
                                            className="rounded-3xl border border-[#e7ebf0] bg-white p-5 shadow-[0_22px_42px_-34px_rgba(17,24,39,0.42)] sm:p-6"
                                        >
                                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                                <div className="flex items-start gap-4">
                                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#fef2f3] text-[#b11226]">
                                                        <Icon className="h-5 w-5" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <h3 className="font-[Plus_Jakarta_Sans] text-lg font-bold tracking-tight text-[#111827] sm:text-xl">
                                                            {feature.title}
                                                        </h3>
                                                        <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                                                            {
                                                                feature.description
                                                            }
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className="w-fit shrink-0 rounded-full border border-[#f3d6db] bg-[#fff6f7] px-3 py-1 text-xs font-semibold text-[#b11226]">
                                                    {feature.badge}
                                                </span>
                                            </div>

                                            <div className="mt-5 flex flex-wrap gap-2">
                                                {feature.bullets.map(
                                                    (bullet) => (
                                                        <span
                                                            key={bullet}
                                                            className="inline-flex items-center gap-2 rounded-full border border-[#edf1f5] bg-[#fbfdff] px-3 py-1.5 text-xs font-semibold text-[#4b5563]"
                                                        >
                                                            <Check className="h-3.5 w-3.5 text-[#16a34a]" />
                                                            <span>
                                                                {bullet}
                                                            </span>
                                                        </span>
                                                    ),
                                                )}
                                            </div>
                                        </motion.article>
                                    );
                                })}
                            </motion.div>

                            <motion.div
                                variants={itemVariants}
                                className="h-full rounded-[2rem] border border-[#e7ebf0] bg-[linear-gradient(180deg,#ffffff_0%,#fbfdff_100%)] p-5 shadow-[0_28px_55px_-38px_rgba(17,24,39,0.45)] sm:p-6"
                            >
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="space-y-2">
                                        <div className="inline-flex items-center gap-2 rounded-full border border-[#edf1f5] bg-white px-3 py-1 text-xs font-semibold tracking-[0.16em] text-[#4b5563] uppercase">
                                            <Store className="h-3.5 w-3.5 text-[#b11226]" />
                                            <span>Access Model</span>
                                        </div>
                                        <h3 className="font-[Plus_Jakarta_Sans] text-2xl leading-tight font-bold tracking-tight text-[#111827] sm:text-[2rem]">
                                            One workspace, branch-specific
                                            permissions.
                                        </h3>
                                        <p className="max-w-2xl text-sm leading-relaxed text-[#6b7280] sm:text-base">
                                            Owners can supervise every branch,
                                            while managers, cashiers, kitchen
                                            teams, and supply staff can be
                                            limited to the branch where they
                                            work.
                                        </p>
                                    </div>
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#111827] text-white">
                                        <ShieldCheck className="h-6 w-6" />
                                    </div>
                                </div>

                                <div className="mt-6 overflow-hidden rounded-2xl border border-[#edf1f5] bg-white">
                                    <div className="grid gap-3 border-b border-[#edf1f5] bg-[#f8fafc] px-4 py-3 text-xs font-semibold tracking-[0.14em] text-[#6b7280] uppercase sm:grid-cols-[0.8fr_1.35fr_0.85fr]">
                                        <span>Branch</span>
                                        <span>Roles in that branch</span>
                                        <span>Scope</span>
                                    </div>
                                    <div className="divide-y divide-[#edf1f5]">
                                        {branchAccessRows.map((row) => (
                                            <div
                                                key={row.branch}
                                                className="grid gap-3 px-4 py-4 sm:grid-cols-[0.8fr_1.35fr_0.85fr] sm:items-center"
                                            >
                                                <div>
                                                    <p className="font-[Plus_Jakarta_Sans] text-base font-bold text-[#111827]">
                                                        {row.branch}
                                                    </p>
                                                    <p className="mt-1 text-xs font-medium text-[#6b7280]">
                                                        {row.focus}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    {row.roles.map((role) => (
                                                        <span
                                                            key={`${row.branch}-${role}`}
                                                            className="rounded-full border border-[#e7ebf0] bg-[#fbfdff] px-3 py-1 text-xs font-semibold text-[#374151]"
                                                        >
                                                            {role}
                                                        </span>
                                                    ))}
                                                </div>
                                                <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#ecfdf3] px-3 py-1.5 text-xs font-semibold text-[#15803d]">
                                                    <Check className="h-3.5 w-3.5" />
                                                    <span>{row.note}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                                    {[
                                        ['Owner', 'all branches'],
                                        ['Manager', 'assigned branch'],
                                        ['Staff', 'task-based tools'],
                                    ].map(([role, scope]) => (
                                        <div
                                            key={role}
                                            className="rounded-2xl border border-[#edf1f5] bg-white px-4 py-3"
                                        >
                                            <p className="text-xs font-semibold tracking-[0.16em] text-[#9ca3af] uppercase">
                                                {role}
                                            </p>
                                            <p className="mt-1 font-[Plus_Jakarta_Sans] text-sm font-bold text-[#111827]">
                                                {scope}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </motion.div>
                        </motion.div>
                    </motion.section>

                    <motion.section className="space-y-8 pb-16">
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Advanced Features"
                                title="AI-powered features that help outlets grow without operational complexity"
                                description="Promos, supply chain, owner reports, and the AI assistant connect so daily decisions happen faster."
                            />
                        </motion.div>

                        <motion.div
                            className="grid gap-4 lg:grid-cols-3"
                            variants={staggerVariants}
                        >
                            {advancedFeatures.map((feature) => {
                                const Icon = feature.icon;

                                return (
                                    <motion.article
                                        key={feature.title}
                                        variants={itemVariants}
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { y: -5, scale: 1.01 }
                                        }
                                        className="rounded-3xl border border-[#e7ebf0] bg-[linear-gradient(180deg,#ffffff_0%,#fbfdff_100%)] p-6 shadow-[0_24px_45px_-34px_rgba(17,24,39,0.4)]"
                                    >
                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-4">
                                                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111827] text-white">
                                                    <Icon className="h-6 w-6" />
                                                </div>
                                                <div>
                                                    <h3 className="font-[Plus_Jakarta_Sans] text-xl font-bold tracking-tight text-[#111827]">
                                                        {feature.title}
                                                    </h3>
                                                    <p className="mt-1 text-sm font-medium text-[#b11226]">
                                                        {feature.badge}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                        <p className="mt-5 text-sm leading-relaxed text-[#6b7280] sm:text-base">
                                            {feature.description}
                                        </p>
                                        <div className="mt-6 flex flex-wrap gap-2">
                                            {feature.bullets.map((bullet) => (
                                                <span
                                                    key={bullet}
                                                    className="rounded-full border border-[#edf1f5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4b5563]"
                                                >
                                                    {bullet}
                                                </span>
                                            ))}
                                        </div>
                                    </motion.article>
                                );
                            })}
                        </motion.div>

                        <motion.div
                            variants={itemVariants}
                            className="grid gap-5 lg:grid-cols-[1.08fr_0.92fr]"
                        >
                            <motion.article
                                whileHover={
                                    shouldReduceMotion
                                        ? undefined
                                        : { y: -6, scale: 1.005 }
                                }
                                className="flex h-full flex-col rounded-[2rem] border border-[#e7ebf0] bg-[linear-gradient(180deg,#ffffff_0%,#fff8f9_100%)] p-6 shadow-[0_28px_55px_-38px_rgba(17,24,39,0.42)] sm:p-7"
                            >
                                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="space-y-3">
                                        <div className="inline-flex items-center gap-2 rounded-full border border-[#f3d6db] bg-white px-3 py-1 text-xs font-semibold tracking-[0.16em] text-[#b11226] uppercase">
                                            <TicketPercent className="h-3.5 w-3.5" />
                                            <span>Preview Promo</span>
                                        </div>
                                        <div className="space-y-2">
                                            <h3 className="font-[Plus_Jakarta_Sans] text-xl font-bold tracking-tight text-[#111827] sm:text-[2rem]">
                                                Promos that are easy for
                                                cashiers, owners, and customers.
                                            </h3>
                                            <p className="max-w-xl text-sm leading-relaxed text-[#6b7280] sm:text-base">
                                                Manage bundles, bonus items,
                                                vouchers, and repeat-order
                                                promos from one place without
                                                manual calculations.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid shrink-0 grid-cols-3 gap-2 text-center sm:w-[15rem]">
                                        {[
                                            ['14x', 'used today'],
                                            ['3', 'active promos'],
                                            ['10%', 'repeat promo'],
                                        ].map(([value, label]) => (
                                            <div
                                                key={label}
                                                className="rounded-2xl border border-[#f2d4da] bg-white px-3 py-3 shadow-[0_14px_24px_-22px_rgba(17,24,39,0.4)]"
                                            >
                                                <p className="font-[Plus_Jakarta_Sans] text-lg font-bold text-[#111827]">
                                                    {value}
                                                </p>
                                                <p className="mt-1 text-[11px] leading-snug text-[#6b7280]">
                                                    {label}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="mt-6 space-y-3">
                                    {promoPreviewCampaigns.map((campaign) => (
                                        <div
                                            key={campaign.name}
                                            className="rounded-3xl border border-[#edd4d9] bg-white p-4 shadow-[0_16px_30px_-24px_rgba(17,24,39,0.35)]"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-[Plus_Jakarta_Sans] text-base font-bold text-[#111827]">
                                                            {campaign.name}
                                                        </p>
                                                        <span className="rounded-full bg-[#fef2f3] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[#b11226] uppercase">
                                                            {campaign.badge}
                                                        </span>
                                                    </div>
                                                    <p className="mt-2 text-sm font-medium text-[#374151]">
                                                        {campaign.detail}
                                                    </p>
                                                    <p className="mt-1.5 text-xs text-[#6b7280]">
                                                        {campaign.meta}
                                                    </p>
                                                </div>
                                                <span className="rounded-2xl border border-[#e7ebf0] bg-[#fbfdff] px-3 py-1.5 text-xs font-semibold text-[#4b5563]">
                                                    Active
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-6 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
                                    <div className="rounded-3xl border border-[#edd4d9] bg-white p-4 shadow-[0_16px_30px_-24px_rgba(17,24,39,0.35)]">
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="text-xs font-semibold tracking-[0.16em] text-[#b11226] uppercase">
                                                Rule Promo
                                            </p>
                                            <span className="rounded-full bg-[#fef2f3] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[#b11226] uppercase">
                                                Automatic
                                            </span>
                                        </div>

                                        <div className="mt-4 space-y-3">
                                            <div className="rounded-2xl border border-[#eef2f7] bg-[#fbfdff] px-3 py-3">
                                                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#6b7280] uppercase">
                                                    Trigger
                                                </p>
                                                <p className="mt-1.5 text-sm font-semibold text-[#111827]">
                                                    Buy 2 Lattes
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-[#eef2f7] bg-[#fbfdff] px-3 py-3">
                                                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#6b7280] uppercase">
                                                    Reward
                                                </p>
                                                <p className="mt-1.5 text-sm font-semibold text-[#111827]">
                                                    Bonus 1 Glazed Donut
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-4 flex flex-wrap gap-2">
                                            {[
                                                'QR Menu',
                                                'Cashier',
                                                'Takeaway',
                                            ].map((channel) => (
                                                <span
                                                    key={channel}
                                                    className="rounded-full border border-[#e7ebf0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4b5563]"
                                                >
                                                    {channel}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-3xl border border-[#edd4d9] bg-white p-4 shadow-[0_16px_30px_-24px_rgba(17,24,39,0.35)]">
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="text-xs font-semibold tracking-[0.16em] text-[#111827] uppercase">
                                                Today's Performance
                                            </p>
                                            <span className="text-xs font-medium text-[#6b7280]">
                                                14x used
                                            </span>
                                        </div>

                                        <div className="mt-4 space-y-3">
                                            {promoPreviewPerformance.map(
                                                (item) => (
                                                    <div
                                                        key={item.label}
                                                        className="space-y-2"
                                                    >
                                                        <div className="flex items-center justify-between gap-3 text-sm">
                                                            <span className="font-semibold text-[#111827]">
                                                                {item.label}
                                                            </span>
                                                            <span className="text-[#6b7280]">
                                                                {item.count}
                                                            </span>
                                                        </div>
                                                        <div className="h-2.5 rounded-full bg-[#edf1f5]">
                                                            <div
                                                                className={cx(
                                                                    'h-full rounded-full',
                                                                    item.tone,
                                                                )}
                                                                style={{
                                                                    width: `${item.progress}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </motion.article>

                            <div className="grid gap-5">
                                <motion.article
                                    whileHover={
                                        shouldReduceMotion
                                            ? undefined
                                            : { y: -5, scale: 1.005 }
                                    }
                                    className="rounded-[2rem] border border-[#e7ebf0] bg-white p-6 shadow-[0_28px_55px_-38px_rgba(17,24,39,0.42)]"
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <div className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-[#fbfdff] px-3 py-1 text-xs font-semibold tracking-[0.16em] text-[#111827] uppercase">
                                                <ReceiptText className="h-3.5 w-3.5" />
                                                <span>Preview Reports</span>
                                            </div>
                                            <h3 className="mt-3 font-[Plus_Jakarta_Sans] text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
                                                Reports that are easy to read.
                                            </h3>
                                            <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                                                Owners can see revenue, busy
                                                hours, and order sources without
                                                opening manual spreadsheets.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-6">
                                        <div className="flex h-36 items-end gap-2 rounded-[1.6rem] border border-[#eef2f7] bg-[#fbfdff] px-4 pt-5 pb-4">
                                            {ownerReportBars.map((bar) => (
                                                <div
                                                    key={bar.label}
                                                    className="flex flex-1 flex-col items-center gap-2"
                                                >
                                                    <div className="flex h-24 w-full items-end rounded-full bg-[#f2f4f7] p-1">
                                                        <div
                                                            className="w-full rounded-full bg-[linear-gradient(180deg,#ef4444_0%,#b11226_100%)]"
                                                            style={{
                                                                height: `${bar.value}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <span className="text-[11px] font-semibold text-[#6b7280]">
                                                        {bar.label}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="mt-5 grid gap-2 sm:grid-cols-2">
                                        {ownerReportSources.map((source) => (
                                            <div
                                                key={source.label}
                                                className={cx(
                                                    'flex items-center justify-between rounded-2xl px-3 py-2 text-sm font-semibold',
                                                    source.tone,
                                                )}
                                            >
                                                <span>{source.label}</span>
                                                <span>{source.value}</span>
                                            </div>
                                        ))}
                                    </div>
                                </motion.article>

                                <motion.article
                                    whileHover={
                                        shouldReduceMotion
                                            ? undefined
                                            : { y: -5, scale: 1.005 }
                                    }
                                    className="rounded-[2rem] border border-[#e7ebf0] bg-[linear-gradient(180deg,#ffffff_0%,#fbfdff_100%)] p-6 shadow-[0_28px_55px_-38px_rgba(17,24,39,0.42)]"
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <div className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-xs font-semibold tracking-[0.16em] text-[#111827] uppercase">
                                                <PackageCheck className="h-3.5 w-3.5" />
                                                <span>
                                                    Preview Supply Chain
                                                </span>
                                            </div>
                                            <h3 className="mt-3 font-[Plus_Jakarta_Sans] text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
                                                Ingredient stock is clearer.
                                            </h3>
                                            <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                                                Incoming orders, recipe usage,
                                                and critical stock are visible
                                                without checking everything
                                                manually.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-5 space-y-4">
                                        {supplyChainAlerts.map((item) => (
                                            <div
                                                key={item.name}
                                                className="space-y-2"
                                            >
                                                <div className="flex items-center justify-between gap-3 text-sm">
                                                    <span className="font-semibold text-[#111827]">
                                                        {item.name}
                                                    </span>
                                                    <span className="text-[#6b7280]">
                                                        {item.stock}
                                                    </span>
                                                </div>
                                                <div className="h-2.5 rounded-full bg-[#edf1f5]">
                                                    <div
                                                        className={cx(
                                                            'h-full rounded-full',
                                                            item.tone,
                                                        )}
                                                        style={{
                                                            width: `${item.progress}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                                        <div className="rounded-2xl border border-[#edf1f5] bg-white p-4">
                                            <p className="text-xs font-semibold tracking-[0.12em] text-[#6b7280] uppercase">
                                                Recipes active
                                            </p>
                                            <p className="mt-2 font-[Plus_Jakarta_Sans] text-lg font-bold text-[#111827]">
                                                1 kg chicken = 20 servings
                                            </p>
                                            <p className="mt-2 text-sm text-[#6b7280]">
                                                Ingredient usage is easier for
                                                non-technical teams to
                                                understand.
                                            </p>
                                        </div>
                                        <div className="rounded-2xl border border-[#edf1f5] bg-white p-4">
                                            <p className="text-xs font-semibold tracking-[0.12em] text-[#6b7280] uppercase">
                                                Next supplier
                                            </p>
                                            <p className="mt-2 font-[Plus_Jakarta_Sans] text-lg font-bold text-[#111827]">
                                                Freshline Supply Co.
                                            </p>
                                            <p className="mt-2 text-sm text-[#6b7280]">
                                                Chicken and chili restock is
                                                scheduled tomorrow at 08:00.
                                            </p>
                                        </div>
                                    </div>
                                </motion.article>
                            </div>
                        </motion.div>

                        <motion.div
                            id="ai-assistant"
                            variants={itemVariants}
                            className="overflow-hidden rounded-[2rem] border border-[#16233a] bg-[linear-gradient(135deg,#0b1020_0%,#0f172a_56%,#2a1018_100%)] p-4 text-white shadow-[0_36px_80px_-46px_rgba(15,23,42,0.85)] sm:p-8"
                        >
                            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12">
                                <div className="space-y-7">
                                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-[0.18em] text-[#f7c8cf] uppercase">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        <span>QRasa AI</span>
                                    </div>
                                    <div className="space-y-4">
                                        <h3 className="max-w-xl font-[Plus_Jakarta_Sans] text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                                            Restaurant operations, now
                                            <span className="block text-[#d5d9e6]">
                                                easier to ask with AI.
                                            </span>
                                        </h3>
                                        <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-lg">
                                            Chat with the QRasa AI assistant to
                                            ask about sales, best-selling menus,
                                            busy hours, promo performance,
                                            branch reports, and stock
                                            recommendations without opening
                                            multiple reports.
                                        </p>
                                    </div>

                                    <div className="space-y-4">
                                        {aiAssistantHighlights.map((item) => (
                                            <div
                                                key={item}
                                                className="flex items-center gap-3 text-sm text-slate-200 sm:text-base"
                                            >
                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#111827]">
                                                    <Check className="h-4 w-4" />
                                                </span>
                                                <span>{item}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <motion.div
                                    className="rounded-[2rem] border border-[#22304b] bg-black/[0.35] p-4 shadow-[0_30px_60px_-36px_rgba(0,0,0,0.8)] backdrop-blur sm:p-6"
                                    animate={
                                        shouldReduceMotion
                                            ? undefined
                                            : { y: [0, -8, 0] }
                                    }
                                    transition={{
                                        duration: 7.5,
                                        repeat: Infinity,
                                        ease: 'easeInOut',
                                    }}
                                >
                                    <div className="flex items-center gap-3 border-b border-white/10 pb-4 sm:gap-4 sm:pb-5">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white font-[Plus_Jakarta_Sans] text-base font-bold text-[#111827] sm:h-12 sm:w-12 sm:text-lg">
                                            AI
                                        </div>
                                        <div>
                                            <p className="font-[Plus_Jakarta_Sans] text-lg font-bold text-white sm:text-xl">
                                                QRasa Assistant
                                            </p>
                                            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 sm:text-sm">
                                                <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />
                                                <span>Online</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-4 pt-4 sm:space-y-5 sm:pt-5">
                                        <motion.div
                                            className="ml-auto max-w-[84%] rounded-[1.4rem] bg-white px-4 py-3 text-[13px] leading-relaxed font-medium text-[#111827] sm:px-5 sm:py-4 sm:text-base"
                                            animate={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : {
                                                          opacity: [
                                                              0.92, 1, 0.92,
                                                          ],
                                                      }
                                            }
                                            transition={{
                                                duration: 4,
                                                repeat: Infinity,
                                                ease: 'easeInOut',
                                            }}
                                        >
                                            Which menu item sold best this week?
                                        </motion.div>

                                        <motion.div
                                            className="max-w-[88%] rounded-[1.6rem] border border-white/10 bg-white/[0.08] p-4 text-slate-200 sm:p-5"
                                            animate={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : {
                                                          opacity: [
                                                              0.95, 1, 0.95,
                                                          ],
                                                      }
                                            }
                                            transition={{
                                                duration: 4.5,
                                                repeat: Infinity,
                                                ease: 'easeInOut',
                                            }}
                                        >
                                            <p className="text-sm leading-relaxed font-medium text-white sm:text-base">
                                                In the last 7 days, your outlet
                                                performed best on:
                                            </p>
                                            <div className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
                                                {aiAssistantPreview.map(
                                                    (item) => (
                                                        <div
                                                            key={item}
                                                            className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-300 sm:gap-3 sm:text-base"
                                                        >
                                                            <span className="mt-2 h-2 w-2 rounded-full bg-[#64748b] sm:h-2.5 sm:w-2.5" />
                                                            <span>{item}</span>
                                                        </div>
                                                    ),
                                                )}
                                            </div>
                                            <div className="mt-4 border-t border-white/10 pt-3 text-[13px] leading-relaxed text-slate-400 sm:mt-5 sm:pt-4 sm:text-base">
                                                Want help creating stock
                                                recommendations for tonight's
                                                rush hour?
                                            </div>
                                        </motion.div>

                                        <div className="rounded-[1.6rem] border border-white/10 bg-white/[0.06] px-4 py-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[13px] text-slate-500 sm:text-base">
                                                    Ask about sales, stock, or
                                                    busy hours...
                                                </span>
                                                <motion.div
                                                    whileHover={
                                                        shouldReduceMotion
                                                            ? undefined
                                                            : { scale: 1.04 }
                                                    }
                                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] sm:h-12 sm:w-12"
                                                >
                                                    <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
                                                </motion.div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            </div>
                        </motion.div>
                    </motion.section>

                    <motion.section
                        className="space-y-8 pb-20"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Testimonials"
                                title="Outlet owners like it because the impact is immediate"
                                description="What they mention most: cleaner orders, lighter staff workload, and much easier daily closing."
                            />
                        </motion.div>

                        <motion.div
                            className="grid gap-4 lg:grid-cols-3"
                            variants={staggerVariants}
                        >
                            {testimonials.map((testimonial) => (
                                <motion.article
                                    key={testimonial.author}
                                    variants={itemVariants}
                                    whileHover={
                                        shouldReduceMotion
                                            ? undefined
                                            : { y: -6, scale: 1.01 }
                                    }
                                    className="rounded-3xl border border-[#e7ebf0] bg-white p-6 shadow-[0_24px_45px_-34px_rgba(17,24,39,0.42)]"
                                >
                                    <TestimonialStars />
                                    <blockquote className="mt-5 text-base leading-relaxed text-[#374151]">
                                        "{testimonial.quote}"
                                    </blockquote>
                                    <div className="mt-6 flex items-center gap-4">
                                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#b11226_0%,#e11d48_100%)] font-[Plus_Jakarta_Sans] text-sm font-bold text-white">
                                            {testimonial.initials}
                                        </div>
                                        <div>
                                            <p className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                                {testimonial.author}
                                            </p>
                                            <p className="text-sm text-[#6b7280]">
                                                {testimonial.role}
                                            </p>
                                        </div>
                                    </div>
                                </motion.article>
                            ))}
                        </motion.div>
                    </motion.section>

                    <motion.section
                        id="faq"
                        className="scroll-mt-28 space-y-10 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="FAQ"
                                title="Common questions before getting started"
                                description="We focus on reducing the biggest barriers: fear of complexity, cost, and staff adoption."
                            />
                        </motion.div>

                        <motion.div
                            className="mx-auto max-w-4xl space-y-3"
                            variants={staggerVariants}
                        >
                            {faqs.map((faq, index) => {
                                const isOpen = openFaq === index;

                                return (
                                    <motion.div
                                        key={faq.question}
                                        variants={itemVariants}
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { y: -2 }
                                        }
                                        className="overflow-hidden rounded-3xl border border-[#e7ebf0] bg-white shadow-[0_20px_45px_-36px_rgba(17,24,39,0.45)]"
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpenFaq((current) =>
                                                    current === index
                                                        ? -1
                                                        : index,
                                                )
                                            }
                                            className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6"
                                        >
                                            <span className="font-[Plus_Jakarta_Sans] text-base font-semibold text-[#111827] sm:text-lg">
                                                {faq.question}
                                            </span>
                                            <motion.span
                                                animate={{
                                                    rotate: isOpen ? 180 : 0,
                                                }}
                                                transition={{ duration: 0.25 }}
                                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f8fafc] text-[#6b7280]"
                                            >
                                                <ChevronDown className="h-5 w-5" />
                                            </motion.span>
                                        </button>

                                        <AnimatePresence initial={false}>
                                            {isOpen && (
                                                <motion.div
                                                    initial={
                                                        shouldReduceMotion
                                                            ? false
                                                            : {
                                                                  height: 0,
                                                                  opacity: 0,
                                                              }
                                                    }
                                                    animate={
                                                        shouldReduceMotion
                                                            ? {
                                                                  height: 'auto',
                                                                  opacity: 1,
                                                              }
                                                            : {
                                                                  height: 'auto',
                                                                  opacity: 1,
                                                              }
                                                    }
                                                    exit={
                                                        shouldReduceMotion
                                                            ? {
                                                                  height: 0,
                                                                  opacity: 0,
                                                              }
                                                            : {
                                                                  height: 0,
                                                                  opacity: 0,
                                                              }
                                                    }
                                                    transition={{
                                                        duration: 0.3,
                                                        ease: EASE,
                                                    }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className="border-t border-[#eef2f7] px-5 py-5 text-sm leading-relaxed text-[#6b7280] sm:px-6 sm:text-base">
                                                        {faq.answer}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>
                                );
                            })}
                        </motion.div>
                    </motion.section>

                    <motion.section
                        className="pb-8"
                        {...revealProps}
                        variants={itemVariants}
                    >
                        <div className="overflow-hidden rounded-[2rem] border border-[#1f2937] bg-[linear-gradient(135deg,#111827_0%,#1f2937_54%,#3f1118_100%)] p-6 text-white shadow-[0_36px_80px_-42px_rgba(17,24,39,0.75)] sm:p-8 lg:p-10">
                            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
                                <div className="max-w-3xl">
                                    <p className="text-sm font-semibold tracking-[0.18em] text-[#f6b2bc] uppercase">
                                        Ready for an AI-powered restaurant?
                                    </p>
                                    <h2 className="mt-3 font-[Plus_Jakarta_Sans] text-2xl font-bold tracking-tight text-white sm:text-4xl">
                                        Start with QR menu, then grow into
                                        AI-assisted operations
                                    </h2>
                                    <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-lg">
                                        Start now while operations can still be
                                        simplified. QRasa brings cashier,
                                        kitchen, payments, stock, reports, and
                                        owner AI insights into one restaurant
                                        platform.
                                    </p>
                                    <div className="mt-5 flex flex-wrap gap-3 text-sm text-slate-300">
                                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
                                            <Users className="h-4 w-4 text-[#f6b2bc]" />
                                            Suitable for small teams and busy
                                            outlets
                                        </span>
                                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
                                            <ShieldCheck className="h-4 w-4 text-[#86efac]" />
                                            No upfront setup fee
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                                    <motion.div
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 1.03, y: -1 }
                                        }
                                        whileTap={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 0.98 }
                                        }
                                    >
                                        <SmartLink
                                            href={primaryHref}
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#b11226] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_18px_40px_-24px_rgba(177,18,38,0.9)] transition hover:bg-[#920f1f] lg:min-w-[220px]"
                                        >
                                            <span>{finalPrimaryLabel}</span>
                                            <ArrowRight className="h-4 w-4" />
                                        </SmartLink>
                                    </motion.div>

                                    <motion.div
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 1.02, y: -1 }
                                        }
                                        whileTap={
                                            shouldReduceMotion
                                                ? undefined
                                                : { scale: 0.98 }
                                        }
                                    >
                                        <SmartLink
                                            href="mailto:sales@qrasa.app?subject=Schedule%20QRasa%20AI%20Demo"
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-[#f6b2bc] hover:text-[#f8d0d7] lg:min-w-[220px]"
                                        >
                                            <span>Schedule AI Demo</span>
                                            <ArrowRight className="h-4 w-4" />
                                        </SmartLink>
                                    </motion.div>
                                </div>
                            </div>
                        </div>
                    </motion.section>
                </main>

                <footer className="border-t border-[#ebeef3] bg-white">
                    <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.2fr_0.8fr_0.8fr] lg:px-10">
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#fef2f3] ring-1 ring-[#f4d5da]">
                                    <AppLogoIcon className="h-7 w-7 object-contain" />
                                </div>
                                <div>
                                    <p className="font-[Plus_Jakarta_Sans] text-sm font-bold tracking-tight text-[#111827]">
                                        QRasa
                                    </p>
                                    <p className="text-xs text-[#6b7280]">
                                        AI-powered restaurant platform
                                    </p>
                                </div>
                            </div>
                            <p className="max-w-md text-sm leading-relaxed text-[#6b7280]">
                                AI-powered POS and QR menu ordering for
                                restaurants, cafes, and hospitality teams
                                worldwide that want faster service and clearer
                                owner decisions.
                            </p>
                        </div>

                        <div className="space-y-4">
                            <h3 className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                Navigation
                            </h3>
                            <div className="space-y-2 text-sm">
                                {navLinks.map((item) => (
                                    <a
                                        key={item.label}
                                        href={item.href}
                                        className="block text-[#6b7280] transition hover:text-[#b11226]"
                                    >
                                        {item.label}
                                    </a>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-4">
                            <h3 className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                Contact Us
                            </h3>
                            <div className="space-y-2 text-sm text-[#6b7280]">
                                <a
                                    href="mailto:info@qrasa.app"
                                    className="block transition hover:text-[#b11226]"
                                >
                                    info@qrasa.app
                                </a>
                                <a
                                    href="mailto:sales@qrasa.app?subject=Schedule%20QRasa%20AI%20Demo"
                                    className="block transition hover:text-[#b11226]"
                                >
                                    sales@qrasa.app
                                </a>
                                <p>
                                    Ready to help with onboarding and product
                                    demos.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="border-t border-[#ebeef3] px-4 py-5 text-center text-sm text-[#6b7280] sm:px-6 lg:px-10">
                        © 2026 QRasa. Created for restaurants, cafes, and
                        hospitality teams worldwide.
                    </div>
                </footer>
            </div>
        </>
    );
}
