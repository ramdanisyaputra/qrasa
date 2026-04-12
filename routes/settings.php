<?php

use App\Http\Controllers\Branches\BranchMemberController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Controllers\Settings\TaxServiceChargeController;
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

    Route::prefix('{branch:slug}')
        ->group(function () {
            Route::get('settings/tax-service-charge', [TaxServiceChargeController::class, 'index'])->name('tax-service-charge.index');
            Route::patch('settings/tax-service-charge', [TaxServiceChargeController::class, 'update'])->name('tax-service-charge.update');
        });
});
