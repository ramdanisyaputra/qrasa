# Product Requirements Document (PRD)
## Sistem Kasir + QR Menu Ordering (SaaS / POS Restoran)

Version: 1.0  
Date: 2026-04-10  
Product Owner: TBD  
Status: Draft for MVP Execution

## 1. Ringkasan Produk
Sistem SaaS POS restoran yang menggabungkan:
1. QR Menu Ordering untuk pelanggan dine-in (scan QR di meja, order via web tanpa login).
2. Dashboard admin untuk menerima, memproses, dan menutup pembayaran order.
3. Branch-based multi-location architecture (setiap owner mengelola satu/banyak cabang dalam akun terisolasi).
4. AI assistant untuk owner/manager agar pengelolaan operasional lebih cepat dan berbasis insight.

Fokus utama MVP:
1. Mempercepat proses pesan makanan dari meja.
2. Mengurangi kesalahan order manual.
3. Memberikan kontrol operasional real-time ke admin/kasir/kitchen.

## 2. Latar Belakang Masalah
Banyak restoran masih mengalami:
1. Antrean pemesanan tinggi saat jam ramai.
2. Salah catat pesanan antar waiter dan kitchen.
3. Rekonsiliasi pembayaran lambat dan rawan salah.
4. Tidak ada visibilitas status order end-to-end.

Solusi ini mengurangi bottleneck dengan self-ordering via QR dan workflow operasional terpusat.

## 3. Target Pengguna
Segment target awal: mixed segment.
1. Restoran kecil dan warung modern.
2. Cafe dan quick-service restaurant.
3. Restoran multi-cabang.

Peran pengguna:
1. Customer Dine-in (guest): scan QR, lihat menu, order, lihat status.
2. Admin/Kasir: kelola menu, order, pembayaran, meja, promo, pajak/service charge.
3. Kitchen Staff: melihat antrian pesanan dan update status produksi.
4. Owner/Manager: monitoring ringkasan operasional dan laporan.

## 4. Visi dan Tujuan Produk
Visi:
Menjadi platform POS restoran modern berbasis web yang cepat, elegan, dan mudah dipakai untuk semua skala restoran.

Tujuan bisnis (6-12 bulan):
1. Menurunkan waktu dari order ke kitchen minimal 40%.
2. Meningkatkan jumlah order per jam di peak time minimal 20%.
3. Mencapai retention tenant bulanan lebih dari 90%.

Tujuan pengguna:
1. Pelanggan bisa order dalam kurang dari 60 detik setelah scan QR.
2. Admin dapat melihat dan memproses order real-time tanpa refresh manual.

## 5. Ruang Lingkup
### 5.1 In-Scope MVP
1. Multi-tenant SaaS onboarding restoran.
2. QR per meja untuk akses menu tenant spesifik.
3. Guest checkout tanpa login.
4. Cart, catatan item, quantity, dan submit order.
5. Manajemen status order: New, Confirmed, Preparing, Ready, Served, Completed, Cancelled.
6. Dashboard kitchen queue.
7. Dashboard kasir/admin untuk manajemen order dan pembayaran.
8. Pembayaran manual (cash/manual transfer) ditandai oleh kasir.
9. Integrasi payment gateway (contoh Midtrans/Xendit) untuk pembayaran online.
10. Table management dan occupancy status.
11. Tax and service charge setup.
12. Promo dan voucher dasar.
13. Inventory tracking dasar per menu item.
14. Receipt printing.
15. Bahasa Indonesia dan mata uang IDR sebagai default.
16. AI assistant owner (tenant-aware) untuk insight, rekomendasi tindakan, dan eksekusi task operasional terkontrol.

### 5.2 Out-of-Scope MVP (Phase 2+)
1. Delivery management internal.
2. Loyalty points advanced.
3. AI upsell recommendation.
4. Advanced accounting export (ERP connectors).

## 6. Asumsi Utama
1. Pelanggan memiliki smartphone dan koneksi internet saat dine-in.
2. Restoran siap menggunakan workflow kitchen digital.
3. Payment gateway menggunakan akun merchant aktif per tenant.

## 7. User Journey Inti
### 7.1 Customer Journey (QR Order)
1. Customer duduk di meja dan scan QR.
2. Sistem membuka web menu tenant sesuai meja.
3. Customer pilih item, atur quantity, tambah catatan, checkout sebagai guest.
4. Sistem membuat order dan menampilkan nomor order + status awal.
5. Customer memantau status pesanan secara real-time.
6. Customer membayar via metode yang tersedia (online atau ke kasir sesuai alur restoran).

### 7.2 Admin/Kasir Journey
1. Admin login ke dashboard tenant.
2. Order baru masuk dengan notifikasi real-time.
3. Admin verifikasi order, kirim ke kitchen, pantau progres.
4. Saat pembayaran, admin tandai paid untuk cash/manual atau verifikasi status gateway.
5. Admin cetak receipt dan tutup order.

### 7.3 Kitchen Journey
1. Kitchen melihat queue order berdasarkan waktu masuk dan prioritas.
2. Kitchen ubah status item/order (Preparing -> Ready).
3. Saat order siap, sistem mengirim update ke dashboard dan customer page.

## 8. Kebutuhan Fungsional
### 8.1 Tenant and SaaS Management
FR-001: Sistem harus mendukung multi-tenant dengan isolasi data antar restoran.  
FR-002: Tenant dapat onboarding restoran (profil, cabang, pengaturan dasar).  
FR-003: Tenant dapat mengelola role pengguna (Owner, Admin, Cashier, Kitchen).

### 8.2 Menu and Catalog
FR-010: Admin dapat CRUD kategori menu dan item menu.  
FR-011: Admin dapat set harga, deskripsi, foto, dan status tersedia/habis.  
FR-012: Item menu dapat memiliki opsi catatan khusus dari customer.

### 8.3 QR and Table Management
FR-020: Sistem generate QR unik per meja per tenant.  
FR-021: QR mengarah ke halaman menu tenant + context meja.  
FR-022: Admin dapat melihat status meja (available, occupied, reserved).

### 8.4 Customer Ordering (Guest)
FR-030: Customer bisa order tanpa registrasi/login.  
FR-031: Customer dapat menambah item ke cart, ubah quantity, hapus item.  
FR-032: Customer dapat submit order dan menerima order number.  
FR-033: Customer dapat melihat progress status order.

### 8.5 Order Operations
FR-040: Admin menerima order real-time.  
FR-041: Admin/Kitchen mengubah status order sesuai workflow.  
FR-042: Sistem menyimpan timestamp tiap perubahan status.  
FR-043: Sistem menyediakan riwayat order harian.

### 8.6 Payment
FR-050: Kasir dapat menandai order paid (cash/manual transfer).  
FR-051: Sistem terintegrasi payment gateway untuk pembayaran online.  
FR-052: Sistem mencatat status transaksi (pending, paid, failed, refunded).  
FR-053: Sistem menghitung subtotal, pajak, service charge, diskon promo, grand total.

### 8.7 Promo, Voucher, and Inventory
FR-060: Admin dapat membuat promo/voucher dasar (nominal/persen, masa berlaku).  
FR-061: Sistem memvalidasi promo saat checkout.  
FR-062: Stok item berkurang berdasarkan order selesai.  
FR-063: Sistem memberi peringatan stok menipis.

### 8.8 Receipt and Reporting
FR-070: Kasir dapat cetak receipt fisik.  
FR-071: Sistem menampilkan laporan ringkas harian: total order, revenue, metode bayar.  
FR-072: Owner dapat melihat ringkasan performa tenant.

### 8.9 AI Assistant untuk Owner (Multi-Tenant)
FR-080: Owner dapat berinteraksi dengan AI assistant melalui chat dalam dashboard tenant.
FR-081: AI assistant hanya boleh mengakses data tenant aktif dan tidak boleh mengakses tenant lain.
FR-082: AI assistant dapat menjawab pertanyaan operasional seperti penjualan harian, menu terlaris, jam ramai, dan meja paling produktif.
FR-083: AI assistant dapat memberi rekomendasi tindakan seperti restock prioritas, optimasi jam staf, dan kandidat promo.
FR-084: AI assistant mendukung command terstruktur (contoh: buat promo draft, tandai item low stock) dengan mode konfirmasi sebelum eksekusi.
FR-085: Sistem menyimpan riwayat percakapan, action yang dijalankan, dan user yang menyetujui action.
FR-086: AI assistant wajib menampilkan konteks periode data (contoh: hari ini, 7 hari terakhir) agar keputusan owner dapat ditelusuri.

## 9. Kebutuhan Non-Fungsional
NFR-001: Waktu load halaman menu QR <= 2.5 detik pada koneksi 4G normal.  
NFR-002: Dashboard order harus near real-time (target update <= 3 detik).  
NFR-003: Data tenant wajib terisolasi dan aman.  
NFR-004: Standar keamanan minimum: CSRF protection, rate limit, input validation, audit log.  
NFR-005: Availability target MVP >= 99.5%.  
NFR-006: UI mobile-first untuk customer ordering.
NFR-007: Seluruh query AI harus tenant-scoped dan lolos policy authorization sebelum eksekusi.
NFR-008: Action dari AI harus idempotent, memiliki audit trail, dan dapat dibatalkan jika business rule mengizinkan.
NFR-009: Response AI untuk insight operasional target <= 8 detik pada beban normal.

## 10. UI/UX Direction
Tema visual wajib: B2B modern SaaS dengan nuansa terpercaya, intuitif, dan conversion-focused. Gaya utama: Clean UI + Bento Grid + motion ringan ala Framer.

### 10.1 Design Goals
1. Trust: bisnis warung/restoran langsung merasa produk stabil dan profesional.
2. Simplicity: pengguna non-teknis tetap cepat paham alur dan manfaat.
3. Conversion: CTA daftar/demo tampil jelas di seluruh perjalanan scroll.

### 10.2 Visual Style Direction
1. Modern SaaS look (referensi: Stripe, Notion style clarity).
2. Layout modular berbasis Bento Grid untuk section fitur singkat.
3. UI bersih, whitespace lega, minim distraksi visual.

### 10.3 Color System
1. Background: #F9FAFB atau putih bersih.
2. Primary/Accent CTA: Electric Orange (default) atau Royal Blue (opsi brand variation).
3. Text utama: #111827.
4. Success: #22C55E.
5. Error: #EF4444.

### 10.4 Typography System
1. Heading: Plus Jakarta Sans atau Clash Display.
2. Body: Inter atau Satoshi.
3. Maksimal 2 keluarga font per halaman.
4. H1: 48-64px bold.
5. H2: 32-40px.
6. H3: 24px.
7. Body: 16-18px, line-height 1.5-1.7.

### 10.5 Landing Page Information Architecture (Mandatory)
1. Hero: headline kuat, subheadline 1 kalimat, CTA primary+secondary, mockup HP scan QR + tablet kasir.
2. Social Proof: teks kepercayaan + logo berjalan (ticker/marquee otomatis).
3. Cara Kerja: Bento Grid 3 card (Scan & Pesan, Sistem Otomatis, Manajemen Mudah).
4. Fitur Utama: section scroll panjang, teks berganti dengan visual sticky dan transisi crossfade.
5. Closing CTA: section penutup dengan headline tegas + tombol daftar/demo.

### 10.6 Motion & Interaction Rules
1. Initial appear: fade-in + slide-up berurutan.
2. Hover state: card sedikit terangkat + shadow halus.
3. CTA hover: scale subtle (sekitar 1.03).
4. Scroll feature section: sticky visual + scroll transform untuk narasi fitur.
5. Hindari animasi berlebihan yang menurunkan readability.

### 10.7 Conversion Copy Rules
1. Gunakan copy singkat, outcome-oriented, mudah dipahami non-tech.
2. CTA wording prioritas: Coba Gratis, Lihat Demo, Daftar Sekarang.
3. Highlight value proposition: Tanpa ribet, Langsung pakai, Tingkatkan omzet.

### 10.8 Framer/Implementation Notes
1. Gunakan stack/auto-layout dan component variants untuk konsistensi.
2. Terapkan breakpoint desktop/tablet/mobile sejak awal.
3. Mockup harus menggunakan aset UI real product (bukan placeholder kosong) sebelum launch.
4. Optimalkan aset visual menggunakan format terkompresi agar cepat diakses mobile.

## 11. Arsitektur Produk Tingkat Tinggi
1. Frontend customer web (QR menu ordering).
2. Frontend admin dashboard (order, kitchen, payment, inventory).
3. Backend API + web app multi-tenant.
4. Realtime channel untuk status order.
5. Payment gateway integration layer.
6. Printing service bridge untuk receipt.
7. AI orchestration layer (prompting, tool routing, policy guard, audit logging).
8. Tenant-aware analytics/query service untuk supply data ke AI assistant.

## 12. Data Entities Utama
1. User (owner/operator, satu user = satu tenant SaaS)
2. Branch (multi-location per user)
3. Role & Permission (role-based authorization)
4. DiningTable (table per branch)
5. QrCode (QR per table)
6. MenuCategory
7. MenuItem
8. InventoryItem
9. Order
10. OrderItem
11. OrderStatusLog (audit trail untuk status transitions)
12. Payment
13. PromoVoucher
14. TaxServiceChargeConfiguration
15. Receipt
16. AuditLog
17. AssistantConversation
18. AssistantMessage
19. AssistantActionLog
20. InsightSnapshot

## 13. KPI dan Success Metrics
KPI operasional:
1. Median waktu order submit ke accepted.
2. Median waktu accepted ke ready.
3. Jumlah order per jam peak.
4. Error rate order (cancel karena salah input).

KPI bisnis:
1. Monthly Active Tenants.
2. Gross Transaction Value (GTV).
3. Take rate SaaS (jika ada fee per transaksi).
4. Monthly churn rate.

KPI experience:
1. Checkout success rate.
2. Payment success rate.
3. Customer satisfaction score ringan (post-order).

## 14. Rencana Release
### Phase 1 (MVP)
1. Multi-tenant core.
2. QR menu ordering guest checkout.
3. Order and kitchen workflow.
4. Manual payment + online gateway basic.
5. Table, tax/service, receipt, promo, inventory basic.
6. AI assistant beta (read-only insight + rekomendasi tanpa auto-eksekusi).

### Phase 2
1. Multi-branch advanced analytics.
2. Loyalty and CRM.
3. Advanced promotion engine.
4. AI action mode (dengan approval flow owner/admin).

## 15. Risiko Utama dan Mitigasi
1. Risiko: Internet restoran tidak stabil.
   Mitigasi: optimize payload, caching, retry strategy, graceful fallback state.

2. Risiko: Kompleksitas operasional kitchen berbeda tiap restoran.
   Mitigasi: workflow status configurable per tenant pada iterasi berikutnya.

3. Risiko: Integrasi payment gateway menambah edge cases.
   Mitigasi: idempotency key, webhook verification, reconciliation job.

4. Risiko: Tenant data leakage.
   Mitigasi: strict tenant scoping, policy checks, automated tests for isolation.

5. Risiko: Rekomendasi AI tidak akurat/hallucination.
   Mitigasi: batasi AI pada data terstruktur internal, tampilkan sumber ringkas, dan wajibkan approval manusia untuk action.

## 16. Acceptance Criteria MVP (High-Level)
1. Customer dapat scan QR dan submit order tanpa login pada perangkat mobile.
2. Order muncul real-time pada dashboard admin dan kitchen.
3. Admin dapat mengubah status order sampai completed.
4. Pembayaran dapat diproses minimal dengan alur manual dan satu gateway online.
5. Receipt dapat dicetak setelah pembayaran sukses.
6. Sistem mendukung lebih dari satu tenant dengan data terisolasi.
7. Seluruh flow utama berjalan dalam Bahasa Indonesia dan format IDR.

## 17. Kebutuhan Integrasi
1. Payment gateway: Midtrans atau Xendit.
2. Channel notifikasi internal untuk real-time update status.
3. Printer receipt (network atau USB bridge sesuai perangkat tenant).

## 18. Catatan Implementasi Teknis
1. Gunakan pendekatan tenant-aware di seluruh query dan authorization.
2. Pisahkan domain customer ordering dan admin operations untuk menjaga skalabilitas.
3. Siapkan event-driven flow untuk status order dan pembayaran.
4. Gunakan test otomatis untuk skenario kritikal: order flow, payment flow, tenant isolation.
5. Manfaatkan Laravel Boost MCP saat implementasi untuk guidance Laravel terbaru.
6. Untuk AI assistant, gunakan arsitektur tool-based dengan guard tenant di setiap tool call (bukan akses data bebas berbasis prompt saja).
7. Tetapkan daftar action yang boleh dieksekusi AI secara eksplisit (allowlist) dengan approval step per role.

## 19. Open Product Decisions (Optional for Sprint Planning)
1. Model pricing SaaS: per outlet, per user, atau per transaksi.
2. SLA support untuk tenant enterprise.
3. Kebutuhan hardware POS specific per segmen tenant.

---
PRD ini siap dijadikan baseline discovery ke desain UX dan breakdown engineering sprint.