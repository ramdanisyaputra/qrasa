import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { dashboard, login, register } from '@/routes';

const bentoFeatures = [
    {
        icon: '🔍',
        title: 'Scan & Pesan',
        description: 'Pelanggan duduk, scan QR, lalu langsung pesan dari HP.',
    },
    {
        icon: '⚡',
        title: 'Sistem Otomatis',
        description: 'Order masuk ke kasir dan dapur secara realtime.',
    },
    {
        icon: '📊',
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

const extraFeatures = [
    {
        icon: '📊',
        title: 'Laporan & Analitik',
        description: 'Bukan sekadar kasir. Pantau produk terlaris, jam sibuk, dan laporan laba-rugi langsung dari dashboard.',
    },
    {
        icon: '📦',
        title: 'Manajemen Stok Bahan',
        description: 'Otomatis potong stok bahan baku setiap ada pesanan masuk. Tidak ada lagi kehabisan bahan mendadak.',
    },
    {
        icon: '📱',
        title: 'Kompatibel Berbagai Perangkat',
        description: 'Gunakan tablet Android, iPad, atau HP yang sudah Anda miliki. Hubungkan ke printer thermal bluetooth dalam hitungan detik.',
    },
    {
        icon: '🤖',
        title: 'AI Assistant untuk Owner',
        description: 'Chat dengan AI untuk mendapat insight penjualan, menu terlaris, rekomendasi stok, dan optimasi operasional otomatis.',
    },
];

const pricingTiers = [
    {
        name: 'Starter',
        price: 'Gratis',
        period: '/ selamanya',
        highlighted: false,
        features: [
            'Cocok untuk warung tenda',
            '1 Akun Kasir',
            'Max 50 Menu',
            'Laporan Harian',
        ],
    },
    {
        name: 'Pro',
        price: 'Rp 149.000',
        period: '/ bulan',
        highlighted: true,
        badge: 'Paling Laris',
        features: [
            'Cocok untuk restoran / kafe',
            'Kasir tak terbatas',
            'QR Menu meja tak terbatas',
            'Manajemen Stok',
            'Laporan Bulanan',
        ],
    },
    {
        name: 'Enterprise',
        price: 'Custom',
        period: '/ sesuai kebutuhan',
        highlighted: false,
        features: [
            'Cocok untuk multi-cabang',
            'Fitur custom development',
            'Support dedikasi',
            'API & integrasi',
            'Training staff',
        ],
    },
];

const testimonials = [
    {
        quote: 'Semenjak pakai sistem ini, saya tidak perlu lagi nambah pelayan saat weekend. Pelanggan senang karena tidak perlu antri teriak-teriak panggil pelayan.',
        author: 'Budi',
        role: 'Owner Ayam Makmur',
        avatar: '👨‍💼',
    },
    {
        quote: 'Proses order jadi lebih cepat dan akurat. Pelanggan bisa lihat status pesanan real-time mereka masing-masing.',
        author: 'Siti',
        role: 'Owner Warung Kopi Sudut',
        avatar: '👩‍💼',
    },
    {
        quote: 'Laporan penjualan otomatis membantu saya membuat keputusan bisnis lebih cepat. Tidak perlu lagi manual hitung setiap hari.',
        author: 'Bambang',
        role: 'Manajer Cafe Bintang',
        avatar: '👨‍💼',
    },
];

const faqs = [
    {
        question: 'Apakah pelanggan harus download aplikasi untuk pesan?',
        answer: 'Tidak. Pelanggan cukup scan QR dari kamera HP, menu langsung terbuka di browser. Tidak perlu install apapun.',
    },
    {
        question: 'Perangkat kasir apa yang harus saya beli?',
        answer: 'Sistem kami berbasis web/cloud. Anda bisa pakai tablet Android, iPad, atau laptop apapun. Asal ada browser dan koneksi internet.',
    },
    {
        question: 'Bagaimana cara cetak struk ke dapur?',
        answer: 'Sistem kami mendukung koneksi ke printer thermal Bluetooth atau LAN standar. Setup super mudah, hanya perlu koneksi ke printer.',
    },
    {
        question: 'Apakah ada biaya setup atau instalasi?',
        answer: 'Tidak ada biaya setup. Semua gratis, langsung pakai. Yang bayar hanya paket bulanan jika memilih tier Pro atau lebih.',
    },
];

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { auth } = usePage<{ auth: { user?: unknown } }>().props;
    const dashboardUrl = dashboard();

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
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fef2f3] ring-1 ring-[#f5d2d8] sm:h-10 sm:w-10">
                                <AppLogoIcon className="h-6 w-6 object-contain sm:h-7 sm:w-7" />
                            </div>
                            <div className="min-w-0">
                                <p className="truncate font-[Plus_Jakarta_Sans] text-sm font-bold tracking-tight text-[#111827]">
                                    QRasa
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
                        <div className="space-y-2 text-center">
                            <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight lg:text-3xl">
                                Cara Kerja Super Sederhana
                            </h2>
                            <p className="text-base text-[#6b7280]">
                                Tiga langkah mudah untuk mulai melayani pelanggan lebih efisien
                            </p>
                        </div>
                        <div className="grid gap-4 md:grid-cols-3">
                            {bentoFeatures.map((feature) => (
                                <article
                                    key={feature.title}
                                    className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition duration-300 hover:shadow-[0_12px_24px_rgba(0,0,0,0.12)]"
                                    data-reveal
                                >
                                    <div className="mb-4 text-3xl">
                                        {feature.icon}
                                    </div>
                                    <h3 className="font-[Plus_Jakarta_Sans] text-lg font-semibold text-[#111827]">
                                        {feature.title}
                                    </h3>
                                    <p className="mt-3 text-sm leading-relaxed text-[#6b7280]">
                                        {feature.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section id="fitur" className="space-y-6" data-reveal>
                        <div className="space-y-2 text-center">
                            <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight lg:text-3xl">
                                Fitur Utama untuk Operasional Harian
                            </h2>
                            <p className="text-base text-[#6b7280]">
                                Solusi lengkap untuk mengelola menu, meja, dan pembayaran dalam satu platform
                            </p>
                        </div>
                        <div className="grid gap-4 md:grid-cols-3">
                            {stickyFeatures.map((feature) => (
                                <article
                                    key={feature.title}
                                    className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition duration-300 hover:shadow-[0_12px_24px_rgba(0,0,0,0.12)]"
                                    data-reveal
                                >
                                    <h3 className="font-[Plus_Jakarta_Sans] text-lg font-semibold text-[#111827]">
                                        {feature.title}
                                    </h3>
                                    <p className="mt-3 text-sm leading-relaxed text-[#6b7280]">
                                        {feature.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-6" data-reveal>
                        <div className="space-y-2 text-center">
                            <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight lg:text-3xl">
                                Fitur Ekstra untuk Operasional Sempurna
                            </h2>
                            <p className="text-base text-[#6b7280]">
                                Fitur tambahan untuk mengoptimalkan stok, laporan, dan keputusan bisnis
                            </p>
                        </div>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            {extraFeatures.map((feature) => (
                                <article
                                    key={feature.title}
                                    className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition duration-300 hover:shadow-[0_12px_24px_rgba(0,0,0,0.12)]"
                                    data-reveal
                                >
                                    <div className="mb-4 text-3xl">
                                        {feature.icon}
                                    </div>
                                    <h3 className="font-[Plus_Jakarta_Sans] text-sm font-semibold text-[#111827]">
                                        {feature.title}
                                    </h3>
                                    <p className="mt-3 text-xs leading-relaxed text-[#6b7280]">
                                        {feature.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-6" data-reveal>
                        <div className="space-y-2 text-center">
                            <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight lg:text-3xl">
                                Paket Harga Fleksibel
                            </h2>
                            <p className="text-base text-[#6b7280]">
                                Pilih paket yang sesuai dengan kebutuhan bisnis Anda
                            </p>
                        </div>
                        <div className="grid gap-6 md:grid-cols-3">
                            {pricingTiers.map((tier) => (
                                <article
                                    key={tier.name}
                                    className={`relative rounded-2xl border p-8 transition duration-300 ${
                                        tier.highlighted
                                            ? 'border-[#b11226] bg-white shadow-[0_12px_32px_rgba(177,18,38,0.16)] md:-translate-y-4 hover:shadow-[0_16px_40px_rgba(177,18,38,0.2)]'
                                            : 'border-[#e5e7eb] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_24px_rgba(0,0,0,0.12)]'
                                    }`}
                                    data-reveal
                                >
                                    {tier.highlighted && tier.badge && (
                                        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                                            <span className="inline-block rounded-full bg-[#b11226] px-4 py-1 text-xs font-semibold text-white shadow-md">
                                                ⭐ {tier.badge}
                                            </span>
                                        </div>
                                    )}
                                    <div className="mb-6">
                                        <h3 className="font-[Plus_Jakarta_Sans] text-xl font-bold text-[#111827]">
                                            {tier.name}
                                        </h3>
                                        <div className="mt-4 flex items-baseline gap-1">
                                            <span className={`text-3xl font-extrabold ${tier.highlighted ? 'text-[#b11226]' : 'text-[#111827]'}`}>
                                                {tier.price}
                                            </span>
                                            <span className="text-sm text-[#6b7280]">
                                                {tier.period}
                                            </span>
                                        </div>
                                    </div>
                                    <ul className="mb-8 space-y-2.5">
                                        {tier.features.map((feature) => (
                                            <li
                                                key={feature}
                                                className="flex items-start gap-3 text-sm text-[#6b7280]"
                                            >
                                                <span className={`mt-0.5 ${tier.highlighted ? 'text-[#b11226]' : 'text-[#16a34a]'}`}>✓</span>
                                                <span>{feature}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <button
                                        className={`w-full rounded-xl px-4 py-3 text-sm font-semibold transition duration-300 ${
                                            tier.highlighted
                                                ? 'bg-[#b11226] text-white hover:bg-[#920f1f] shadow-[0_4px_12px_rgba(177,18,38,0.3)]'
                                                : 'border border-[#e5e7eb] text-[#111827] hover:border-[#b11226] hover:text-[#b11226]'
                                        }`}
                                    >
                                        Coba Sekarang
                                    </button>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-8" data-reveal>
                        <div className="space-y-2 text-center">
                            <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight lg:text-3xl">
                                Kisah Sukses Pemilik Bisnis
                            </h2>
                            <p className="text-lg text-[#6b7280]">
                                Dengarkan cerita mereka yang telah merasakan manfaatnya
                            </p>
                        </div>
                        <div className="grid gap-6 md:grid-cols-3">
                            {testimonials.map((testimonial) => (
                                <article
                                    key={testimonial.author}
                                    className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition duration-300 hover:shadow-[0_12px_24px_rgba(0,0,0,0.12)]"
                                    data-reveal
                                >
                                    <div className="mb-4 flex items-start gap-3">
                                        <span className="text-3xl">{testimonial.avatar}</span>
                                        <div>
                                            <p className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                                {testimonial.author}
                                            </p>
                                            <p className="text-xs text-[#6b7280]">
                                                {testimonial.role}
                                            </p>
                                        </div>
                                    </div>
                                    <blockquote className="text-sm leading-relaxed text-[#6b7280]">
                                        "{testimonial.quote}"
                                    </blockquote>
                                    <div className="mt-4 flex gap-1">
                                        {Array.from({ length: 5 }).map((_, i) => (
                                            <span key={i} className="text-sm text-yellow-400">★</span>
                                        ))}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-6" data-reveal>
                        <div className="space-y-2 text-center">
                            <h2 className="font-[Plus_Jakarta_Sans] text-3xl font-bold tracking-tight lg:text-3xl">
                                Pertanyaan yang Sering Diajukan
                            </h2>
                            <p className="text-lg text-[#6b7280]">
                                Jawaban untuk pertanyaan umum dari calon pengguna
                            </p>
                        </div>
                        <div className="space-y-3">
                            {faqs.map((faq, idx) => (
                                <details
                                    key={idx}
                                    className="group rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition duration-300 hover:shadow-[0_8px_16px_rgba(0,0,0,0.1)]"
                                    data-reveal
                                >
                                    <summary className="flex cursor-pointer items-center justify-between px-6 py-4 font-[Plus_Jakarta_Sans] font-semibold text-[#111827] transition hover:text-[#b11226]">
                                        <span>{faq.question}</span>
                                        <span className="transition duration-300 group-open:rotate-180">▼</span>
                                    </summary>
                                    <div className="border-t border-[#e5e7eb] px-6 py-4 text-sm leading-relaxed text-[#6b7280]">
                                        {faq.answer}
                                    </div>
                                </details>
                            ))}
                        </div>
                    </section>

                    <section
                        className="rounded-3xl bg-[linear-gradient(140deg,#111827_0%,#1f2937_100%)] p-8 text-white lg:p-12"
                        data-reveal
                    >
                        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#f9a7b3]">
                            Siap Modernisasi Restoran Anda?
                        </p>
                        <h2 className="mt-3 max-w-3xl font-[Plus_Jakarta_Sans] text-3xl leading-tight font-bold lg:text-4xl">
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
                                href="mailto:sales@qrasa.app?subject=Demo%20QRasa"
                                className="rounded-xl border border-slate-500 px-6 py-3 text-sm font-semibold text-white transition hover:border-[#f9a7b3] hover:text-[#f9a7b3]"
                            >
                                Jadwalkan Demo
                            </a>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-[#e5e7eb] bg-white">
                    <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10">
                        <div className="grid gap-8 md:grid-cols-4 lg:gap-12">
                            {/* Company Info */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fef2f3] ring-1 ring-[#f5d2d8]">
                                        <AppLogoIcon className="h-6 w-6 object-contain" />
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
                                <p className="text-sm leading-relaxed text-[#6b7280]">
                                    Solusi POS dan QR ordering yang dirancang khusus untuk restoran Indonesia.
                                </p>
                            </div>

                            {/* Product */}
                            <div className="space-y-4">
                                <h4 className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                    Produk
                                </h4>
                                <ul className="space-y-2.5 text-sm">
                                    <li>
                                        <a href="#fitur" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Fitur
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Harga
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Dokumentasi
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Blog
                                        </a>
                                    </li>
                                </ul>
                            </div>

                            {/* Company */}
                            <div className="space-y-4">
                                <h4 className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                    Perusahaan
                                </h4>
                                <ul className="space-y-2.5 text-sm">
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Tentang Kami
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Karir
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Berita
                                        </a>
                                    </li>
                                    <li>
                                        <a href="mailto:info@qrasa.app" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Hubungi Kami
                                        </a>
                                    </li>
                                </ul>
                            </div>

                            {/* Legal */}
                            <div className="space-y-4">
                                <h4 className="font-[Plus_Jakarta_Sans] font-semibold text-[#111827]">
                                    Legal
                                </h4>
                                <ul className="space-y-2.5 text-sm">
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Kebijakan Privasi
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Syarat & Ketentuan
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Kebijakan Cookie
                                        </a>
                                    </li>
                                    <li>
                                        <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]">
                                            Status Sistem
                                        </a>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Footer Bottom */}
                        <div className="mt-12 border-t border-[#e5e7eb] pt-8">
                            <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
                                <p className="text-sm text-[#6b7280]">
                                    © 2024 QRasa. Semua hak dilindungi. Dibuat dengan ❤️ untuk restoran Indonesia.
                                </p>
                                <div className="flex gap-4">
                                    <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]" title="Facebook">
                                        <span className="text-lg">f</span>
                                    </a>
                                    <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]" title="Twitter">
                                        <span className="text-lg">𝕏</span>
                                    </a>
                                    <a href="#" className="text-[#6b7280] transition hover:text-[#b11226]" title="Instagram">
                                        <span className="text-lg">📷</span>
                                    </a>
                                    <a href="mailto:info@qrasa.app" className="text-[#6b7280] transition hover:text-[#b11226]" title="Email">
                                        <span className="text-lg">✉️</span>
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}
