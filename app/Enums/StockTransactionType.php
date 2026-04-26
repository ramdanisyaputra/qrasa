<?php

namespace App\Enums;

enum StockTransactionType: string
{
    case PurchaseIn = 'purchase_in';
    case OrderDeduction = 'order_deduction';
    case ManualAdjust = 'manual_adjustment';
    case Waste = 'waste';
    case StockOpname = 'stock_opname';
    case TransferIn = 'transfer_in';
    case TransferOut = 'transfer_out';

    /**
     * Get a user-facing label for the transaction type.
     */
    public function label(): string
    {
        return match ($this) {
            self::PurchaseIn => 'Barang Masuk',
            self::OrderDeduction => 'Pengurangan Order',
            self::ManualAdjust => 'Penyesuaian Manual',
            self::Waste => 'Waste',
            self::StockOpname => 'Stock Opname',
            self::TransferIn => 'Transfer Masuk',
            self::TransferOut => 'Transfer Keluar',
        };
    }
}
