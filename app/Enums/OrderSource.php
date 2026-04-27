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
        return match ($this) {
            self::QrMenu => 'QR Menu',
            self::Manual => 'Makan di Tempat',
            self::TakeAway => 'Take Away',
            self::Gojek => 'Gojek',
            self::Grab => 'Grab',
        };
    }
}
