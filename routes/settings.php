<?php

use App\Http\Controllers\Branches\BranchMemberController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Controllers\Settings\TaxServiceChargeController;
use App\Models\Branch;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::post('settings/branches/{branch}/members', [BranchMemberController::class, 'store'])->name('branches.members.store');
    Route::delete('settings/branches/{branch}/members/{membership}', [BranchMemberController::class, 'destroy'])->name('branches.members.destroy');

    Route::get('tax-service-charge', [TaxServiceChargeController::class, 'index'])->name('tax-service-charge.index');
    Route::patch('tax-service-charge/{branch:slug}', [TaxServiceChargeController::class, 'update'])->name('tax-service-charge.update');

    Route::get('{branch:slug}/settings/tax-service-charge', function (Branch $branch) {
        return to_route('tax-service-charge.index', ['branch' => $branch->slug]);
    });
});
