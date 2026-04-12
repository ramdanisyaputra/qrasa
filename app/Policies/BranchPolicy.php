<?php

namespace App\Policies;

use App\Models\Branch;
use App\Models\User;

class BranchPolicy
{
    /**
     * Determine whether the user owns or is a member of the branch.
     */
    private function isAuthorized(User $user, Branch $branch): bool
    {
        // Owner has full access
        if ($branch->user_id === $user->id) {
            return true;
        }

        // Member has access
        return $branch->members()->where('user_id', $user->id)->exists();
    }

    /**
     * Determine whether the user owns the branch.
     */
    private function isOwner(User $user, Branch $branch): bool
    {
        return $branch->user_id === $user->id;
    }

    /**
     * Determine whether the user can view the model.
     */
    public function view(User $user, Branch $branch): bool
    {
        return $this->isAuthorized($user, $branch);
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user): bool
    {
        return true; // Any authenticated user can create a branch
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, Branch $branch): bool
    {
        return $this->isOwner($user, $branch);
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, Branch $branch): bool
    {
        return $this->isOwner($user, $branch);
    }

    /**
     * Determine whether the user can manage members.
     */
    public function manageMembers(User $user, Branch $branch): bool
    {
        return $this->isOwner($user, $branch);
    }
}
