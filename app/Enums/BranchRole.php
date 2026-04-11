<?php

namespace App\Enums;

enum BranchRole: string
{
    case Manager = 'manager';
    case Cashier = 'cashier';
    case Kitchen = 'kitchen';
    case Server = 'server';

    public function label(): string
    {
        return match ($this) {
            self::Manager => 'Manager',
            self::Cashier => 'Cashier',
            self::Kitchen => 'Kitchen',
            self::Server => 'Server',
        };
    }

    public function level(): int
    {
        return match ($this) {
            self::Manager => 4,
            self::Cashier => 3,
            self::Kitchen => 2,
            self::Server => 1,
        };
    }

    public function isAtLeast(BranchRole $role): bool
    {
        return $this->level() >= $role->level();
    }

    /**
     * @return array<array{value: string, label: string}>
     */
    public static function assignable(): array
    {
        return collect(self::cases())
            ->map(fn (self $role) => [
                'value' => $role->value,
                'label' => $role->label(),
            ])
            ->values()
            ->toArray();
    }
}
