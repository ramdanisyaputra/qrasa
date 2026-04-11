<?php

namespace App\Http\Controllers\Menu;

use App\Enums\TeamRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Menu\SaveMenuCategoryRequest;
use App\Http\Requests\Menu\SaveMenuItemRequest;
use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class MenuController extends Controller
{
    /**
     * Display a listing of the menu categories and menu items.
     */
    public function index(Request $request, Team $current_team): Response
    {
        $branches = Branch::query()
            ->where('team_id', $current_team->id)
            ->orderBy('name')
            ->get(['id', 'name']);

        $selectedBranchId = $request->integer('branch_id');

        if (! $branches->contains(fn (Branch $branch) => $branch->id === $selectedBranchId)) {
            $selectedBranchId = $branches->first()?->id;
        }

        $categoriesQuery = MenuCategory::query()
            ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id));

        $itemsQuery = MenuItem::query()
            ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
            ->with('category:id,name');

        if ($selectedBranchId !== null) {
            $categoriesQuery->where('branch_id', $selectedBranchId);
            $itemsQuery->where('branch_id', $selectedBranchId);
        }

        return Inertia::render('menu/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                ])
                ->values(),
            'selectedBranchId' => $selectedBranchId,
            'categories' => $categoriesQuery
                ->orderBy('sort_order')
                ->orderBy('name')
                ->withCount('menuItems')
                ->get()
                ->map(fn (MenuCategory $category) => [
                    'id' => $category->id,
                    'branch_id' => $category->branch_id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'sort_order' => $category->sort_order,
                    'is_active' => $category->is_active,
                    'items_count' => $category->menu_items_count,
                ])
                ->values(),
            'items' => $itemsQuery
                ->orderBy('name')
                ->get()
                ->map(fn (MenuItem $item) => [
                    'id' => $item->id,
                    'branch_id' => $item->branch_id,
                    'menu_category_id' => $item->menu_category_id,
                    'category_name' => $item->category?->name,
                    'name' => $item->name,
                    'slug' => $item->slug,
                    'description' => $item->description,
                    'price' => (float) $item->price,
                    'image_url' => $item->image_url,
                    'is_available' => $item->is_available,
                    'track_inventory' => $item->track_inventory,
                    'stock_quantity' => $item->stock_quantity,
                ])
                ->values(),
            'metrics' => [
                'categories' => MenuCategory::query()
                    ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
                    ->count(),
                'items' => MenuItem::query()
                    ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
                    ->count(),
                'available_items' => MenuItem::query()
                    ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
                    ->where('is_available', true)
                    ->count(),
                'low_stock_items' => MenuItem::query()
                    ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
                    ->where('track_inventory', true)
                    ->whereNotNull('stock_quantity')
                    ->where('stock_quantity', '<=', 5)
                    ->count(),
            ],
            'canManageMenus' => $request->user()?->teamRole($current_team)?->isAtLeast(TeamRole::Admin) ?? false,
        ]);
    }

    /**
     * Store a newly created menu category.
     */
    public function storeCategory(SaveMenuCategoryRequest $request, Team $current_team): RedirectResponse
    {
        $payload = $request->validated();

        MenuCategory::query()->create([
            'branch_id' => $payload['branch_id'],
            'name' => $payload['name'],
            'slug' => $this->generateCategorySlug((int) $payload['branch_id'], $payload['name']),
            'sort_order' => $payload['sort_order'] ?? 0,
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu category created.')]);

        return to_route('menu.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Update the specified menu category.
     */
    public function updateCategory(
        SaveMenuCategoryRequest $request,
        Team $current_team,
        MenuCategory $menu_category,
    ): RedirectResponse {
        abort_unless($this->categoryBelongsToTeam($menu_category, $current_team), 404);

        $payload = $request->validated();

        $menu_category->update([
            'branch_id' => $payload['branch_id'],
            'name' => $payload['name'],
            'slug' => $menu_category->name === $payload['name'] && $menu_category->branch_id === (int) $payload['branch_id']
                ? $menu_category->slug
                : $this->generateCategorySlug((int) $payload['branch_id'], $payload['name'], $menu_category->id),
            'sort_order' => $payload['sort_order'] ?? 0,
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu category updated.')]);

        return to_route('menu.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Remove the specified menu category.
     */
    public function destroyCategory(Team $current_team, MenuCategory $menu_category): RedirectResponse
    {
        abort_unless($this->categoryBelongsToTeam($menu_category, $current_team), 404);

        $branchId = $menu_category->branch_id;

        $menu_category->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu category deleted.')]);

        return to_route('menu.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $branchId,
        ]);
    }

    /**
     * Store a newly created menu item.
     */
    public function storeItem(SaveMenuItemRequest $request, Team $current_team): RedirectResponse
    {
        $payload = $request->validated();
        $trackInventory = (bool) ($payload['track_inventory'] ?? false);

        MenuItem::query()->create([
            'branch_id' => $payload['branch_id'],
            'menu_category_id' => $payload['menu_category_id'],
            'name' => $payload['name'],
            'slug' => $this->generateItemSlug((int) $payload['branch_id'], $payload['name']),
            'description' => $payload['description'] ?? null,
            'price' => $payload['price'],
            'image_url' => $payload['image_url'] ?? null,
            'is_available' => $payload['is_available'] ?? true,
            'track_inventory' => $trackInventory,
            'stock_quantity' => $trackInventory ? $payload['stock_quantity'] : null,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu item created.')]);

        return to_route('menu.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Update the specified menu item.
     */
    public function updateItem(
        SaveMenuItemRequest $request,
        Team $current_team,
        MenuItem $menu_item,
    ): RedirectResponse {
        abort_unless($this->itemBelongsToTeam($menu_item, $current_team), 404);

        $payload = $request->validated();
        $trackInventory = (bool) ($payload['track_inventory'] ?? false);
        $shouldRegenerateSlug =
            $menu_item->name !== $payload['name'] ||
            $menu_item->branch_id !== (int) $payload['branch_id'];

        $menu_item->update([
            'branch_id' => $payload['branch_id'],
            'menu_category_id' => $payload['menu_category_id'],
            'name' => $payload['name'],
            'slug' => $shouldRegenerateSlug
                ? $this->generateItemSlug((int) $payload['branch_id'], $payload['name'], $menu_item->id)
                : $menu_item->slug,
            'description' => $payload['description'] ?? null,
            'price' => $payload['price'],
            'image_url' => $payload['image_url'] ?? null,
            'is_available' => $payload['is_available'] ?? true,
            'track_inventory' => $trackInventory,
            'stock_quantity' => $trackInventory ? $payload['stock_quantity'] : null,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu item updated.')]);

        return to_route('menu.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Remove the specified menu item.
     */
    public function destroyItem(Team $current_team, MenuItem $menu_item): RedirectResponse
    {
        abort_unless($this->itemBelongsToTeam($menu_item, $current_team), 404);

        $branchId = $menu_item->branch_id;

        $menu_item->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu item deleted.')]);

        return to_route('menu.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $branchId,
        ]);
    }

    /**
     * Determine whether the category belongs to the specified team.
     */
    private function categoryBelongsToTeam(MenuCategory $category, Team $team): bool
    {
        return Branch::query()
            ->whereKey($category->branch_id)
            ->where('team_id', $team->id)
            ->exists();
    }

    /**
     * Determine whether the menu item belongs to the specified team.
     */
    private function itemBelongsToTeam(MenuItem $item, Team $team): bool
    {
        return Branch::query()
            ->whereKey($item->branch_id)
            ->where('team_id', $team->id)
            ->exists();
    }

    /**
     * Generate a unique slug for menu categories per branch.
     */
    private function generateCategorySlug(int $branchId, string $name, ?int $ignoreCategoryId = null): string
    {
        $baseSlug = Str::slug($name);

        if ($baseSlug === '') {
            $baseSlug = 'category';
        }

        $slug = $baseSlug;
        $counter = 1;

        while (MenuCategory::query()
            ->where('branch_id', $branchId)
            ->where('slug', $slug)
            ->when($ignoreCategoryId, fn ($query) => $query->whereKeyNot($ignoreCategoryId))
            ->exists()) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }

    /**
     * Generate a unique slug for menu items per branch.
     */
    private function generateItemSlug(int $branchId, string $name, ?int $ignoreItemId = null): string
    {
        $baseSlug = Str::slug($name);

        if ($baseSlug === '') {
            $baseSlug = 'item';
        }

        $slug = $baseSlug;
        $counter = 1;

        while (MenuItem::query()
            ->where('branch_id', $branchId)
            ->where('slug', $slug)
            ->when($ignoreItemId, fn ($query) => $query->whereKeyNot($ignoreItemId))
            ->exists()) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
