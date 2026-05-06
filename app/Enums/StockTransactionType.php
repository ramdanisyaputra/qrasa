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
        return (string) __('ui.stock_transaction_type.'.$this->value);
    }
}
