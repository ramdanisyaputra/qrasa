<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Spatie\Permission\Models\Permission;

class BranchMembership extends Pivot
{
    /** @use HasFactory */
    use HasFactory;

    protected $table = 'branch_members';

    protected $fillable = [
        'branch_id',
        'user_id',
        'branch_role_id',
    ];

    public $incrementing = true;

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the role assigned to this member in a branch.
     *
     * @return BelongsTo<BranchRole, $this>
     */
    public function role(): BelongsTo
    {
        return $this->belongsTo(BranchRole::class, 'branch_role_id');
    }

    /**
     * Get additional permissions assigned directly to this member.
     *
     * @return BelongsToMany<Permission, $this>
     */
    public function extraPermissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'branch_member_permissions', 'branch_member_id', 'permission_id')
            ->withTimestamps();
    }
}
