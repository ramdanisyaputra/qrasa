<?php

namespace App\Listeners;

use App\Events\LowStockDetected;
use App\Models\BranchMembership;
use App\Models\Ingredient;
use App\Models\User;
use App\Notifications\LowStockAlertNotification;
use Illuminate\Support\Facades\Notification;

class SendLowStockAlert
{
    /**
     * Send a database notification to the owner and authorized branch members.
     */
    public function handle(LowStockDetected $event): void
    {
        /** @var Ingredient $ingredient */
        $ingredient = $event->ingredient->loadMissing('branch.owner');
        $branch = $ingredient->branch;

        if ($branch === null) {
            return;
        }

        $memberIds = BranchMembership::query()
            ->where('branch_id', $branch->id)
            ->pluck('user_id');

        $recipients = User::query()
            ->where(function ($query) use ($branch, $memberIds): void {
                $query->where('id', $branch->user_id)
                    ->orWhereIn('id', $memberIds);
            })
            ->get()
            ->filter(fn (User $user): bool => $user->id === (int) $branch->user_id
                || $user->hasBranchPermission((int) $branch->id, 'manage-supply-chain'))
            ->unique('id')
            ->values();

        if ($recipients->isEmpty()) {
            return;
        }

        Notification::send($recipients, new LowStockAlertNotification($ingredient));
    }
}
