<?php

namespace App\Models;

use App\Enums\BranchRole;
use Database\Factories\BranchMembershipFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

#[Fillable(['branch_id', 'team_id', 'user_id', 'role'])]
class BranchMembership extends Pivot
{
    /** @use HasFactory<BranchMembershipFactory> */
    use HasFactory;

    protected $table = 'branch_members';

    public $incrementing = true;

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    protected function casts(): array
    {
        return [
            'role' => BranchRole::class,
        ];
    }
}
