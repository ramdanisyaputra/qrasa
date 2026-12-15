# QRasa

<p align="center">
  <img src="public/img/logo.png" alt="QRasa Logo" width="120" />
</p>

<p align="center">
  <strong>AI-powered QR menu ordering & POS platform for restaurants.</strong><br />
  Platform pemesanan menu QR & kasir berbasis AI untuk restoran.
</p>

<p align="center">
  <a href="https://laravel.com"><img src="https://img.shields.io/badge/Laravel-13-FF2D20?style=flat-square&logo=laravel&logoColor=white" alt="Laravel 13" /></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" /></a>
  <a href="https://inertiajs.com"><img src="https://img.shields.io/badge/Inertia-v3-9553E9?style=flat-square" alt="Inertia v3" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" /></a>
  <a href="composer.json"><img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="MIT License" /></a>
</p>

---

## English

### About QRasa

**QRasa** is an open-source, multi-branch restaurant Point of Sale (POS) platform that combines **QR menu self-ordering** with an **AI Owner Assistant**. Built for small restaurants, modern warungs, cafes, quick-service restaurants, and multi-outlet businesses, QRasa helps owners serve customers faster, reduce order mistakes, and manage operations from a single dashboard.

Guests simply scan the QR code on their table, browse the menu, place an order without creating an account, and track its status in real time. Staff and owners get a complete back office: cashier, kitchen display, payments, promotions, reporting, and supply chain management — all enhanced by an AI assistant that can answer questions and perform operational tasks.

### Key Features

- **QR Menu Ordering** — Per-table QR codes, guest checkout without login, cart, item notes, live order status.
- **Cashier & POS** — Manual orders, takeaway, and integration with delivery channels (Gojek, Grab) as order sources.
- **Kitchen Display System** — Real-time order queue powered by Laravel Reverb WebSockets.
- **Payments & Receipts** — Record payments, generate receipts, manage order lifecycle (`new` → `confirmed` → `preparing` → `ready` → `served` → `completed`/`cancelled`).
- **Multi-Branch Management** — Branch-scoped data, per-branch roles and permissions (Spatie Permission), branch switching.
- **Menu & Inventory** — Categories, menu items, images, basic item stock tracking, and automatic stock reset schedules.
- **Supply Chain** — Suppliers, raw ingredients, recipes/BOM, stock ledger (purchase in, order deduction, waste, stock opname, transfers), and supply chain reports with Excel import/export.
- **Promotions** — Vouchers, bundle pricing, buy X get Y, and repeat-visit campaigns.
- **Tax & Service Charge** — Configurable per branch with currency support (IDR and more).
- **Reports & Exports** — Branch and supply chain reports with Excel export.
- **AI Owner Assistant** — Tenant-aware assistant powered by Laravel AI. Understands branch scope, supports English & Indonesian, answers report/chart questions, and can create/update branches, tables, menus, promos, suppliers, ingredients, and recipes through controlled tools.
- **Bilingual UI** — English and Bahasa Indonesia, with light/dark appearance and two-factor authentication (Laravel Fortify).

### Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.4, Laravel 13 |
| Frontend | React 19, Inertia.js v3, TypeScript, Tailwind CSS v4, Radix UI |
| Auth | Laravel Fortify (2FA, email verification) + Spatie Laravel Permission |
| Realtime | Laravel Reverb + Laravel Echo |
| AI | Laravel AI SDK (OpenAI, DeepSeek, and other providers) |
| Database | SQLite (local) / MySQL (production) |
| Files & Export | Laravel Excel (`maatwebsite/excel`) |
| Tooling | Vite, Wayfinder, Pest, Pint, ESLint, Prettier |

### Requirements

- PHP **8.3+** (PHP **8.4** recommended)
- Composer
- Node.js **22+** and npm
- SQLite (default) or MySQL 8

### Getting Started

```bash
git clone https://github.com/ramdanisyaputra/qrasa.git
cd qrasa

# Automated setup (installs dependencies, copies .env, generates key, migrates, builds assets)
composer setup
```

Or step by step:

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
npm install
npm run build
```

Start the development environment:

```bash
composer run dev
```

This runs the Laravel server, queue listener, log viewer (Pail), and Vite dev server concurrently.

#### Demo Data

Seed the database to create roles, permissions, a demo owner account, and sample restaurant data:

```bash
php artisan db:seed
```

The seeded demo account is:

```text
Email:    test@example.com
Password: password
```

### Configuring the AI Assistant

The Owner Assistant uses environment variables from `config/ai.php`:

```env
# Global AI provider
AI_PROVIDER=openai
AI_MODEL=gpt-5.4
OPENAI_API_KEY=

# Or choose a dedicated provider for the Owner Assistant (e.g. DeepSeek)
OWNER_ASSISTANT_PROVIDER=deepseek
OWNER_ASSISTANT_MODEL=deepseek-v4-flash
DEEPSEEK_API_KEY=

# Cooldown after hitting provider rate limits (seconds)
OWNER_ASSISTANT_RATE_LIMIT_COOLDOWN_SECONDS=300
```

Without an API key, the rest of the POS features still work normally — only AI assistant responses are unavailable.

For real-time updates, configure Laravel Reverb (`BROADCAST_CONNECTION=reverb`) and set the matching `VITE_REVERB_*` variables.

### Production Deployment

Docker and Nginx deployment assets are included:

- `Dockerfile` and `docker-compose.yml` — app, MySQL, Redis, Reverb queue/websocket services
- `.env.production.example` — production environment template
- `nginx.conf.example` — reverse proxy configuration
- `docs/QRASA_DOCKER_DEPLOYMENT.md` — full self-hosting guide

### Documentation

- [Product Requirements Document (PRD)](docs/PRD-Sistem-Kasir-QR-Menu-Ordering.md)
- [Supply Chain Plan](docs/SUPPLY-CHAIN-PLAN.md)
- [Docker Deployment Guide](docs/QRASA_DOCKER_DEPLOYMENT.md)

### Contributing

Contributions, issues, and feature ideas are welcome! Open an issue or submit a pull request. Before submitting, please run:

```bash
composer test
npm run lint:check
npm run format:check
npm run types:check
```

### License

This project is open source and licensed under the [MIT License](composer.json).

---

## Bahasa Indonesia

### Tentang QRasa

**QRasa** adalah platform Point of Sale (POS) restoran multi-cabang yang bersifat open source, menggabungkan **pemesanan mandiri lewat menu QR** dengan **Asisten AI untuk Pemilik (Owner Assistant)**. Dibuat untuk restoran kecil, warung modern, kafe, restoran cepat saji, hingga bisnis multi-outlet. QRasa membantu pemilik restoran melayani pelanggan lebih cepat, mengurangi kesalahan pencatatan pesanan, dan mengelola operasional dari satu dashboard.

Pelanggan cukup memindai kode QR di meja, melihat menu, memesan tanpa perlu membuat akun, lalu memantau status pesanan secara real time. Staf dan pemilik mendapatkan back office lengkap: kasir, layar dapur, pembayaran, promosi, laporan, dan manajemen rantai pasok — semuanya diperkuat asisten AI yang bisa menjawab pertanyaan dan menjalankan tugas operasional.

### Fitur Utama

- **Pemesanan Menu QR** — QR per meja, checkout tamu tanpa login, keranjang, catatan item, dan status pesanan real time.
- **Kasir & POS** — Pesanan manual, takeaway, serta sumber pesanan dari kanal delivery (Gojek, Grab).
- **Kitchen Display System** — Antrian pesanan real time menggunakan WebSocket Laravel Reverb.
- **Pembayaran & Struk** — Catat pembayaran, cetak struk, dan kelola siklus status pesanan (`new` → `confirmed` → `preparing` → `ready` → `served` → `completed`/`cancelled`).
- **Manajemen Multi-Cabang** — Data terpisah per cabang, role & permission per cabang (Spatie Permission), dan berpindah cabang dengan mudah.
- **Menu & Inventori** — Kategori, item menu, gambar, pelacakan stok item, dan jadwal reset stok otomatis.
- **Supply Chain** — Supplier, bahan baku, resep/BOM, buku besar stok (pembelian, potongan pesanan, waste, stock opname, transfer), serta laporan rantai pasok dengan import/export Excel.
- **Promosi** — Voucher, harga bundling, buy X get Y, dan kampanye kunjungan berulang.
- **Pajak & Service Charge** — Dapat diatur per cabang dengan dukungan berbagai mata uang (termasuk IDR).
- **Laporan & Ekspor** — Laporan cabang dan rantai pasok dengan ekspor Excel.
- **AI Owner Assistant** — Asisten AI yang memahami data tenant, berbasis Laravel AI. Paham cakupan cabang, mendukung Bahasa Indonesia & English, menjawab pertanyaan laporan/grafik, serta dapat membuat/mengubah cabang, meja, menu, promo, supplier, bahan, dan resep melalui tools yang terkontrol.
- **Antarmuka Dua Bahasa** — English dan Bahasa Indonesia, mode terang/gelap, serta autentikasi dua faktor (Laravel Fortify).

### Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Backend | PHP 8.4, Laravel 13 |
| Frontend | React 19, Inertia.js v3, TypeScript, Tailwind CSS v4, Radix UI |
| Autentikasi | Laravel Fortify (2FA, verifikasi email) + Spatie Laravel Permission |
| Realtime | Laravel Reverb + Laravel Echo |
| AI | Laravel AI SDK (OpenAI, DeepSeek, dan provider lain) |
| Database | SQLite (lokal) / MySQL (produksi) |
| File & Ekspor | Laravel Excel (`maatwebsite/excel`) |
| Tooling | Vite, Wayfinder, Pest, Pint, ESLint, Prettier |

### Kebutuhan Sistem

- PHP **8.3+** (disarankan PHP **8.4**)
- Composer
- Node.js **22+** dan npm
- SQLite (default) atau MySQL 8

### Cara Menjalankan

```bash
git clone https://github.com/ramdanisyaputra/qrasa.git
cd qrasa

# Setup otomatis (install dependency, salin .env, generate key, migrasi, build asset)
composer setup
```

Atau langkah manual:

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
npm install
npm run build
```

Jalankan lingkungan development:

```bash
composer run dev
```

Perintah ini menjalankan server Laravel, queue listener, log viewer (Pail), dan Vite dev server sekaligus.

#### Data Demo

Isi database untuk membuat role, permission, akun owner demo, dan data restoran contoh:

```bash
php artisan db:seed
```

Akun demo yang tersedia:

```text
Email:    test@example.com
Password: password
```

### Konfigurasi AI Assistant

Owner Assistant membaca konfigurasi dari environment variables pada `config/ai.php`:

```env
# Provider AI global
AI_PROVIDER=openai
AI_MODEL=gpt-5.4
OPENAI_API_KEY=

# Atau gunakan provider khusus untuk Owner Assistant (contoh: DeepSeek)
OWNER_ASSISTANT_PROVIDER=deepseek
OWNER_ASSISTANT_MODEL=deepseek-v4-flash
DEEPSEEK_API_KEY=

# Jeda setelah terkena rate limit provider (detik)
OWNER_ASSISTANT_RATE_LIMIT_COOLDOWN_SECONDS=300
```

Tanpa API key, seluruh fitur POS tetap berjalan normal — hanya respons asisten AI yang tidak tersedia.

Untuk pembaruan real time, konfigurasikan Laravel Reverb (`BROADCAST_CONNECTION=reverb`) dan sesuaikan variabel `VITE_REVERB_*`.

### Deployment Produksi

Aset deployment Docker dan Nginx sudah tersedia:

- `Dockerfile` dan `docker-compose.yml` — service app, MySQL, Redis, dan Reverb
- `.env.production.example` — template environment produksi
- `nginx.conf.example` — konfigurasi reverse proxy
- `docs/QRASA_DOCKER_DEPLOYMENT.md` — panduan self-hosting lengkap

### Dokumentasi

- [Product Requirements Document (PRD)](docs/PRD-Sistem-Kasir-QR-Menu-Ordering.md)
- [Rencana Supply Chain](docs/SUPPLY-CHAIN-PLAN.md)
- [Panduan Deployment Docker](docs/QRASA_DOCKER_DEPLOYMENT.md)

### Kontribusi

Kontribusi, issue, dan ide fitur sangat diterima! Silakan buka issue atau kirim pull request. Sebelum mengirim, jalankan terlebih dahulu:

```bash
composer test
npm run lint:check
npm run format:check
npm run types:check
```

### Lisensi

Project ini bersifat open source dengan lisensi [MIT License](composer.json).
