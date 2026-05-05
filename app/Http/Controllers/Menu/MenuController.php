<?php

namespace App\Http\Controllers\Menu;

use App\Enums\StockResetFrequency;
use App\Http\Controllers\Controller;
use App\Http\Requests\Menu\SaveMenuCategoryRequest;
use App\Http\Requests\Menu\SaveMenuItemRequest;
use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Support\BranchUrlScope;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class MenuController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches(): Collection
    {
        $user = Auth::user();

        if ($user === null) {
            return new Collection;
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);
    }

    /**
     * Display a listing of the menu categories and menu items.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $branches = $this->getAccessibleBranches();
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches);
        $metricsBranchIds = $selectedBranchId !== null
            ? [$selectedBranchId]
            : $branches->pluck('id')->all();

        $categoriesQuery = MenuCategory::query()
            ->whereIn('branch_id', $branches->pluck('id'));

        $itemsQuery = MenuItem::query()
            ->whereIn('branch_id', $branches->pluck('id'))
            ->with('category:id,name');

        if ($selectedBranchId !== null) {
            $categoriesQuery->where('branch_id', $selectedBranchId);
            $itemsQuery->where('branch_id', $selectedBranchId);
        }

        $canManageMenus = $selectedBranchId !== null
            ? ($request->user()?->hasBranchPermission($selectedBranchId, 'manage-menu') ?? false)
            : false;

        return Inertia::render('menu/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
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
                    'image_url' => $this->resolveMenuImageUrl($item->image_url),
                    'is_available' => $item->is_available,
                    'track_inventory' => $item->track_inventory,
                    'stock_quantity' => $item->stock_quantity,
                    'stock_reset_frequency' => StockResetFrequency::tryFrom((string) $item->stock_reset_frequency)?->value,
                    'stock_reset_quantity' => $item->stock_reset_quantity,
                    'customization_options' => $this->resolveItemCustomizationOptions($item),
                ])
                ->values(),
            'metrics' => [
                'categories' => MenuCategory::query()
                    ->whereIn('branch_id', $metricsBranchIds)
                    ->count(),
                'items' => MenuItem::query()
                    ->whereIn('branch_id', $metricsBranchIds)
                    ->count(),
                'available_items' => MenuItem::query()
                    ->whereIn('branch_id', $metricsBranchIds)
                    ->where('is_available', true)
                    ->count(),
                'low_stock_items' => MenuItem::query()
                    ->whereIn('branch_id', $metricsBranchIds)
                    ->where('track_inventory', true)
                    ->whereNotNull('stock_quantity')
                    ->where('stock_quantity', '<=', 5)
                    ->count(),
            ],
            'canManageMenus' => $canManageMenus,
        ]);
    }

    /**
     * Store a newly created menu category.
     */
    public function storeCategory(SaveMenuCategoryRequest $request): RedirectResponse
    {
        $payload = $request->validated();
        $this->ensureCanManageMenu((int) $payload['branch_id']);

        MenuCategory::query()->create([
            'branch_id' => $payload['branch_id'],
            'name' => $payload['name'],
            'slug' => $this->generateCategorySlug((int) $payload['branch_id'], $payload['name']),
            'sort_order' => $payload['sort_order'] ?? 0,
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu category created.')]);

        return to_route('menu.index', BranchUrlScope::query((int) $payload['branch_id'], [
            'tab' => 'categories',
        ]));
    }

    /**
     * Update the specified menu category.
     */
    public function updateCategory(
        SaveMenuCategoryRequest $request,
        MenuCategory $menu_category,
    ): RedirectResponse {
        $this->ensureCanManageMenu((int) $menu_category->branch_id);

        $payload = $request->validated();
        $this->ensureCanManageMenu((int) $payload['branch_id']);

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

        return to_route('menu.index', BranchUrlScope::query((int) $payload['branch_id'], [
            'tab' => 'categories',
        ]));
    }

    /**
     * Remove the specified menu category.
     */
    public function destroyCategory(Request $request, MenuCategory $menu_category): RedirectResponse
    {
        $this->ensureCanManageMenu((int) $menu_category->branch_id);

        $branchId = $menu_category->branch_id;

        $menu_category->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu category deleted.')]);

        return to_route('menu.index', BranchUrlScope::query((int) $branchId, [
            'tab' => 'categories',
        ]));
    }

    /**
     * Store a newly created menu item.
     */
    public function storeItem(SaveMenuItemRequest $request): RedirectResponse
    {
        $payload = $request->validated();
        $this->ensureCanManageMenu((int) $payload['branch_id']);

        $trackInventory = (bool) ($payload['track_inventory'] ?? false);
        $stockResetFrequency = $trackInventory
            ? StockResetFrequency::tryFrom((string) ($payload['stock_reset_frequency'] ?? ''))
            : null;
        $imagePath = $this->storeMenuImage($request->file('image'));
        $customizationOptions = $this->parseCustomizationOptions($payload['customization_options'] ?? null);

        MenuItem::query()->create([
            'branch_id' => $payload['branch_id'],
            'menu_category_id' => $payload['menu_category_id'],
            'name' => $payload['name'],
            'slug' => $this->generateItemSlug((int) $payload['branch_id'], $payload['name']),
            'description' => $payload['description'] ?? null,
            'price' => $payload['price'],
            'image_url' => $imagePath,
            'is_available' => $payload['is_available'] ?? true,
            'track_inventory' => $trackInventory,
            'stock_quantity' => $trackInventory ? $payload['stock_quantity'] : null,
            'stock_reset_frequency' => $stockResetFrequency?->value,
            'stock_reset_quantity' => $stockResetFrequency !== null
                ? ($payload['stock_reset_quantity'] ?? null)
                : null,
            'last_stock_reset_at' => null,
            'customization_options' => $customizationOptions,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu item created.')]);

        return to_route('menu.index', BranchUrlScope::query((int) $payload['branch_id'], [
            'tab' => 'items',
        ]));
    }

    /**
     * Update the specified menu item.
     */
    public function updateItem(
        SaveMenuItemRequest $request,
        MenuItem $menu_item,
    ): RedirectResponse {
        $this->ensureCanManageMenu((int) $menu_item->branch_id);

        $payload = $request->validated();
        $this->ensureCanManageMenu((int) $payload['branch_id']);
        $trackInventory = (bool) ($payload['track_inventory'] ?? false);
        $stockResetFrequency = $trackInventory
            ? StockResetFrequency::tryFrom((string) ($payload['stock_reset_frequency'] ?? ''))
            : null;
        $customizationOptions = $this->parseCustomizationOptions($payload['customization_options'] ?? null);
        $shouldRegenerateSlug =
            $menu_item->name !== $payload['name'] ||
            $menu_item->branch_id !== (int) $payload['branch_id'];
        $newImagePath = $this->storeMenuImage($request->file('image'));

        if ($newImagePath !== null) {
            $this->deleteMenuImageFromPublicDisk($menu_item->image_url);
        }

        $menu_item->update([
            'branch_id' => $payload['branch_id'],
            'menu_category_id' => $payload['menu_category_id'],
            'name' => $payload['name'],
            'slug' => $shouldRegenerateSlug
                ? $this->generateItemSlug((int) $payload['branch_id'], $payload['name'], $menu_item->id)
                : $menu_item->slug,
            'description' => $payload['description'] ?? null,
            'price' => $payload['price'],
            'image_url' => $newImagePath ?? $menu_item->image_url,
            'is_available' => $payload['is_available'] ?? true,
            'track_inventory' => $trackInventory,
            'stock_quantity' => $trackInventory ? $payload['stock_quantity'] : null,
            'stock_reset_frequency' => $stockResetFrequency?->value,
            'stock_reset_quantity' => $stockResetFrequency !== null
                ? ($payload['stock_reset_quantity'] ?? null)
                : null,
            'last_stock_reset_at' => $stockResetFrequency !== null
                ? $menu_item->last_stock_reset_at
                : null,
            'customization_options' => $customizationOptions,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu item updated.')]);

        return to_route('menu.index', BranchUrlScope::query((int) $payload['branch_id'], [
            'tab' => 'items',
        ]));
    }

    /**
     * Remove the specified menu item.
     */
    public function destroyItem(Request $request, MenuItem $menu_item): RedirectResponse
    {
        $this->ensureCanManageMenu((int) $menu_item->branch_id);

        $branchId = $menu_item->branch_id;
        $this->deleteMenuImageFromPublicDisk($menu_item->image_url);

        $menu_item->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Menu item deleted.')]);

        return to_route('menu.index', BranchUrlScope::query((int) $branchId, [
            'tab' => 'items',
        ]));
    }

    /**
     * Ensure current user can manage menu for a branch.
     */
    private function ensureCanManageMenu(int $branchId): void
    {
        $user = Auth::user();

        abort_unless($user?->hasBranchPermission($branchId, 'manage-menu'), 403);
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

    /**
     * Parse bracket-style customization input to dynamic label/value groups.
     *
     * Example per line: [Pedas][1][2][3][4]
     *
     * @return array<int, array{label: string, values: array<int, string>}>
     */
    private function parseCustomizationOptions(?string $rawOptions): array
    {
        if ($rawOptions === null || trim($rawOptions) === '') {
            return [];
        }

        $lines = preg_split('/\r\n|\r|\n/', $rawOptions) ?: [];

        return collect($lines)
            ->map(fn (string $line) => trim($line))
            ->filter(fn (string $line) => $line !== '')
            ->map(function (string $line): ?array {
                preg_match_all('/\[([^\]]+)\]/', $line, $matches);

                if (count($matches[1]) >= 2) {
                    $parts = collect($matches[1])
                        ->map(fn (string $part) => trim($part))
                        ->filter(fn (string $part) => $part !== '')
                        ->values();

                    $label = $parts->first();
                    $values = $parts->slice(1)->unique()->values()->all();

                    if (! is_string($label) || $label === '' || $values === []) {
                        return null;
                    }

                    return [
                        'label' => $label,
                        'values' => $values,
                    ];
                }

                [$rawLabel, $rawValues] = array_pad(explode(':', $line, 2), 2, '');
                $label = trim($rawLabel);
                $values = collect(explode(',', $rawValues))
                    ->map(fn (string $value) => trim($value))
                    ->filter(fn (string $value) => $value !== '')
                    ->unique()
                    ->values()
                    ->all();

                if ($label === '' || $values === []) {
                    return null;
                }

                return [
                    'label' => $label,
                    'values' => $values,
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * Resolve item customization options with fallback from legacy columns.
     *
     * @return array<int, array{label: string, values: array<int, string>}>
     */
    private function resolveItemCustomizationOptions(MenuItem $item): array
    {
        $storedOptions = collect($item->customization_options ?? [])
            ->filter(fn (mixed $option) => is_array($option))
            ->map(function (array $option): ?array {
                $label = trim((string) ($option['label'] ?? ''));
                $values = collect($option['values'] ?? [])
                    ->map(fn (mixed $value) => trim((string) $value))
                    ->filter(fn (string $value) => $value !== '')
                    ->unique()
                    ->values()
                    ->all();

                if ($label === '' || $values === []) {
                    return null;
                }

                return [
                    'label' => $label,
                    'values' => $values,
                ];
            })
            ->filter()
            ->values()
            ->all();

        if ($storedOptions !== []) {
            return $storedOptions;
        }

        $legacy = [];

        if (is_array($item->spice_level_options) && $item->spice_level_options !== []) {
            $legacy[] = [
                'label' => 'Pedas',
                'values' => $item->spice_level_options,
            ];
        }

        if (is_array($item->soup_type_options) && $item->soup_type_options !== []) {
            $legacy[] = [
                'label' => 'Soup',
                'values' => $item->soup_type_options,
            ];
        }

        return $legacy;
    }

    /**
     * Store a menu item image on the public disk.
     */
    private function storeMenuImage(?UploadedFile $image): ?string
    {
        if ($image === null) {
            return null;
        }

        return $image->store('menu-items', 'public');
    }

    /**
     * Resolve a menu image path into a browser-accessible URL.
     */
    private function resolveMenuImageUrl(?string $image): ?string
    {
        if ($image === null) {
            return null;
        }

        if (Str::startsWith($image, ['http://', 'https://', '/storage/'])) {
            return $image;
        }

        return '/storage/'.ltrim($image, '/');
    }

    /**
     * Delete a managed menu image from the public disk when replacing or removing item.
     */
    private function deleteMenuImageFromPublicDisk(?string $image): void
    {
        if ($image === null) {
            return;
        }

        if (Str::startsWith($image, ['http://', 'https://'])) {
            return;
        }

        $path = Str::startsWith($image, '/storage/')
            ? Str::after($image, '/storage/')
            : $image;

        if ($path !== '') {
            Storage::disk('public')->delete($path);
        }
    }
}
