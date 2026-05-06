<?php

namespace App\Enums;

enum StockResetFrequency: string
{
    case Daily = 'daily';
    case Weekly = 'weekly';
    case Monthly = 'monthly';

    /**
     * Get a user-friendly label for reset frequency.
     */
    public function label(): string
    {
        return (string) __('ui.stock_reset_frequency.'.$this->value);
    }

    /**
     * Get all reset frequency values.
     *
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $frequency): string => $frequency->value, self::cases());
    }
}
