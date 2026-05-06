<?php

namespace App\Enums;

enum OrderSource: string
{
    case QrMenu = 'qr_menu';
    case Manual = 'manual';
    case TakeAway = 'takeaway';
    case Gojek = 'gojek';
    case Grab = 'grab';

    /**
     * Get a user-facing label for the order source.
     */
    public function label(): string
    {
        return (string) __('ui.order_source.'.$this->value);
    }
}
