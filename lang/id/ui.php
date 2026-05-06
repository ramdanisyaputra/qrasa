<?php

return [
    'order_status' => [
        'new' => 'Baru',
        'confirmed' => 'Dikonfirmasi',
        'preparing' => 'Sedang Disiapkan',
        'ready' => 'Siap Diantar',
        'served' => 'Sudah Diantar',
        'completed' => 'Selesai',
        'cancelled' => 'Dibatalkan',
    ],
    'order_source' => [
        'qr_menu' => 'Menu QR',
        'manual' => 'Makan di Tempat',
        'takeaway' => 'Bawa Pulang',
        'gojek' => 'Gojek',
        'grab' => 'Grab',
    ],
    'channel' => [
        'qr' => 'Menu QR',
        'cashier' => 'Kasir',
    ],
    'payment_status' => [
        'pending' => 'Menunggu',
        'paid' => 'Dibayar',
        'failed' => 'Gagal',
        'refunded' => 'Dikembalikan',
    ],
    'payment_method' => [
        'cash' => 'Tunai',
        'manual_transfer' => 'Transfer Manual',
        'qris' => 'QRIS',
        'card' => 'Kartu',
        'ewallet' => 'E-Wallet',
    ],
    'stock_transaction_type' => [
        'purchase_in' => 'Pembelian Masuk',
        'order_deduction' => 'Pemotongan Pesanan',
        'manual_adjustment' => 'Penyesuaian Manual',
        'waste' => 'Terbuang',
        'stock_opname' => 'Stok Opname',
        'transfer_in' => 'Transfer Masuk',
        'transfer_out' => 'Transfer Keluar',
    ],
    'stock_reset_frequency' => [
        'daily' => 'Harian',
        'weekly' => 'Mingguan',
        'monthly' => 'Bulanan',
    ],
    'promo_campaign_type' => [
        'voucher' => 'Voucher Manual',
        'bundle_price' => 'Paket / Kombo',
        'buy_x_get_y' => 'Beli X Gratis Y',
        'repeat_visit' => 'Pesanan Berulang',
    ],
    'kitchen_section' => [
        'needs_confirmation' => 'Perlu Konfirmasi',
        'preparing' => 'Sedang Disiapkan',
        'ready' => 'Siap Diantar',
    ],
    'tax_service' => [
        'tax_percent' => 'Pajak :rate%',
        'tax_fixed' => 'Pajak tetap :amount',
        'tax_inactive' => 'Pajak nonaktif',
        'service_percent' => 'Layanan :rate%',
        'service_fixed' => 'Biaya layanan tetap :amount',
        'service_inactive' => 'Biaya layanan nonaktif',
    ],
];
