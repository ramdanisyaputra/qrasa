<?php

use App\Http\Controllers\Branches\BranchController;
use App\Http\Controllers\DiningTables\DiningTableController;
use App\Http\Controllers\Kitchen\KitchenBoardController;
use App\Http\Controllers\Menu\MenuController;
use App\Http\Controllers\Orders\OrderController;
use App\Http\Controllers\OwnerAssistantController;
use App\Http\Controllers\Payments\PaymentController;
use App\Http\Controllers\Promos\PromoController;
use App\Http\Controllers\Qr\QrOrderingController;
use App\Http\Controllers\Teams\TeamInvitationController;
use App\Http\Middleware\EnsureTeamMembership;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;

Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('home');

Route::get('qr/{dining_table:qr_token}', [QrOrderingController::class, 'showMenu'])->name('qr-menu.show');
Route::post('qr/{dining_table:qr_token}/orders', [QrOrderingController::class, 'store'])->name('qr-orders.store');
Route::get('qr/{dining_table:qr_token}/orders/{order}', [QrOrderingController::class, 'showOrder'])->name('qr-orders.show');

Route::prefix('{current_team}')
    ->middleware(['auth', 'verified', EnsureTeamMembership::class])
    ->group(function () {
        Route::inertia('dashboard', 'dashboard')->name('dashboard');
        Route::post('assistant', OwnerAssistantController::class)->name('assistant.ask');

        Route::get('branches', [BranchController::class, 'index'])->name('branches.index');
        Route::get('dining-tables', [DiningTableController::class, 'index'])->name('dining-tables.index');
        Route::get('menu', [MenuController::class, 'index'])->name('menu.index');
        Route::get('orders', [OrderController::class, 'index'])->name('orders.index');
        Route::patch('orders/{order}/status', [OrderController::class, 'updateStatus'])->name('orders.update-status');
        Route::get('kitchen', [KitchenBoardController::class, 'index'])->name('kitchen.index');
        Route::patch('kitchen/{order}/status', [KitchenBoardController::class, 'updateStatus'])->name('kitchen.update-status');
        Route::get('payments', [PaymentController::class, 'index'])->name('payments.index');
        Route::post('payments', [PaymentController::class, 'store'])->name('payments.store');
        Route::get('promos', [PromoController::class, 'index'])->name('promos.index');

        Route::middleware(EnsureTeamMembership::class.':admin')->group(function () {
            Route::post('branches', [BranchController::class, 'store'])->name('branches.store');
            Route::patch('branches/{branch}', [BranchController::class, 'update'])->name('branches.update');
            Route::delete('branches/{branch}', [BranchController::class, 'destroy'])->name('branches.destroy');

            Route::post('dining-tables', [DiningTableController::class, 'store'])->name('dining-tables.store');
            Route::patch('dining-tables/{dining_table}', [DiningTableController::class, 'update'])->name('dining-tables.update');
            Route::delete('dining-tables/{dining_table}', [DiningTableController::class, 'destroy'])->name('dining-tables.destroy');

            Route::post('menu/categories', [MenuController::class, 'storeCategory'])->name('menu-categories.store');
            Route::patch('menu/categories/{menu_category}', [MenuController::class, 'updateCategory'])->name('menu-categories.update');
            Route::delete('menu/categories/{menu_category}', [MenuController::class, 'destroyCategory'])->name('menu-categories.destroy');

            Route::post('menu/items', [MenuController::class, 'storeItem'])->name('menu-items.store');
            Route::patch('menu/items/{menu_item}', [MenuController::class, 'updateItem'])->name('menu-items.update');
            Route::delete('menu/items/{menu_item}', [MenuController::class, 'destroyItem'])->name('menu-items.destroy');

            Route::get('promos', [PromoController::class, 'index'])->name('promos.index');
            Route::post('promos', [PromoController::class, 'store'])->name('promos.store');
            Route::patch('promos/{promo}', [PromoController::class, 'update'])->name('promos.update');
            Route::delete('promos/{promo}', [PromoController::class, 'destroy'])->name('promos.destroy');
        });
    });

Route::middleware(['auth'])->group(function () {
    Route::get('invitations/{invitation}/accept', [TeamInvitationController::class, 'accept'])->name('invitations.accept');
});

require __DIR__.'/settings.php';
