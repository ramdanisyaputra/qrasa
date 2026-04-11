<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaxServiceChargeConfiguration extends Model
{
    use HasFactory;

    protected $fillable = [
        'branch_id',
        'team_id',
        'tax_type',
        'tax_rate',
        'service_charge_type',
        'service_charge_rate',
        'is_tax_active',
        'is_service_charge_active',
    ];

    protected $casts = [
        'tax_rate' => 'decimal:2',
        'service_charge_rate' => 'decimal:2',
        'is_tax_active' => 'boolean',
        'is_service_charge_active' => 'boolean',
    ];

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    /**
     * Calculate tax amount based on subtotal.
     */
    public function calculateTax(decimal|float $subtotal): float|string
    {
        if (! $this->is_tax_active) {
            return 0;
        }

        if ($this->tax_type === 'percent') {
            return $subtotal * ($this->tax_rate / 100);
        }

        return $this->tax_rate;
    }

    /**
     * Calculate service charge based on subtotal.
     */
    public function calculateServiceCharge(decimal|float $subtotal): float|string
    {
        if (! $this->is_service_charge_active) {
            return 0;
        }

        if ($this->service_charge_type === 'percent') {
            return $subtotal * ($this->service_charge_rate / 100);
        }

        return $this->service_charge_rate;
    }
}
