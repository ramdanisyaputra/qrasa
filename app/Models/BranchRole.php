<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Permission\Models\Permission;

#[Fillable([
    'branch_id',
    'name',
    'description',
])]
class BranchRole extends Model
{
    use HasFactory;

    /**
     * Get the branch this role belongs to.
     *
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * Get all permissions for this role.
     *
     * @return BelongsToMany<Permission, $this>
     */
    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'branch_role_permissions', 'branch_role_id', 'permission_id')
            ->withTimestamps();
    }

    /**
     * Get all branch memberships assigned to this role.
     *
     * @return HasMany<BranchMembership, $this>
     */
    public function memberships(): HasMany
    {
        return $this->hasMany(BranchMembership::class, 'branch_role_id');
    }
}
