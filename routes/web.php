<?php

use App\Http\Controllers\Branches\BranchController;
use App\Http\Controllers\Branches\BranchPreferenceController;
use App\Http\Controllers\Cashier\CashierOrderController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DiningTables\DiningTableController;
use App\Http\Controllers\Kitchen\KitchenBoardController;
use App\Http\Controllers\Menu\MenuController;
use App\Http\Controllers\Orders\OrderController;
use App\Http\Controllers\OwnerAssistantController;
use App\Http\Controllers\Payments\PaymentController;
use App\Http\Controllers\Promos\PromoController;
use App\Http\Controllers\Qr\QrOrderingController;
use App\Http\Controllers\Reports\ReportController;
use App\Http\Controllers\Roles\BranchRoleController;
use App\Http\Controllers\Roles\RoleController;
use App\Http\Controllers\SupplyChain\IngredientController;
use App\Http\Controllers\SupplyChain\RecipeController;
use App\Http\Controllers\SupplyChain\StockTransactionController;
use App\Http\Controllers\SupplyChain\SupplierController;
use App\Http\Controllers\SupplyChain\SupplyChainReportController;
use App\Http\Controllers\Users\BranchUserController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;

Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('home');

Route::get('qr/{dining_table:qr_token}', [QrOrderingController::class, 'showMenu'])->name('qr-menu.show');
Route::get('qr/{dining_table:qr_token}/cart', [QrOrderingController::class, 'showCart'])->name('qr-cart.show');
Route::post('qr/{dining_table:qr_token}/orders', [QrOrderingController::class, 'store'])->name('qr-orders.store');
Route::get('qr/{dining_table:qr_token}/orders/{order:public_token}', [QrOrderingController::class, 'showOrder'])->name('qr-orders.show');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('assistant/history', [OwnerAssistantController::class, 'history'])->name('assistant.history');
    Route::get('assistant/responses/{requestId}', [OwnerAssistantController::class, 'response'])->name('assistant.response');
    Route::post('assistant', OwnerAssistantController::class)->name('assistant.ask');
    Route::post('branch-preference', BranchPreferenceController::class)->name('branch-preference.update');

    // Branch management
    Route::get('branches', [BranchController::class, 'index'])->name('branches.index');
    Route::post('branches', [BranchController::class, 'store'])->name('branches.store');
    Route::patch('branches/{branch}', [BranchController::class, 'update'])->name('branches.update');
    Route::delete('branches/{branch}', [BranchController::class, 'destroy'])->name('branches.destroy');

    // Branch user management
    Route::get('branches/{branch}/users', [BranchUserController::class, 'index'])->name('branch-users.index');
    Route::post('branches/{branch}/users', [BranchUserController::class, 'store'])->name('branch-users.store');
    Route::patch('branches/{branch}/users/{user}', [BranchUserController::class, 'update'])->name('branch-users.update');
    Route::delete('branches/{branch}/users/{user}', [BranchUserController::class, 'destroy'])->name('branch-users.destroy');

    // Branch role management (scoped inside branch members management)
    Route::post('branches/{branch}/roles', [BranchRoleController::class, 'store'])->name('branch-roles.store');
    Route::patch('branches/{branch}/roles/{branchRole}', [BranchRoleController::class, 'update'])->name('branch-roles.update');
    Route::delete('branches/{branch}/roles/{branchRole}', [BranchRoleController::class, 'destroy'])->name('branch-roles.destroy');

    // Branch operations (filtering by branch through UI)
    Route::get('dining-tables', [DiningTableController::class, 'index'])->name('dining-tables.index');
    Route::post('dining-tables', [DiningTableController::class, 'store'])->name('dining-tables.store');
    Route::patch('dining-tables/{dining_table}', [DiningTableController::class, 'update'])->name('dining-tables.update');
    Route::delete('dining-tables/{dining_table}', [DiningTableController::class, 'destroy'])->name('dining-tables.destroy');

    Route::get('menu', [MenuController::class, 'index'])->name('menu.index');
    Route::post('menu/categories', [MenuController::class, 'storeCategory'])->name('menu-categories.store');
    Route::patch('menu/categories/{menu_category}', [MenuController::class, 'updateCategory'])->name('menu-categories.update');
    Route::delete('menu/categories/{menu_category}', [MenuController::class, 'destroyCategory'])->name('menu-categories.destroy');
    Route::post('menu/items', [MenuController::class, 'storeItem'])->name('menu-items.store');
    Route::patch('menu/items/{menu_item}', [MenuController::class, 'updateItem'])->name('menu-items.update');
    Route::delete('menu/items/{menu_item}', [MenuController::class, 'destroyItem'])->name('menu-items.destroy');

    Route::get('orders', [OrderController::class, 'index'])->name('orders.index');
    Route::patch('orders/{order}/status', [OrderController::class, 'updateStatus'])->name('orders.update-status');

    Route::get('cashier-orders', [CashierOrderController::class, 'index'])->name('cashier-orders.index');
    Route::post('cashier-orders', [CashierOrderController::class, 'store'])->name('cashier-orders.store');

    Route::get('kitchen', [KitchenBoardController::class, 'index'])->name('kitchen.index');
    Route::patch('kitchen/{order}/status', [KitchenBoardController::class, 'updateStatus'])->name('kitchen.update-status');

    Route::get('payments', [PaymentController::class, 'index'])->name('payments.index');
    Route::get('payments/{payment}/receipt', [PaymentController::class, 'receipt'])->name('payments.receipt');
    Route::post('payments', [PaymentController::class, 'store'])->name('payments.store');

    Route::prefix('supply-chain')->name('supply-chain.')->group(function () {
        Route::get('suppliers', [SupplierController::class, 'index'])->name('suppliers.index');
        Route::post('suppliers', [SupplierController::class, 'store'])->name('suppliers.store');
        Route::post('suppliers/import', [SupplierController::class, 'import'])->name('suppliers.import');
        Route::patch('suppliers/{supplier}', [SupplierController::class, 'update'])->name('suppliers.update');
        Route::delete('suppliers/{supplier}', [SupplierController::class, 'destroy'])->name('suppliers.destroy');

        Route::get('ingredients', [IngredientController::class, 'index'])->name('ingredients.index');
        Route::post('ingredients', [IngredientController::class, 'store'])->name('ingredients.store');
        Route::post('ingredients/import', [IngredientController::class, 'import'])->name('ingredients.import');
        Route::patch('ingredients/{ingredient}', [IngredientController::class, 'update'])->name('ingredients.update');
        Route::post('ingredients/{ingredient}/adjust-stock', [IngredientController::class, 'adjustStock'])->name('ingredients.adjust-stock');
        Route::delete('ingredients/{ingredient}', [IngredientController::class, 'destroy'])->name('ingredients.destroy');

        Route::get('recipes', [RecipeController::class, 'index'])->name('recipes.index');
        Route::put('menu-items/{menu_item}/recipe', [RecipeController::class, 'upsert'])->name('recipes.upsert');
        Route::delete('menu-items/{menu_item}/recipe', [RecipeController::class, 'destroy'])->name('recipes.destroy');

        Route::get('stock-transactions', [StockTransactionController::class, 'index'])->name('stock-transactions.index');
        Route::get('reports/export', [SupplyChainReportController::class, 'export'])->name('reports.export');
        Route::get('reports', [SupplyChainReportController::class, 'index'])->name('reports.index');
    });

    Route::get('reports/export', [ReportController::class, 'export'])->name('reports.export');
    Route::get('reports', [ReportController::class, 'index'])->name('reports.index');

    Route::get('promos', [PromoController::class, 'index'])->name('promos.index');
    Route::post('promos', [PromoController::class, 'store'])->name('promos.store');
    Route::patch('promos/{promo}', [PromoController::class, 'update'])->name('promos.update');
    Route::delete('promos/{promo}', [PromoController::class, 'destroy'])->name('promos.destroy');

    // Role management
    Route::get('roles', [RoleController::class, 'index'])->name('roles.index');
    Route::get('roles/create', [RoleController::class, 'create'])->name('roles.create');
    Route::post('roles', [RoleController::class, 'store'])->name('roles.store');
    Route::get('roles/{role}', [RoleController::class, 'show'])->name('roles.show');
    Route::patch('roles/{role}', [RoleController::class, 'update'])->name('roles.update');
    Route::delete('roles/{role}', [RoleController::class, 'destroy'])->name('roles.destroy');
});

require __DIR__.'/settings.php';
