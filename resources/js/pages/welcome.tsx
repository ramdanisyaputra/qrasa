import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { dashboard, login, register } from '@/routes';

const bentoFeatures = [
    {
        icon: 'QR',
        title: 'Scan & Pesan',
        description: 'Pelanggan duduk, scan QR, lalu langsung pesan dari HP.',
    },
    {
        icon: 'KT',
        title: 'Sistem Otomatis',
        description: 'Order masuk ke kasir dan dapur secara realtime.',
    },
    {
        icon: 'RP',
        title: 'Manajemen Mudah',
        description: 'Pantau penjualan, performa meja, dan status order.',
    },
];

const stickyFeatures = [
    {
        title: 'Menu Digital Interaktif',
        description: 'Update harga, stok, dan kategori menu dalam hitungan detik.',
    },
    {
        title: 'Manajemen Meja Realtime',
        description: 'Lihat meja kosong, sedang makan, atau menunggu pembayaran.',
    },
    {
        title: 'Pembayaran Terpusat',
        description: 'Terima QRIS, cash, dan kartu dari satu sistem kasir.',
    },
];

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { auth, currentTeam } = usePage().props;
    const dashboardUrl = currentTeam ? dashboard(currentTeam.slug) : '/';

    useEffect(() => {
        document.body.classList.add('js-motion');

        const revealElements = Array.from(
            document.querySelectorAll<HTMLElement>('[data-reveal]'),
        );

        if (revealElements.length === 0) {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                    }
                });
            },
            {
                rootMargin: '0px 0px -12% 0px',
                threshold: 0.15,
            },
        );

        revealElements.forEach((element) => {
            element.classList.add('framer-reveal');
            observer.observe(element);
        });

        return () => {
            document.body.classList.remove('js-motion');
            observer.disconnect();
        };
    }, []);

    return (
        <>
            <Head title="POS Restoran + QR Order">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=plus-jakarta-sans:500,600,700,800|inter:400,500,600,700"
                    rel="stylesheet"
                />
            </Head>

            <div className="relative min-h-screen overflow-x-clip bg-[#F9FAFB] text-[#111827]">
                <div className="framer-float pointer-events-none absolute top-20 -left-20 h-52 w-52 rounded-full bg-[radial-gradient(circle,_rgba(177,18,38,0.2)_0%,_rgba(177,18,38,0)_72%)]" />
                <div className="framer-float pointer-events-none absolute top-[24rem] -right-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,_rgba(17,24,39,0.14)_0%,_rgba(17,24,39,0)_72%)] [animation-delay:1.3s]" />

                <header className="sticky top-0 z-30 border-b border-[#e5e7eb] bg-white/95 backdrop-blur-xl">
                    <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-10">
                        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#b11226] text-base font-bold text-white sm:h-10 sm:w-10 sm:text-lg">
                                Q
                            </div>
                            <div className="min-w-0">
                                <p className="truncate font-[Plus_Jakarta_Sans] text-sm font-bold tracking-tight text-[#111827]">
                                    QRasa POS
                                </p>
                                <p className="hidden text-xs text-[#6b7280] sm:block">
                                    Sistem kasir restoran modern
                                </p>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 text-sm sm:gap-3">
                            {auth.user ? (
                                <Link
                                    href={dashboardUrl}
                                    className="inline-flex items-center whitespace-nowrap rounded-xl border border-[#e5e7eb] px-3 py-2 text-xs font-medium text-[#111827] transition hover:border-[#b11226] hover:text-[#b11226] sm:px-4 sm:text-sm"
                                >
                                    <span className="sm:hidden">Dashboard</span>
                                    <span className="hidden sm:inline">Buka Dashboard</span>
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="rounded-xl border border-transparent px-2.5 py-2 text-sm font-medium text-[#4b5563] transition hover:border-[#e5e7eb] max-[360px]:hidden sm:px-4"
                                    >
                                        Masuk
                                    </Link>
                                    {canRegister && (
                                        <Link
                                            href={register()}
                                            className="inline-flex items-center whitespace-nowrap rounded-xl bg-[#b11226] px-3 py-2 text-xs font-semibold text-white shadow-[0_14px_28px_-16px_rgba(177,18,38,0.95)] transition hover:scale-[1.03] hover:bg-[#920f1f] sm:px-4 sm:text-sm"
                                        >
                                            <span className="sm:hidden">Coba Gratis</span>
                                            <span className="hidden sm:inline">Coba Gratis Sekarang</span>
                                        </Link>
                                    )}
                                </>
                            )}
                        </div>
                    </nav>
                </header>

                <main className="mx-auto w-full max-w-7xl space-y-24 px-6 py-12 lg:px-10 lg:py-16">
                    <section className="grid items-center gap-10 lg:grid-cols-2">
                        <div className="space-y-6" data-reveal>
                            <h1 className="font-[Plus_Jakarta_Sans] text-5xl leading-[1.06] font-extrabold tracking-tight lg:text-6xl">
                                Kelola Pesanan & Kasir Restoran,
                                <br />
                                Jauh Lebih Cepat.
                            </h1>
                            <p className="max-w-xl text-lg leading-relaxed text-[#6b7280]">
                                Pelanggan scan QR untuk pesan, pesanan langsung masuk
                                ke sistem kasir Anda. Tingkatkan omzet tanpa tambah
                                pelayan.
                            </p>
                            <div className="flex flex-wrap gap-3">
                                {canRegister ? (
                                    <Link
                                        href={register()}
                                        className="rounded-xl bg-[#b11226] px-6 py-3 text-sm font-semibold text-white transition hover:scale-[1.03] hover:bg-[#920f1f]"
                                    >
                                        Coba Gratis Sekarang
                                    </Link>
                                ) : null}
                                <a
                                    href="#fitur"
                                    className="rounded-xl border border-[#dbe1ea] bg-white px-6 py-3 text-sm font-semibold text-[#111827] transition hover:border-[#b11226] hover:text-[#b11226]"
                                >
                                    Lihat Demo
                                </a>
                            </div>
                        </div>

                        <div
                            className="framer-float rounded-2xl border border-[#e5e7eb] bg-white p-4 shadow-[0_12px_30px_rgba(0,0,0,0.06)]"
                            data-reveal
                        >
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="rounded-xl border border-[#eef2f7] bg-[#fbfdff] p-4">
                                    <p className="text-xs font-semibold text-[#6b7280]">
                                        HP Pelanggan
                                    </p>
                                    <div className="mt-3 rounded-lg border border-[#e5e7eb] bg-white p-4 text-center text-sm font-medium text-[#374151]">
                                        Scan QR Menu
                                    </div>
                                </div>
                                <div className="rounded-xl border border-[#eef2f7] bg-[#fbfdff] p-4">
                                    <p className="text-xs font-semibold text-[#6b7280]">
                                        Tablet Kasir
                                    </p>
                                    <div className="mt-3 rounded-lg border border-[#e5e7eb] bg-white p-4 text-center text-sm font-medium text-[#374151]">
                                        Order Realtime Masuk
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="space-y-4" data-reveal>
                        <p className="text-center text-sm font-semibold text-[#6b7280]">
                            Dipercaya oleh 100+ warung dan restoran
                        </p>
                        <div className="overflow-hidden rounded-xl border border-[#e5e7eb] bg-white py-3">
                            <div className="framer-track text-sm font-medium text-[#6b7280]">
                                {Array.from({ length: 8 }).map((_, index) => (
                                    <span key={index} className="mx-6 inline-block">
                                        Warung Nusantara • Resto Bintang • Ayam Makmur •
                                        Kopi Sudut
                                    </span>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section className="space-y-6" data-reveal>
                        <h2 className="font-[Plus_Jakarta_Sans] text-4xl font-bold tracking-tight lg:text-[40px]">
                            Cara Kerja Super Sederhana
                        </h2>
                        <div className="grid gap-4 md:grid-cols-3">
                            {bentoFeatures.map((feature) => (
                                <article
                                    key={feature.title}
                                    className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_10px_30px_rgba(0,0,0,0.05)] transition hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)]"
                                    data-reveal
                                >
                                    <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#b11226]/10 text-sm font-bold text-[#b11226]">
                                        {feature.icon}
                                    </div>
                                    <h3 className="font-[Plus_Jakarta_Sans] text-xl font-semibold">
                                        {feature.title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                                        {feature.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section id="fitur" className="grid gap-10 lg:grid-cols-[1fr,1fr]">
                        <div className="space-y-6" data-reveal>
                            <h2 className="font-[Plus_Jakarta_Sans] text-4xl font-bold tracking-tight lg:text-[40px]">
                                Fitur Utama untuk Operasional Harian
                            </h2>
                            <div className="space-y-4">
                                {stickyFeatures.map((feature) => (
                                    <article
                                        key={feature.title}
                                        className="rounded-2xl border border-[#e5e7eb] bg-white p-5"
                                        data-reveal
                                    >
                                        <h3 className="font-[Plus_Jakarta_Sans] text-2xl font-semibold">
                                            {feature.title}
                                        </h3>
                                        <p className="mt-2 text-sm text-[#6b7280]">
                                            {feature.description}
                                        </p>
                                    </article>
                                ))}
                            </div>
                        </div>

                        <div className="lg:sticky lg:top-24 lg:h-fit" data-reveal>
                            <div className="framer-float rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-[0_12px_30px_rgba(0,0,0,0.06)] [animation-delay:0.8s]">
                                <p className="text-sm font-semibold text-[#6b7280]">
                                    Preview UI Kasir / Meja / Pembayaran
                                </p>
                                <div className="mt-4 rounded-xl border border-[#edf2f7] bg-[#F8FAFC] p-8 text-center text-sm text-[#6b7280]">
                                    Area sticky visual untuk transisi mockup per fitur.
                                </div>
                            </div>
                        </div>
                    </section>

                    <section
                        className="rounded-3xl bg-[linear-gradient(140deg,#111827_0%,#1f2937_100%)] p-8 text-white lg:p-12"
                        data-reveal
                    >
                        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#f9a7b3]">
                            Siap Modernisasi Restoran Anda?
                        </p>
                        <h2 className="mt-3 max-w-3xl font-[Plus_Jakarta_Sans] text-4xl leading-tight font-bold lg:text-5xl">
                            Mulai dari QR menu, lanjutkan ke kasir otomatis
                        </h2>
                        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
                            Langsung pakai, tanpa ribet. Cocok untuk warung kecil
                            sampai restoran multi-cabang.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            {canRegister ? (
                                <Link
                                    href={register()}
                                    className="rounded-xl bg-[#b11226] px-6 py-3 text-sm font-semibold text-white transition hover:scale-[1.03] hover:bg-[#920f1f]"
                                >
                                    Daftar Sekarang
                                </Link>
                            ) : null}
                            <a
                                href="mailto:sales@qrasa.app?subject=Demo%20QRasa%20POS"
                                className="rounded-xl border border-slate-500 px-6 py-3 text-sm font-semibold text-white transition hover:border-[#f9a7b3] hover:text-[#f9a7b3]"
                            >
                                Jadwalkan Demo
                            </a>
                        </div>
                    </section>
                </main>
            </div>
        </>
    );
}
