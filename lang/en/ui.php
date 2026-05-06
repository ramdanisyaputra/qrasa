<?php

return [
    'order_status' => [
        'new' => 'New',
        'confirmed' => 'Confirmed',
        'preparing' => 'Preparing',
        'ready' => 'Ready',
        'served' => 'Served',
        'completed' => 'Completed',
        'cancelled' => 'Cancelled',
    ],
    'order_source' => [
        'qr_menu' => 'QR Menu',
        'manual' => 'Dine In',
        'takeaway' => 'Take Away',
        'gojek' => 'Gojek',
        'grab' => 'Grab',
    ],
    'channel' => [
        'qr' => 'QR Menu',
        'cashier' => 'Cashier',
    ],
    'payment_status' => [
        'pending' => 'Pending',
        'paid' => 'Paid',
        'failed' => 'Failed',
        'refunded' => 'Refunded',
    ],
    'payment_method' => [
        'cash' => 'Cash',
        'manual_transfer' => 'Manual Transfer',
        'qris' => 'QRIS',
        'card' => 'Card',
        'ewallet' => 'E-Wallet',
    ],
    'stock_transaction_type' => [
        'purchase_in' => 'Purchase In',
        'order_deduction' => 'Order Deduction',
        'manual_adjustment' => 'Manual Adjustment',
        'waste' => 'Waste',
        'stock_opname' => 'Stock Opname',
        'transfer_in' => 'Transfer In',
        'transfer_out' => 'Transfer Out',
    ],
    'stock_reset_frequency' => [
        'daily' => 'Daily',
        'weekly' => 'Weekly',
        'monthly' => 'Monthly',
    ],
    'promo_campaign_type' => [
        'voucher' => 'Manual Voucher',
        'bundle_price' => 'Bundle / Combo',
        'buy_x_get_y' => 'Buy X Get Y',
        'repeat_visit' => 'Repeat Order',
    ],
    'kitchen_section' => [
        'needs_confirmation' => 'Needs Confirmation',
        'preparing' => 'Preparing',
        'ready' => 'Ready to Serve',
    ],
    'tax_service' => [
        'tax_percent' => 'Tax :rate%',
        'tax_fixed' => 'Fixed tax :amount',
        'tax_inactive' => 'Tax inactive',
        'service_percent' => 'Service :rate%',
        'service_fixed' => 'Fixed service charge :amount',
        'service_inactive' => 'Service charge inactive',
    ],
];
