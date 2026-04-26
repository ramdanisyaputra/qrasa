<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Spatie\Permission\Traits\HasRoles;

#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    /**
     * Get all branches owned by the user.
     *
     * @return HasMany<Branch, $this>
     */
    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class);
    }

    /**
     * Get all branches the user is a member of.
     *
     * @return BelongsToMany<Branch, $this>
     */
    public function workingBranches(): BelongsToMany
    {
        return $this->belongsToMany(Branch::class, 'branch_members')
            ->withTimestamps();
    }

    /**
     * Get all branches the user has access to (owned + member).
     */
    public function allAccessibleBranches()
    {
        return $this->accessibleBranchesQuery()->get();
    }

    /**
     * Build the base query for branches accessible to the user.
     *
     * @return Builder<Branch>
     */
    public function accessibleBranchesQuery(): Builder
    {
        if ($this->hasRole('owner')) {
            return Branch::query();
        }

        return Branch::query()
            ->where(function (Builder $query): void {
                $query->where('user_id', $this->id)
                    ->orWhereHas('members', fn ($memberQuery) => $memberQuery->where('user_id', $this->id));
            });
    }

    /**
     * Determine whether user can access branch management feature in at least one branch.
     */
    public function canManageAnyBranch(): bool
    {
        return $this->hasAnyBranchPermissionIn(
            $this->allAccessibleBranches()->pluck('id')->toArray(),
            'manage-branches',
        );
    }

    /**
     * Determine whether user has a specific permission inside a branch.
     */
    public function hasBranchPermission(Branch|int $branch, string $permissionName): bool
    {
        return $this->hasAnyBranchPermission($branch, [$permissionName]);
    }

    /**
     * Determine whether user has any of the given permissions inside a branch.
     *
     * @param  array<int, string>  $permissionNames
     */
    public function hasAnyBranchPermission(Branch|int $branch, array $permissionNames): bool
    {
        if ($this->hasRole('owner')) {
            return true;
        }

        $branchId = $branch instanceof Branch ? $branch->id : (int) $branch;
        $branchOwnerId = $branch instanceof Branch
            ? (int) ($branch->getAttribute('user_id')
                ?? Branch::query()->whereKey($branchId)->value('user_id'))
            : (int) Branch::query()->whereKey($branchId)->value('user_id');

        if ($branchOwnerId === $this->id) {
            return true;
        }

        return BranchMembership::query()
            ->where('user_id', $this->id)
            ->where('branch_id', $branchId)
            ->where(function ($query) use ($permissionNames) {
                $query->whereHas('role.permissions', fn ($permissionQuery) => $permissionQuery->whereIn('name', $permissionNames))
                    ->orWhereHas('extraPermissions', fn ($permissionQuery) => $permissionQuery->whereIn('name', $permissionNames));
            })
            ->exists();
    }

    /**
     * Determine whether user has any of the given permissions in at least one branch.
     *
     * @param  array<int, int>  $branchIds
     * @param  string|array<int, string>  $permissionNames
     */
    public function hasAnyBranchPermissionIn(array $branchIds, string|array $permissionNames): bool
    {
        if ($this->hasRole('owner')) {
            return true;
        }

        if ($branchIds === []) {
            return false;
        }

        $permissions = is_array($permissionNames) ? $permissionNames : [$permissionNames];

        if (Branch::query()->whereIn('id', $branchIds)->where('user_id', $this->id)->exists()) {
            return true;
        }

        return BranchMembership::query()
            ->where('user_id', $this->id)
            ->whereIn('branch_id', $branchIds)
            ->where(function ($query) use ($permissions) {
                $query->whereHas('role.permissions', fn ($permissionQuery) => $permissionQuery->whereIn('name', $permissions))
                    ->orWhereHas('extraPermissions', fn ($permissionQuery) => $permissionQuery->whereIn('name', $permissions));
            })
            ->exists();
    }
}
