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
3. Multi-tenant architecture dari hari pertama (setiap restoran adalah tenant terisolasi).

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

## 9. Kebutuhan Non-Fungsional
NFR-001: Waktu load halaman menu QR <= 2.5 detik pada koneksi 4G normal.  
NFR-002: Dashboard order harus near real-time (target update <= 3 detik).  
NFR-003: Data tenant wajib terisolasi dan aman.  
NFR-004: Standar keamanan minimum: CSRF protection, rate limit, input validation, audit log.  
NFR-005: Availability target MVP >= 99.5%.  
NFR-006: UI mobile-first untuk customer ordering.

## 10. UI/UX Direction
Tema visual wajib: red and white, elegant.

Prinsip desain:
1. Dominan putih untuk ruang baca yang bersih.
2. Merah sebagai aksen premium untuk CTA, status penting, dan branding.
3. Kontras tinggi untuk keterbacaan di kondisi restoran yang ramai.
4. Tipografi modern dan rapi, dengan hierarchy yang jelas.
5. Motion halus untuk feedback status order dan aksi pembayaran.

Guideline warna awal:
1. Primary Red: #B11226
2. Deep Red: #7F0B1A
3. Soft White: #F9F9F7
4. Pure White: #FFFFFF
5. Neutral Text: #1F1F1F

## 11. Arsitektur Produk Tingkat Tinggi
1. Frontend customer web (QR menu ordering).
2. Frontend admin dashboard (order, kitchen, payment, inventory).
3. Backend API + web app multi-tenant.
4. Realtime channel untuk status order.
5. Payment gateway integration layer.
6. Printing service bridge untuk receipt.

## 12. Data Entities Utama
1. Tenant
2. Branch
3. User (role-based)
4. Table
5. QrCode
6. MenuCategory
7. MenuItem
8. InventoryItem
9. Order
10. OrderItem
11. Payment
12. PromoVoucher
13. TaxServiceRule
14. Receipt
15. AuditLog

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

### Phase 2
1. Multi-branch advanced analytics.
2. Loyalty and CRM.
3. Advanced promotion engine.

## 15. Risiko Utama dan Mitigasi
1. Risiko: Internet restoran tidak stabil.
   Mitigasi: optimize payload, caching, retry strategy, graceful fallback state.

2. Risiko: Kompleksitas operasional kitchen berbeda tiap restoran.
   Mitigasi: workflow status configurable per tenant pada iterasi berikutnya.

3. Risiko: Integrasi payment gateway menambah edge cases.
   Mitigasi: idempotency key, webhook verification, reconciliation job.

4. Risiko: Tenant data leakage.
   Mitigasi: strict tenant scoping, policy checks, automated tests for isolation.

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

## 19. Open Product Decisions (Optional for Sprint Planning)
1. Model pricing SaaS: per outlet, per user, atau per transaksi.
2. SLA support untuk tenant enterprise.
3. Kebutuhan hardware POS specific per segmen tenant.

---
PRD ini siap dijadikan baseline discovery ke desain UX dan breakdown engineering sprint.