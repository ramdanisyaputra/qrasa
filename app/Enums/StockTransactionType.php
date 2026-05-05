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
            self::PurchaseIn => 'Purchase In',
            self::OrderDeduction => 'Order Deduction',
            self::ManualAdjust => 'Manual Adjustment',
            self::Waste => 'Waste',
            self::StockOpname => 'Stock Opname',
            self::TransferIn => 'Transfer In',
            self::TransferOut => 'Transfer Out',
        };
    }
}
