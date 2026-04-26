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
    PlayCircle,
    ReceiptText,
    ScanQrCode,
    ShieldCheck,
    Sparkles,
    Star,
    Store,
    TabletSmartphone,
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

type PricingTier = {
    name: string;
    price: string;
    period: string;
    description: string;
    highlighted: boolean;
    badge?: string;
    ctaLabel: string;
    demoOnly?: boolean;
    features: string[];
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
    { label: 'Cara Kerja', href: '#cara-kerja' },
    { label: 'Fitur', href: '#fitur' },
    { label: 'Harga', href: '#harga' },
    { label: 'FAQ', href: '#faq' },
];

const heroHighlights = [
    'Tanpa aplikasi untuk pelanggan',
    'Order masuk realtime ke kasir',
    'Setup cepat untuk operasional harian',
];

const heroStats: HighlightStat[] = [
    {
        value: '100+',
        label: 'warung, kafe, dan restoran mulai digital bareng QRasa',
    },
    {
        value: '< 1 jam',
        label: 'estimasi onboarding untuk outlet yang sudah siap perangkat',
    },
    {
        value: '3 langkah',
        label: 'scan QR, pilih menu, pesanan langsung masuk',
    },
];

const heroGuestPreviewCategories = ['Semua', 'Makanan', 'Minuman'];

const heroGuestPreviewItems = [
    {
        name: 'Nasi Goreng Special',
        description: 'Paling laris hari ini',
        price: 'Rp 32.000',
        accent: 'border-[#f2d4da] bg-[#fff8f9]',
    },
    {
        name: 'Es Teh Jumbo',
        description: 'Favorit untuk sharing',
        price: 'Rp 12.000',
        accent: 'border-[#edf1f5] bg-[#fbfdff]',
    },
];

const heroGuestOrderItems = [
    {
        name: 'Nasi Goreng Special',
        quantity: 1,
        price: 'Rp 32.000',
    },
    {
        name: 'Es Teh Jumbo',
        quantity: 1,
        price: 'Rp 12.000',
    },
];

const brandLoop = [
    'Warung Nusantara',
    'Ayam Makmur',
    'Kopi Sudut',
    'Rasa Pesisir',
    'Dapur Saji',
    'Kedai Rempah',
    'Bakmi 27',
    'Sate Ruang Tengah',
];

const workflowSteps: WorkflowStep[] = [
    {
        title: 'Scan & Pesan',
        description:
            'Pelanggan tinggal scan QR di meja, lihat menu, lalu kirim pesanan langsung dari HP.',
        icon: ScanQrCode,
    },
    {
        title: 'Sistem Otomatis',
        description:
            'Order langsung masuk ke kasir dan tim dapur tanpa catat ulang atau salah dengar.',
        icon: TabletSmartphone,
    },
    {
        title: 'Manajemen Mudah',
        description:
            'Owner bisa pantau meja, transaksi, stok, dan performa harian dari satu tempat.',
        icon: LayoutDashboard,
    },
];

const coreFeatures: FeatureCard[] = [
    {
        title: 'Menu Digital',
        description:
            'Update menu, harga, foto, dan status stok dalam hitungan detik tanpa cetak ulang.',
        icon: Store,
        badge: 'Cepat diupdate',
        bullets: [
            'Menu selalu akurat',
            'Promo mudah ditampilkan',
            'Lebih rapi untuk pelanggan',
        ],
    },
    {
        title: 'Manajemen Meja',
        description:
            'Lihat meja kosong, aktif, menunggu order, sampai siap bayar secara realtime.',
        icon: BadgeCheck,
        badge: 'Realtime status',
        bullets: [
            'Kurangi miskom antar staff',
            'Bantu saat jam sibuk',
            'Monitoring outlet lebih rapi',
        ],
    },
    {
        title: 'Pembayaran Terpusat',
        description:
            'Cash, transfer, QRIS, atau kartu bisa diproses dari dashboard kasir yang sama.',
        icon: WalletCards,
        badge: 'Satu dashboard',
        bullets: [
            'Kasir lebih cepat',
            'Riwayat transaksi jelas',
            'Closing harian lebih gampang',
        ],
    },
];

const advancedFeatures: FeatureCard[] = [
    {
        title: 'Laporan & Analitik',
        description:
            'Pantau penjualan, menu terlaris, jam ramai, dan performa outlet tanpa hitung manual.',
        icon: ReceiptText,
        badge: 'Siap ambil keputusan',
        bullets: ['Laporan harian', 'Insight menu laris', 'Omzet lebih mudah dipantau'],
    },
    {
        title: 'Manajemen Stok',
        description:
            'Bahan baku ikut terpotong otomatis saat order masuk, jadi stok lebih terkontrol.',
        icon: PackageCheck,
        badge: 'Kurangi kehabisan bahan',
        bullets: ['Pantau stok kritis', 'Kurangi waste', 'Restock lebih terencana'],
    },
    {
        title: 'Multi-device',
        description:
            'Pakai tablet, laptop, atau HP yang sudah ada. Cocok untuk setup UMKM sampai outlet ramai.',
        icon: TabletSmartphone,
        badge: 'Fleksibel dipakai',
        bullets: ['Tidak wajib alat mahal', 'Mudah pindah device', 'Cocok untuk tim kecil'],
    },
];

const aiAssistantHighlights = [
    'Cek penjualan, menu terlaris, dan jam ramai secara realtime',
    'Dapat saran operasional dan stok yang lebih relevan',
    'Jawaban cepat dalam bahasa yang gampang dipahami owner',
];

const aiAssistantPreview = [
    'Nasi Goreng Special masih jadi menu terlaris minggu ini',
    'Puncak order paling ramai ada di jam 19.00 - 21.00',
    'Stok ayam dan sambal sebaiknya ditambah sebelum jam sibuk',
];

const pricingTiers: PricingTier[] = [
    {
        name: 'Starter',
        price: 'Gratis',
        period: '/ selamanya',
        description: 'Untuk warung atau outlet baru yang ingin mulai digital tanpa ribet.',
        highlighted: false,
        ctaLabel: 'Coba Gratis',
        features: [
            '1 akun kasir',
            'Menu digital sampai 50 item',
            'QR menu dasar',
            'Laporan harian',
            'Tanpa biaya setup',
        ],
    },
    {
        name: 'Pro',
        price: 'Rp 149.000',
        period: '/ bulan',
        description:
            'Pilihan terbaik untuk restoran dan kafe yang ingin operasional lebih cepat dan rapi.',
        highlighted: true,
        badge: 'Paling Laris',
        ctaLabel: 'Coba Gratis Sekarang',
        features: [
            'Kasir & device tak terbatas',
            'QR menu meja tak terbatas',
            'Manajemen stok',
            'Laporan bulanan lengkap',
            'Support onboarding prioritas',
        ],
    },
    {
        name: 'Enterprise',
        price: 'Custom',
        period: '/ sesuai kebutuhan',
        description:
            'Untuk grup multi-cabang yang butuh setup khusus, training, dan alur operasional custom.',
        highlighted: false,
        badge: 'Best Value untuk multi-outlet',
        ctaLabel: 'Jadwalkan Demo',
        demoOnly: true,
        features: [
            'Setup multi-cabang',
            'Integrasi & API custom',
            'Training staff',
            'Support dedicated',
            'Pendampingan implementasi',
        ],
    },
];

const testimonials: Testimonial[] = [
    {
        quote:
            'Weekend sekarang jauh lebih tenang. Pelanggan scan QR sendiri, kasir tinggal fokus closing dan dapur jadi lebih rapi.',
        author: 'Budi',
        role: 'Owner Ayam Makmur',
        initials: 'BM',
    },
    {
        quote:
            'Sebelumnya sering ada order nyasar saat ramai. Setelah pakai QRasa, alur order lebih jelas dan staff tidak kewalahan.',
        author: 'Siti',
        role: 'Owner Kopi Sudut',
        initials: 'SS',
    },
    {
        quote:
            'Saya suka karena laporan harian langsung siap. Tidak perlu rekap manual lagi sebelum tutup toko.',
        author: 'Rendra',
        role: 'Owner Dapur Saji',
        initials: 'RD',
    },
];

const faqs: FaqItem[] = [
    {
        question: 'Perlu install aplikasi untuk pelanggan?',
        answer:
            'Tidak perlu. Pelanggan cukup scan QR dari kamera HP, lalu menu langsung terbuka di browser.',
    },
    {
        question: 'Butuh alat mahal untuk mulai pakai QRasa?',
        answer:
            'Tidak. Anda bisa mulai dari tablet, laptop, atau HP yang sudah ada selama punya browser dan koneksi internet.',
    },
    {
        question: 'Setup awalnya susah atau butuh teknisi?',
        answer:
            'Setup dibuat sesederhana mungkin. Tim QRasa bisa bantu onboarding, isi menu awal, dan penyesuaian operasional dasar.',
    },
    {
        question: 'Apakah cocok untuk warung kecil juga?',
        answer:
            'Cocok. Paket Starter dibuat agar warung, kafe kecil, dan UMKM kuliner bisa mulai digital tanpa biaya awal yang berat.',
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
                    'inline-flex items-center gap-2 rounded-full border border-[#f3d6db] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#b11226]',
                    centered && 'mx-auto',
                )}
            >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{eyebrow}</span>
            </div>
            <div className="space-y-3">
                <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl">
                    {title}
                </h2>
                <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#6b7280] sm:text-lg">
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
        ? 'Buka Dashboard'
        : canRegister
          ? 'Coba Gratis Sekarang'
          : 'Masuk untuk Mulai';
    const finalPrimaryLabel = auth.user
        ? 'Buka Dashboard'
        : canRegister
          ? 'Daftar Sekarang'
          : 'Masuk Sekarang';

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
        let lenis: { destroy: () => void; raf: (time: number) => void } | null =
            null;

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

            const raf = (time: number) => {
                lenis?.raf(time);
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
            <Head title="QRasa | Sistem Kasir Restoran + QR Menu Ordering">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=plus-jakarta-sans:500,600,700,800|inter:400,500,600,700"
                    rel="stylesheet"
                />
            </Head>

            <div className="relative min-h-screen overflow-x-clip bg-[#fcfbfc] text-[#111827]">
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
                        <nav className="rounded-[1.75rem] border border-white/80 bg-white/88 px-3 py-3 shadow-[0_24px_55px_-38px_rgba(17,24,39,0.45)] backdrop-blur-xl sm:px-4 lg:px-5">
                            <div className="flex items-center justify-between gap-3">
                                <a
                                    href="#hero"
                                    className="flex min-w-0 items-center gap-3"
                                >
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#fef2f3] ring-1 ring-[#f4d5da] sm:h-11 sm:w-11">
                                        <AppLogoIcon className="h-6 w-6 object-contain sm:h-7 sm:w-7" />
                                    </div>
                                    <div className="min-w-0 leading-tight">
                                        <p className="truncate font-[Plus_Jakarta_Sans] text-sm font-bold tracking-tight text-[#111827] sm:text-[15px]">
                                            QRasa
                                        </p>
                                        <p className="hidden truncate text-xs text-[#6b7280] sm:block">
                                            QR menu ordering + sistem kasir restoran
                                        </p>
                                    </div>
                                </a>

                                <div className="hidden items-center rounded-full border border-[#edf1f5] bg-[#fbfdff] p-1 lg:flex">
                                    {navLinks.map((item) => (
                                        <a
                                            key={item.label}
                                            href={item.href}
                                            className="rounded-full px-4 py-2 text-sm font-medium text-[#4b5563] transition hover:bg-white hover:text-[#b11226]"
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
                                            Masuk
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
                                            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#b11226] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_18px_40px_-20px_rgba(177,18,38,0.95)] transition hover:bg-[#920f1f]"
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
                                            {auth.user ? 'Dashboard' : 'Coba Gratis'}
                                        </SmartLink>
                                    </motion.div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setMobileNavOpen((current) => !current)
                                        }
                                        aria-label={
                                            mobileNavOpen
                                                ? 'Tutup navigasi'
                                                : 'Buka navigasi'
                                        }
                                        aria-expanded={mobileNavOpen}
                                        aria-controls="mobile-nav"
                                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#e7ebf0] bg-[#fbfdff] text-[#111827] transition hover:border-[#f0d4d9] hover:text-[#b11226] lg:hidden"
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
                                        <div className="mt-3 border-t border-[#edf1f5] pt-3">
                                            <div className="grid gap-2">
                                                {navLinks.map((item) => (
                                                    <a
                                                        key={item.label}
                                                        href={item.href}
                                                        onClick={() =>
                                                            setMobileNavOpen(false)
                                                        }
                                                        className="flex items-center justify-between rounded-2xl border border-[#edf1f5] bg-[#fbfdff] px-4 py-3 text-sm font-medium text-[#374151] transition hover:border-[#f0d4d9] hover:text-[#b11226]"
                                                    >
                                                        <span>{item.label}</span>
                                                        <ArrowRight className="h-4 w-4 text-[#9ca3af]" />
                                                    </a>
                                                ))}
                                            </div>

                                            {!auth.user && (
                                                <div className="mt-3 grid gap-2 md:hidden">
                                                    <Link
                                                        href={login()}
                                                        className="inline-flex items-center justify-center rounded-2xl border border-[#e7ebf0] bg-white px-4 py-3 text-sm font-semibold text-[#111827] transition hover:border-[#f0d4d9] hover:text-[#b11226]"
                                                    >
                                                        Masuk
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

                <main className="relative mx-auto w-full max-w-7xl px-4 pb-8 pt-3 sm:px-6 sm:pb-12 sm:pt-5 lg:px-10 lg:pb-16 lg:pt-6">
                    <motion.section
                        id="hero"
                        className="scroll-mt-28 grid items-center gap-10 pb-20 pt-0 sm:scroll-mt-32 lg:grid-cols-[1.04fr_0.96fr] lg:gap-14 lg:pb-24"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div className="space-y-8" variants={itemVariants}>
                            <div className="space-y-5">
                                <div className="inline-flex items-center gap-2 rounded-full border border-[#f3d6db] bg-white px-3 py-1.5 text-xs font-semibold text-[#b11226] shadow-[0_10px_24px_-18px_rgba(17,24,39,0.45)]">
                                    <ShieldCheck className="h-4 w-4" />
                                    <span>Dipercaya 100+ warung & restoran</span>
                                </div>
                                <h1 className="max-w-3xl font-[Plus_Jakarta_Sans] text-4xl leading-[1.02] font-extrabold tracking-tight text-[#111827] sm:text-5xl lg:text-6xl">
                                    Kelola Pesanan & Kasir Restoran,
                                    <span className="text-[#b11226]"> Jauh Lebih Cepat</span>
                                </h1>
                                <p className="max-w-2xl text-base leading-relaxed text-[#4b5563] sm:text-lg">
                                    Pelanggan cukup scan QR, pesan langsung masuk ke
                                    kasir dan dapur. QRasa bantu Anda melayani lebih
                                    cepat tanpa harus tambah staff.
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
                                        shouldReduceMotion ? undefined : { scale: 0.98 }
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
                                        shouldReduceMotion ? undefined : { scale: 0.98 }
                                    }
                                >
                                    <SmartLink
                                        href="#cara-kerja"
                                        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#e5e7eb] bg-white px-6 py-3.5 text-sm font-semibold text-[#111827] shadow-[0_10px_30px_-24px_rgba(15,23,42,0.5)] transition hover:border-[#b11226] hover:text-[#b11226] sm:w-auto"
                                    >
                                        <PlayCircle className="h-4 w-4" />
                                        <span>Lihat Demo</span>
                                    </SmartLink>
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
                                        <p className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-[#111827]">
                                            {stat.value}
                                        </p>
                                        <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                                            {stat.label}
                                        </p>
                                    </div>
                                ))}
                            </motion.div>
                        </motion.div>

                        <motion.div
                            className="relative flex justify-center pt-4 sm:pt-6"
                            variants={itemVariants}
                        >
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                <div className="h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(177,18,38,0.12)_0%,_rgba(177,18,38,0)_70%)] blur-3xl" />
                            </div>

                            <motion.div
                                className="relative w-full max-w-[23rem]"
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
                                                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
                                                        QR Ordering
                                                    </p>
                                                    <p className="mt-1.5 font-[Plus_Jakarta_Sans] text-xl font-bold">
                                                        Warung Nusantara
                                                    </p>
                                                    <p className="mt-1 text-xs text-white/85">
                                                        Meja 07 • Buka langsung dari QR
                                                    </p>
                                                </div>
                                                <div className="rounded-2xl bg-white/12 p-2.5">
                                                    <ScanQrCode className="h-5 w-5" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-3 p-3">
                                            <div className="rounded-2xl border border-[#efd3d8] bg-white px-3.5 py-2.5 text-sm text-[#9ca3af]">
                                                Cari menu, minuman, atau promo...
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
                                                {heroGuestPreviewItems.map((item) => (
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
                                                                        .split(' ')
                                                                        .map(
                                                                            (part) =>
                                                                                part[0],
                                                                        )
                                                                        .join('')
                                                                        .slice(0, 2)}
                                                                </span>
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-start justify-between gap-3">
                                                                    <div>
                                                                        <p className="text-sm font-semibold text-[#111827]">
                                                                            {item.name}
                                                                        </p>
                                                                        <p className="mt-0.5 text-xs text-[#6b7280]">
                                                                            {item.description}
                                                                        </p>
                                                                    </div>
                                                                    <span className="rounded-full bg-[#111827] px-2.5 py-1 text-[11px] font-semibold text-white">
                                                                        Pilih
                                                                    </span>
                                                                </div>
                                                                <p className="mt-2 text-sm font-semibold text-[#b11226]">
                                                                    {item.price}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="rounded-[1.6rem] border border-[#f0dde1] bg-white p-3 shadow-[0_18px_35px_-30px_rgba(17,24,39,0.35)]">
                                                <div className="flex items-center justify-between gap-3">
                                                    <p className="font-[Plus_Jakarta_Sans] text-base font-bold text-[#111827]">
                                                        Pesanan Anda
                                                    </p>
                                                    <span className="rounded-full bg-[#fef2f3] px-2.5 py-1 text-[11px] font-semibold text-[#b11226]">
                                                        {heroGuestOrderItems.length} item
                                                    </span>
                                                </div>

                                                <div className="mt-2.5 space-y-2">
                                                    {heroGuestOrderItems.map((item) => (
                                                        <div
                                                            key={item.name}
                                                            className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#f4f6f8] bg-[#fbfdff] px-2.5 py-2"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2.5">
                                                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-[10px] font-semibold text-white">
                                                                    {item.quantity}x
                                                                </span>
                                                                <span className="truncate text-[13px] font-medium text-[#111827]">
                                                                    {item.name}
                                                                </span>
                                                            </div>
                                                            <span className="shrink-0 text-[13px] font-semibold text-[#111827]">
                                                                {item.price}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="mt-2.5 rounded-2xl bg-[#f8fafc] px-3 py-2.5">
                                                    <div className="flex items-end justify-between gap-3">
                                                        <div>
                                                            <p className="text-[11px] font-medium text-[#6b7280]">
                                                                Total pembayaran
                                                            </p>
                                                            <p className="mt-1 text-sm font-semibold text-[#111827]">
                                                                Bayar di kasir
                                                            </p>
                                                        </div>
                                                        <span className="font-[Plus_Jakarta_Sans] text-[1.75rem] leading-none font-bold text-[#111827]">
                                                            Rp 44.000
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="mt-2.5 flex items-center justify-between rounded-2xl bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white">
                                                    <span>Bayar Pesanan</span>
                                                    <ArrowRight className="h-4 w-4" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    </motion.section>

                    <motion.section
                        className="space-y-6 pb-20"
                        {...revealProps}
                        variants={itemVariants}
                    >
                        <div className="flex flex-col gap-3 text-center">
                            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6b7280]">
                                Dipercaya oleh 100+ warung & restoran
                            </p>
                            <p className="mx-auto max-w-2xl text-base text-[#6b7280]">
                                Brand kecil sampai outlet yang lagi tumbuh pakai QRasa
                                untuk bikin pelayanan lebih cepat dan transaksi lebih rapi.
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
                                {[...brandLoop, ...brandLoop].map((brand, index) => (
                                    <div
                                        key={`${brand}-${index}`}
                                        className="mx-1 inline-flex items-center gap-3 rounded-2xl border border-[#f1f5f9] bg-[#fbfdff] px-4 py-3 text-sm font-semibold text-[#4b5563]"
                                    >
                                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fef2f3] text-[#b11226]">
                                            <Store className="h-4 w-4" />
                                        </span>
                                        <span>{brand}</span>
                                    </div>
                                ))}
                            </motion.div>
                        </div>
                    </motion.section>

                    <motion.section
                        id="cara-kerja"
                        className="scroll-mt-28 space-y-10 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Cara Kerja"
                                title="Tiga langkah sederhana untuk bikin operasional lebih cepat"
                                description="Dari pelanggan duduk sampai pembayaran selesai, alurnya dibuat sesingkat mungkin agar tim Anda fokus melayani."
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
                                        <h3 className="mt-6 font-[Plus_Jakarta_Sans] text-2xl font-bold tracking-tight text-[#111827]">
                                            {step.title}
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed text-[#6b7280] sm:text-base">
                                            {step.description}
                                        </p>
                                        <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#b11226]">
                                            <span>Lihat alurnya</span>
                                            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                                        </div>
                                    </motion.article>
                                );
                            })}
                        </motion.div>
                    </motion.section>

                    <motion.section
                        id="fitur"
                        className="scroll-mt-28 space-y-10 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Fitur Inti"
                                title="Fokus ke benefit yang paling terasa untuk operasional harian"
                                description="QRasa bantu outlet Anda lebih cepat melayani, lebih mudah mengontrol meja, dan lebih rapi saat closing."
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
                                        <h3 className="mt-6 font-[Plus_Jakarta_Sans] text-2xl font-bold tracking-tight text-[#111827]">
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
                        className="space-y-10 pb-20"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Fitur Lanjutan"
                                title="Tetap simple dipakai, tapi siap tumbuh bareng bisnis Anda"
                                description="Saat outlet makin ramai, Anda tetap punya kontrol atas penjualan, stok, device, dan insight bisnis."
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
                            className="overflow-hidden rounded-[2rem] border border-[#16233a] bg-[linear-gradient(135deg,#0b1020_0%,#0f172a_56%,#2a1018_100%)] p-6 text-white shadow-[0_36px_80px_-46px_rgba(15,23,42,0.85)] sm:p-8"
                        >
                            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12">
                                <div className="space-y-7">
                                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#f7c8cf]">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        <span>QRasa AI</span>
                                    </div>
                                    <div className="space-y-4">
                                        <h3 className="max-w-xl font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                                            Asisten AI yang
                                            <span className="block text-[#d5d9e6]">
                                                paham operasional restoran.
                                            </span>
                                        </h3>
                                        <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                                            Chat sama AI assistant untuk tanya
                                            penjualan, menu terlaris, jam ramai,
                                            sampai rekomendasi stok tanpa buka
                                            banyak laporan.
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
                                    className="rounded-[2rem] border border-[#22304b] bg-black/[0.35] p-5 shadow-[0_30px_60px_-36px_rgba(0,0,0,0.8)] backdrop-blur sm:p-6"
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
                                    <div className="flex items-center gap-4 border-b border-white/10 pb-5">
                                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white font-[Plus_Jakarta_Sans] text-lg font-bold text-[#111827]">
                                            AI
                                        </div>
                                        <div>
                                            <p className="font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                                                QRasa Assistant
                                            </p>
                                            <div className="mt-1 flex items-center gap-2 text-sm text-slate-400">
                                                <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />
                                                <span>Online</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-5 pt-5">
                                        <motion.div
                                            className="ml-auto max-w-[84%] rounded-[1.4rem] bg-white px-5 py-4 text-sm font-medium text-[#111827] sm:text-base"
                                            animate={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : { opacity: [0.92, 1, 0.92] }
                                            }
                                            transition={{
                                                duration: 4,
                                                repeat: Infinity,
                                                ease: 'easeInOut',
                                            }}
                                        >
                                            Menu apa yang paling laris minggu ini?
                                        </motion.div>

                                        <motion.div
                                            className="max-w-[88%] rounded-[1.6rem] border border-white/10 bg-white/[0.08] p-5 text-slate-200"
                                            animate={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : { opacity: [0.95, 1, 0.95] }
                                            }
                                            transition={{
                                                duration: 4.5,
                                                repeat: Infinity,
                                                ease: 'easeInOut',
                                            }}
                                        >
                                            <p className="text-base font-medium text-white">
                                                Dalam 7 hari terakhir, performa outlet
                                                Anda paling tinggi di:
                                            </p>
                                            <div className="mt-4 space-y-3">
                                                {aiAssistantPreview.map((item) => (
                                                    <div
                                                        key={item}
                                                        className="flex items-start gap-3 text-sm text-slate-300 sm:text-base"
                                                    >
                                                        <span className="mt-2 h-2.5 w-2.5 rounded-full bg-[#64748b]" />
                                                        <span>{item}</span>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-5 border-t border-white/10 pt-4 text-sm text-slate-400 sm:text-base">
                                                Mau saya bantu bikin rekomendasi stok
                                                untuk jam ramai malam ini?
                                            </div>
                                        </motion.div>

                                        <div className="rounded-[1.6rem] border border-white/10 bg-white/[0.06] px-4 py-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-sm text-slate-500 sm:text-base">
                                                    Tanya soal penjualan, stok, atau jam ramai...
                                                </span>
                                                <motion.div
                                                    whileHover={
                                                        shouldReduceMotion
                                                            ? undefined
                                                            : { scale: 1.04 }
                                                    }
                                                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#111827]"
                                                >
                                                    <ArrowRight className="h-5 w-5" />
                                                </motion.div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            </div>
                        </motion.div>
                    </motion.section>

                    <motion.section
                        id="harga"
                        className="scroll-mt-28 space-y-10 pb-20 sm:scroll-mt-32"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Harga"
                                title="Pilih paket yang pas, mulai gratis lalu scale saat outlet berkembang"
                                description="Tanpa biaya setup. Anda bisa mulai dari paket gratis, lalu upgrade ketika operasional makin ramai."
                            />
                        </motion.div>

                        <motion.div
                            className="grid gap-5 lg:grid-cols-3"
                            variants={staggerVariants}
                        >
                            {pricingTiers.map((tier) => {
                                const href = tier.demoOnly
                                    ? 'mailto:sales@qrasa.app?subject=Jadwalkan%20Demo%20QRasa'
                                    : primaryHref;

                                return (
                                    <motion.article
                                        key={tier.name}
                                        variants={itemVariants}
                                        whileHover={
                                            shouldReduceMotion
                                                ? undefined
                                                : { y: -8, scale: 1.01 }
                                        }
                                        className={cx(
                                            'relative rounded-3xl border p-6 shadow-[0_24px_45px_-34px_rgba(17,24,39,0.42)] sm:p-8',
                                            tier.highlighted
                                                ? 'border-[#b11226] bg-[linear-gradient(180deg,#fff8f9_0%,#ffffff_100%)] lg:-translate-y-2'
                                                : 'border-[#e7ebf0] bg-white',
                                        )}
                                    >
                                        {(tier.badge || tier.highlighted) && (
                                            <div className="mb-5 flex items-center gap-2">
                                                <span
                                                    className={cx(
                                                        'rounded-full px-3 py-1 text-xs font-semibold',
                                                        tier.highlighted
                                                            ? 'bg-[#b11226] text-white'
                                                            : 'bg-[#fff7ed] text-[#ea580c]',
                                                    )}
                                                >
                                                    {tier.badge ?? 'Best Value'}
                                                </span>
                                            </div>
                                        )}

                                        <div className="space-y-4">
                                            <div>
                                                <h3 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-[#111827]">
                                                    {tier.name}
                                                </h3>
                                                <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                                                    {tier.description}
                                                </p>
                                            </div>

                                            <div className="flex items-end gap-2">
                                                <span
                                                    className={cx(
                                                        'font-[Plus_Jakarta_Sans] text-4xl font-extrabold tracking-tight',
                                                        tier.highlighted
                                                            ? 'text-[#b11226]'
                                                            : 'text-[#111827]',
                                                    )}
                                                >
                                                    {tier.price}
                                                </span>
                                                <span className="pb-1 text-sm text-[#6b7280]">
                                                    {tier.period}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-6 space-y-3">
                                            {tier.features.map((feature) => (
                                                <div
                                                    key={feature}
                                                    className="flex items-start gap-3 text-sm text-[#4b5563]"
                                                >
                                                    <span
                                                        className={cx(
                                                            'mt-0.5 flex h-5 w-5 items-center justify-center rounded-full',
                                                            tier.highlighted
                                                                ? 'bg-[#fde8ec] text-[#b11226]'
                                                                : 'bg-[#ecfdf3] text-[#16a34a]',
                                                        )}
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                    </span>
                                                    <span>{feature}</span>
                                                </div>
                                            ))}
                                        </div>

                                        <motion.div
                                            className="mt-8"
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
                                                href={href}
                                                className={cx(
                                                    'inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold transition',
                                                    tier.highlighted
                                                        ? 'bg-[#b11226] text-white shadow-[0_18px_36px_-22px_rgba(177,18,38,0.9)] hover:bg-[#920f1f]'
                                                        : 'border border-[#e5e7eb] bg-white text-[#111827] hover:border-[#b11226] hover:text-[#b11226]',
                                                )}
                                            >
                                                <span>{tier.ctaLabel}</span>
                                                <ArrowRight className="h-4 w-4" />
                                            </SmartLink>
                                        </motion.div>
                                    </motion.article>
                                );
                            })}
                        </motion.div>
                    </motion.section>

                    <motion.section
                        className="space-y-10 pb-20"
                        {...revealProps}
                        variants={staggerVariants}
                    >
                        <motion.div variants={itemVariants}>
                            <SectionHeading
                                eyebrow="Testimoni"
                                title="Pemilik outlet suka karena hasilnya langsung terasa"
                                description="Yang paling sering dibilang: order lebih rapi, staff lebih ringan, dan closing harian jauh lebih mudah."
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
                                title="Pertanyaan yang paling sering muncul sebelum mulai"
                                description="Kami fokus mengurangi barrier terbesar: takut ribet, takut mahal, dan takut susah dipakai tim."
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
                                                    current === index ? -1 : index,
                                                )
                                            }
                                            className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6"
                                        >
                                            <span className="font-[Plus_Jakarta_Sans] text-base font-semibold text-[#111827] sm:text-lg">
                                                {faq.question}
                                            </span>
                                            <motion.span
                                                animate={{ rotate: isOpen ? 180 : 0 }}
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
                                                            : { height: 0, opacity: 0 }
                                                    }
                                                    animate={
                                                        shouldReduceMotion
                                                            ? { height: 'auto', opacity: 1 }
                                                            : { height: 'auto', opacity: 1 }
                                                    }
                                                    exit={
                                                        shouldReduceMotion
                                                            ? { height: 0, opacity: 0 }
                                                            : { height: 0, opacity: 0 }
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
                                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#f6b2bc]">
                                        Siap Modernisasi Restoran Anda?
                                    </p>
                                    <h2 className="mt-3 font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight text-white sm:text-4xl">
                                        Mulai dari QR menu, lanjutkan ke kasir otomatis
                                    </h2>
                                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                                        Mulai sekarang selagi operasional masih bisa
                                        disederhanakan. Slot onboarding mingguan kami
                                        dibatasi supaya setup setiap outlet tetap cepat
                                        dan rapi.
                                    </p>
                                    <div className="mt-5 flex flex-wrap gap-3 text-sm text-slate-300">
                                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
                                            <Users className="h-4 w-4 text-[#f6b2bc]" />
                                            Cocok untuk tim kecil maupun outlet ramai
                                        </span>
                                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
                                            <ShieldCheck className="h-4 w-4 text-[#86efac]" />
                                            Tanpa biaya setup awal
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
                                            href="mailto:sales@qrasa.app?subject=Jadwalkan%20Demo%20QRasa"
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-[#f6b2bc] hover:text-[#f8d0d7] lg:min-w-[220px]"
                                        >
                                            <span>Jadwalkan Demo</span>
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
                                        Sistem kasir restoran modern
                                    </p>
                                </div>
                            </div>
                            <p className="max-w-md text-sm leading-relaxed text-[#6b7280]">
                                Solusi POS dan QR menu ordering yang membantu restoran,
                                kafe, dan UMKM kuliner di Indonesia melayani lebih cepat
                                tanpa operasional yang ribet.
                            </p>
                        </div>

                        <div className="space-y-4">
                            <h3 className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                Navigasi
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
                                Hubungi Kami
                            </h3>
                            <div className="space-y-2 text-sm text-[#6b7280]">
                                <a
                                    href="mailto:info@qrasa.app"
                                    className="block transition hover:text-[#b11226]"
                                >
                                    info@qrasa.app
                                </a>
                                <a
                                    href="mailto:sales@qrasa.app?subject=Jadwalkan%20Demo%20QRasa"
                                    className="block transition hover:text-[#b11226]"
                                >
                                    sales@qrasa.app
                                </a>
                                <p>Siap bantu onboarding dan demo produk.</p>
                            </div>
                        </div>
                    </div>
                    <div className="border-t border-[#ebeef3] px-4 py-5 text-center text-sm text-[#6b7280] sm:px-6 lg:px-10">
                        © 2026 QRasa. Dibuat untuk restoran, kafe, dan UMKM kuliner
                        Indonesia.
                    </div>
                </footer>
            </div>
        </>
    );
}
