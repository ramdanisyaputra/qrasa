import type { CSSProperties } from 'react';
import {
    defaultBranchBranding,
    normalizeBranchBranding,
} from '@/lib/brand-theme';
import type { AppLanguage, BranchBranding } from '@/types';

type GuestTranslationKey =
    | 'common.name'
    | 'common.phone'
    | 'common.table'
    | 'cart.activePromo'
    | 'cart.backToMenu'
    | 'cart.bonus'
    | 'cart.customerName'
    | 'cart.delete'
    | 'cart.empty'
    | 'cart.estimatedTotal'
    | 'cart.manualPromoNote'
    | 'cart.orderNotes'
    | 'cart.phone'
    | 'cart.promoAutomaticallyActive'
    | 'cart.promoCode'
    | 'cart.promoCodeHelp'
    | 'cart.promoDiscount'
    | 'cart.required'
    | 'cart.save'
    | 'cart.selectedItems'
    | 'cart.sendOrder'
    | 'cart.sendingOrder'
    | 'cart.serviceCharge'
    | 'cart.subtotal'
    | 'cart.tax'
    | 'confirm.cancel'
    | 'confirm.text'
    | 'confirm.title'
    | 'confirm.yes'
    | 'menu.add'
    | 'menu.addToCart'
    | 'menu.all'
    | 'menu.close'
    | 'menu.empty'
    | 'menu.itemNotes'
    | 'menu.itemNotesPlaceholder'
    | 'menu.inCart'
    | 'menu.manageCart'
    | 'menu.noImage'
    | 'menu.noMatch'
    | 'menu.ordering'
    | 'menu.search'
    | 'menu.searchPlaceholder'
    | 'menu.startOrder'
    | 'menu.variants'
    | 'menu.welcome'
    | 'menu.welcomeDescription'
    | 'menu.welcomeError'
    | 'menu.yourCart'
    | 'status.appliedPromo'
    | 'status.branch'
    | 'status.orderAgain'
    | 'status.orderDetails'
    | 'status.orderNotes'
    | 'status.orderSent'
    | 'status.payAtCashier'
    | 'status.progress'
    | 'status.serviceCharge'
    | 'status.subtotal'
    | 'status.tax'
    | 'status.total'
    | 'status.updatedBy'
    | 'status.wantAddMore';

const guestTranslations: Record<
    AppLanguage,
    Record<GuestTranslationKey, string>
> = {
    en: {
        'common.name': 'Name',
        'common.phone': 'Phone number',
        'common.table': 'Table',
        'cart.activePromo': 'Active promo',
        'cart.backToMenu': 'Back to Menu',
        'cart.bonus': 'Bonus',
        'cart.customerName': 'Customer name',
        'cart.delete': 'Delete',
        'cart.empty':
            'Your cart is still empty. Add menu items from the menu page first.',
        'cart.estimatedTotal': 'Estimated total',
        'cart.manualPromoNote':
            'Manual promo codes are validated when the order is sent.',
        'cart.orderNotes': 'Order notes',
        'cart.phone': 'Phone number',
        'cart.promoAutomaticallyActive': 'Promo automatically active',
        'cart.promoCode': 'Promo code (optional)',
        'cart.promoCodeHelp':
            'If entered, this promo code is prioritized. If left empty, the best matching automatic promo will be used.',
        'cart.promoDiscount': 'Automatic promo discount',
        'cart.required': 'Required',
        'cart.save': 'Save',
        'cart.selectedItems': 'selected items',
        'cart.sendOrder': 'Send Order',
        'cart.sendingOrder': 'Sending order...',
        'cart.serviceCharge': 'Service charge',
        'cart.subtotal': 'Subtotal',
        'cart.tax': 'Tax',
        'confirm.cancel': 'Not yet',
        'confirm.text':
            'Make sure the item quantities and notes are correct before sending.',
        'confirm.title': 'Is the order correct?',
        'confirm.yes': 'Yes, send order',
        'menu.add': 'Add',
        'menu.addToCart': 'Add to Cart',
        'menu.all': 'All',
        'menu.close': 'Close',
        'menu.empty': 'Menu is not available for this table yet.',
        'menu.itemNotes': 'Item notes',
        'menu.itemNotesPlaceholder': 'Example: no scallions',
        'menu.inCart': 'in cart',
        'menu.manageCart': 'Manage Cart',
        'menu.noImage': 'No Image',
        'menu.noMatch': 'No menu items match this filter.',
        'menu.ordering': 'QR Ordering',
        'menu.search': 'Search menu',
        'menu.searchPlaceholder':
            'Search menu name, category, or description...',
        'menu.startOrder': 'Start Order',
        'menu.variants': 'variants',
        'menu.welcome': 'Welcome',
        'menu.welcomeDescription':
            'Enter your name and phone number so the cashier can identify your order.',
        'menu.welcomeError':
            'Name and phone number are required before starting an order.',
        'menu.yourCart': 'Your cart',
        'status.appliedPromo': 'Applied promo',
        'status.branch': 'Branch',
        'status.orderAgain': 'Order Again',
        'status.orderDetails': 'Order Details',
        'status.orderNotes': 'Order notes',
        'status.orderSent': 'Order Sent',
        'status.payAtCashier':
            'Pay at the cashier after the order is complete or when staff requests payment.',
        'status.progress': 'Status Progress',
        'status.serviceCharge': 'Service charge',
        'status.subtotal': 'Subtotal',
        'status.tax': 'Tax',
        'status.total': 'Total',
        'status.updatedBy': 'Updated by',
        'status.wantAddMore':
            'Want to add another order at this table? New orders will be added for the same table.',
    },
    id: {
        'common.name': 'Nama',
        'common.phone': 'Nomor telepon',
        'common.table': 'Meja',
        'cart.activePromo': 'Promo aktif',
        'cart.backToMenu': 'Kembali ke Menu',
        'cart.bonus': 'Bonus',
        'cart.customerName': 'Nama pelanggan',
        'cart.delete': 'Hapus',
        'cart.empty':
            'Keranjang masih kosong. Tambahkan menu dari halaman menu terlebih dahulu.',
        'cart.estimatedTotal': 'Estimasi total',
        'cart.manualPromoNote':
            'Kode promo manual akan divalidasi saat pesanan dikirim.',
        'cart.orderNotes': 'Catatan pesanan',
        'cart.phone': 'Nomor telepon',
        'cart.promoAutomaticallyActive': 'Promo otomatis aktif',
        'cart.promoCode': 'Kode promo (opsional)',
        'cart.promoCodeHelp':
            'Jika diisi, kode promo ini diprioritaskan. Jika kosong, promo otomatis terbaik akan digunakan.',
        'cart.promoDiscount': 'Diskon promo otomatis',
        'cart.required': 'Wajib diisi',
        'cart.save': 'Hemat',
        'cart.selectedItems': 'item dipilih',
        'cart.sendOrder': 'Kirim Pesanan',
        'cart.sendingOrder': 'Mengirim pesanan...',
        'cart.serviceCharge': 'Biaya layanan',
        'cart.subtotal': 'Subtotal',
        'cart.tax': 'Pajak',
        'confirm.cancel': 'Belum',
        'confirm.text':
            'Pastikan jumlah item dan catatan sudah benar sebelum dikirim.',
        'confirm.title': 'Pesanan sudah benar?',
        'confirm.yes': 'Ya, kirim pesanan',
        'menu.add': 'Tambah',
        'menu.addToCart': 'Tambah ke Keranjang',
        'menu.all': 'Semua',
        'menu.close': 'Tutup',
        'menu.empty': 'Menu belum tersedia untuk meja ini.',
        'menu.itemNotes': 'Catatan item',
        'menu.itemNotesPlaceholder': 'Contoh: tanpa daun bawang',
        'menu.inCart': 'di keranjang',
        'menu.manageCart': 'Kelola Keranjang',
        'menu.noImage': 'Tidak Ada Gambar',
        'menu.noMatch': 'Tidak ada menu yang cocok dengan filter ini.',
        'menu.ordering': 'Pemesanan QR',
        'menu.search': 'Cari menu',
        'menu.searchPlaceholder': 'Cari nama menu, kategori, atau deskripsi...',
        'menu.startOrder': 'Mulai Pesan',
        'menu.variants': 'varian',
        'menu.welcome': 'Selamat datang',
        'menu.welcomeDescription':
            'Masukkan nama dan nomor telepon agar kasir bisa mengenali pesanan Anda.',
        'menu.welcomeError':
            'Nama dan nomor telepon wajib diisi sebelum mulai memesan.',
        'menu.yourCart': 'Keranjang Anda',
        'status.appliedPromo': 'Promo terpakai',
        'status.branch': 'Cabang',
        'status.orderAgain': 'Pesan Lagi',
        'status.orderDetails': 'Detail Pesanan',
        'status.orderNotes': 'Catatan pesanan',
        'status.orderSent': 'Pesanan Terkirim',
        'status.payAtCashier':
            'Bayar di kasir setelah pesanan selesai atau saat diminta staf.',
        'status.progress': 'Progres Status',
        'status.serviceCharge': 'Biaya layanan',
        'status.subtotal': 'Subtotal',
        'status.tax': 'Pajak',
        'status.total': 'Total',
        'status.updatedBy': 'Diperbarui oleh',
        'status.wantAddMore':
            'Mau tambah pesanan di meja ini? Pesanan baru akan masuk untuk meja yang sama.',
    },
};

export const normalizeGuestBranding = (
    branding?: Partial<BranchBranding> | null,
): BranchBranding => normalizeBranchBranding(branding);

export const guestText = (
    branding: BranchBranding,
    key: GuestTranslationKey,
): string =>
    guestTranslations[branding.guest_language][key] ??
    guestTranslations.en[key];

export const guestHeroStyle = (branding: BranchBranding): CSSProperties => ({
    backgroundColor: branding.primary_color,
    borderColor: branding.primary_color ?? defaultBranchBranding.primary_color,
});

export const guestPrimaryButtonStyle = (
    branding: BranchBranding,
): CSSProperties => ({
    backgroundColor: branding.primary_color,
});

export const guestBrandTextStyle = (
    branding: BranchBranding,
): CSSProperties => ({
    color: branding.primary_color,
});

export const guestBrandBorderStyle = (): CSSProperties => ({
    borderColor: 'var(--qrasa-brand-border)',
});
