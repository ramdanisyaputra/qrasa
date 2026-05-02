<?php

namespace App\Services\OwnerAssistant;

use App\Enums\OrderSource;
use App\Enums\PromoCampaignType;
use App\Enums\StockResetFrequency;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\PromoVoucher;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class QrasaCrudOperator
{
    /**
     * @var array<int, string>
     */
    private const TABLE_STATUSES = ['available', 'occupied', 'reserved', 'maintenance'];

    public function __construct(
        private readonly User $user,
    ) {}

    /**
     * Execute a guarded owner assistant CRUD request.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function handle(array $input): array
    {
        $action = $this->normalizedAction($input['action'] ?? null);
        $resource = $this->normalizedResource($input['resource'] ?? null);

        if ($action === null) {
            return $this->needsClarification('Aksi belum jelas. Pilih create, update, atau delete.', ['action']);
        }

        if ($resource === null) {
            return $this->needsClarification('Data yang mau diubah belum jelas. Pilih cabang, meja, kategori menu, menu item, atau promo.', ['resource']);
        }

        if ($action === 'delete') {
            return $this->deleteBlocked($resource);
        }

        return DB::transaction(function () use ($action, $resource, $input): array {
            return match ($resource) {
                'branch' => $this->handleBranch($action, $input),
                'dining_table' => $this->handleDiningTable($action, $input),
                'menu_category' => $this->handleMenuCategory($action, $input),
                'menu_item' => $this->handleMenuItem($action, $input),
                'promo' => $this->handlePromo($action, $input),
                default => $this->needsClarification('Resource belum didukung.', ['resource']),
            };
        });
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleBranch(string $action, array $input): array
    {
        if ($action === 'create') {
            $name = $this->nullableString($input['name'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Nama cabang wajib diisi dulu.', ['name']);
            }

            if ($this->ownedBranchNameExists($name)) {
                return $this->error('Cabang dengan nama itu sudah ada di akun owner ini.');
            }

            $branch = Branch::query()->create([
                'user_id' => (int) $this->user->id,
                'name' => $name,
                'slug' => $this->uniqueBranchSlug($name),
                'phone' => $this->nullableString($input['phone'] ?? null),
                'address' => $this->nullableString($input['address'] ?? null),
                'is_active' => $this->booleanValue($input, 'is_active', true),
            ]);

            return $this->success(
                action: 'create',
                resource: 'branch',
                id: (int) $branch->id,
                name: $branch->name,
                message: "Cabang {$branch->name} berhasil dibuat.",
                url: route('branches.index', absolute: false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'is_active' => (bool) $branch->is_active,
                ],
            );
        }

        $branch = $this->resolveOwnedBranch($input);

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $updates = [];
        $newName = $this->nullableString($input['name'] ?? null);

        if ($newName !== null && $newName !== $branch->name) {
            if ($this->ownedBranchNameExists($newName, (int) $branch->id)) {
                return $this->error('Cabang dengan nama itu sudah ada di akun owner ini.');
            }

            $updates['name'] = $newName;
            $updates['slug'] = $this->uniqueBranchSlug($newName, (int) $branch->id);
        }

        foreach (['phone', 'address'] as $field) {
            if (array_key_exists($field, $input)) {
                $updates[$field] = $this->nullableString($input[$field] ?? null);
            }
        }

        if (array_key_exists('is_active', $input)) {
            $updates['is_active'] = $this->booleanValue($input, 'is_active', true);
        }

        if ($updates === []) {
            return $this->needsClarification('Mau update bagian apa dari cabang ini?', ['name', 'phone', 'address', 'is_active']);
        }

        $branch->update($updates);

        return $this->success(
            action: 'update',
            resource: 'branch',
            id: (int) $branch->id,
            name: $branch->refresh()->name,
            message: "Cabang {$branch->name} berhasil diperbarui.",
            url: route('branches.index', absolute: false),
            details: [
                'branch_id' => (int) $branch->id,
                'is_active' => (bool) $branch->is_active,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleDiningTable(string $action, array $input): array
    {
        if ($action === 'create') {
            $branch = $this->resolveBranchForPermission($input, 'manage-tables');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $code = $this->nullableString($input['code'] ?? $input['name'] ?? null);

            if ($code === null) {
                return $this->needsClarification('Kode meja wajib diisi dulu, misalnya A1.', ['code']);
            }

            $code = Str::upper($code);
            $seats = $this->integerValue($input['seats'] ?? null, 4);
            $status = $this->nullableString($input['status'] ?? null) ?? 'available';

            if ($seats < 1 || $seats > 20) {
                return $this->error('Jumlah kursi meja harus antara 1 sampai 20.');
            }

            if (! in_array($status, self::TABLE_STATUSES, true)) {
                return $this->error('Status meja harus salah satu dari: available, occupied, reserved, maintenance.');
            }

            if ($this->tableCodeExists((int) $branch->id, $code)) {
                return $this->error("Meja {$code} sudah ada di cabang {$branch->name}.");
            }

            $table = DiningTable::query()->create([
                'branch_id' => (int) $branch->id,
                'code' => $code,
                'qr_token' => $this->uniqueQrToken(),
                'seats' => $seats,
                'status' => $status,
            ]);

            return $this->success(
                action: 'create',
                resource: 'dining_table',
                id: (int) $table->id,
                name: $table->code,
                message: "Meja {$table->code} berhasil dibuat di cabang {$branch->name}.",
                url: route('dining-tables.index', ['branch_id' => $branch->id], false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'qr_url' => route('qr-menu.show', ['dining_table' => $table->qr_token], false),
                    'seats' => (int) $table->seats,
                    'status' => $table->status,
                ],
            );
        }

        $table = $this->resolveDiningTable($input);

        if (! $table instanceof DiningTable) {
            return $table;
        }

        if (! $this->user->hasBranchPermission((int) $table->branch_id, 'manage-tables')) {
            return $this->forbidden('Kamu belum punya akses manage-tables untuk meja ini.');
        }

        $updates = [];

        if ($this->hasValue($input, 'code')) {
            $newCode = Str::upper((string) $input['code']);

            if ($newCode !== $table->code) {
                if ($this->tableCodeExists((int) $table->branch_id, $newCode, (int) $table->id)) {
                    return $this->error("Meja {$newCode} sudah ada di cabang ini.");
                }

                $updates['code'] = $newCode;
            }
        }

        if (array_key_exists('seats', $input)) {
            $seats = $this->integerValue($input['seats'] ?? null, (int) $table->seats);

            if ($seats < 1 || $seats > 20) {
                return $this->error('Jumlah kursi meja harus antara 1 sampai 20.');
            }

            $updates['seats'] = $seats;
        }

        if ($this->hasValue($input, 'status')) {
            $status = (string) $input['status'];

            if (! in_array($status, self::TABLE_STATUSES, true)) {
                return $this->error('Status meja harus salah satu dari: available, occupied, reserved, maintenance.');
            }

            $updates['status'] = $status;
        }

        if ($updates === []) {
            return $this->needsClarification('Mau update bagian apa dari meja ini?', ['code', 'seats', 'status']);
        }

        $table->update($updates);
        $table->refresh();

        return $this->success(
            action: 'update',
            resource: 'dining_table',
            id: (int) $table->id,
            name: $table->code,
            message: "Meja {$table->code} berhasil diperbarui.",
            url: route('dining-tables.index', ['branch_id' => $table->branch_id], false),
            details: [
                'branch_id' => (int) $table->branch_id,
                'seats' => (int) $table->seats,
                'status' => $table->status,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleMenuCategory(string $action, array $input): array
    {
        if ($action === 'create') {
            $branch = $this->resolveBranchForPermission($input, 'manage-menu');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $name = $this->nullableString($input['name'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Nama kategori menu wajib diisi dulu.', ['name']);
            }

            if ($this->categoryNameExists((int) $branch->id, $name)) {
                return $this->error("Kategori {$name} sudah ada di cabang {$branch->name}.");
            }

            $category = MenuCategory::query()->create([
                'branch_id' => (int) $branch->id,
                'name' => $name,
                'slug' => $this->uniqueCategorySlug((int) $branch->id, $name),
                'sort_order' => $this->integerValue($input['sort_order'] ?? null, 0),
                'is_active' => $this->booleanValue($input, 'is_active', true),
            ]);

            return $this->success(
                action: 'create',
                resource: 'menu_category',
                id: (int) $category->id,
                name: $category->name,
                message: "Kategori menu {$category->name} berhasil dibuat.",
                url: route('menu.index', ['branch_id' => $branch->id, 'tab' => 'categories'], false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'is_active' => (bool) $category->is_active,
                ],
            );
        }

        $category = $this->resolveMenuCategory($input);

        if (! $category instanceof MenuCategory) {
            return $category;
        }

        if (! $this->user->hasBranchPermission((int) $category->branch_id, 'manage-menu')) {
            return $this->forbidden('Kamu belum punya akses manage-menu untuk kategori ini.');
        }

        $updates = [];

        if ($this->hasValue($input, 'name')) {
            $name = (string) $input['name'];

            if ($name !== $category->name) {
                if ($this->categoryNameExists((int) $category->branch_id, $name, (int) $category->id)) {
                    return $this->error("Kategori {$name} sudah ada di cabang ini.");
                }

                $updates['name'] = $name;
                $updates['slug'] = $this->uniqueCategorySlug((int) $category->branch_id, $name, (int) $category->id);
            }
        }

        if (array_key_exists('sort_order', $input)) {
            $updates['sort_order'] = max(0, min(9999, $this->integerValue($input['sort_order'] ?? null, (int) $category->sort_order)));
        }

        if (array_key_exists('is_active', $input)) {
            $updates['is_active'] = $this->booleanValue($input, 'is_active', true);
        }

        if ($updates === []) {
            return $this->needsClarification('Mau update bagian apa dari kategori ini?', ['name', 'sort_order', 'is_active']);
        }

        $category->update($updates);
        $category->refresh();

        return $this->success(
            action: 'update',
            resource: 'menu_category',
            id: (int) $category->id,
            name: $category->name,
            message: "Kategori menu {$category->name} berhasil diperbarui.",
            url: route('menu.index', ['branch_id' => $category->branch_id, 'tab' => 'categories'], false),
            details: [
                'branch_id' => (int) $category->branch_id,
                'is_active' => (bool) $category->is_active,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleMenuItem(string $action, array $input): array
    {
        if ($action === 'create') {
            $branch = $this->resolveBranchForPermission($input, 'manage-menu');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $name = $this->nullableString($input['name'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Nama menu wajib diisi dulu.', ['name']);
            }

            if (! $this->hasValue($input, 'price')) {
                return $this->needsClarification('Harga menu wajib diisi dulu.', ['price']);
            }

            $category = $this->resolveCategoryForMenuItem($branch, $input, createWhenNamed: true);

            if (! $category instanceof MenuCategory) {
                return $category;
            }

            if ($this->menuItemNameExists((int) $branch->id, $name)) {
                return $this->error("Menu {$name} sudah ada di cabang {$branch->name}.");
            }

            $trackInventory = $this->booleanValue($input, 'track_inventory', false);
            $stockResetFrequency = $this->stockResetFrequency($input['stock_reset_frequency'] ?? null);

            $item = MenuItem::query()->create([
                'branch_id' => (int) $branch->id,
                'menu_category_id' => (int) $category->id,
                'name' => $name,
                'slug' => $this->uniqueMenuItemSlug((int) $branch->id, $name),
                'description' => $this->nullableString($input['description'] ?? null),
                'price' => $this->decimalValue($input['price'] ?? 0),
                'is_available' => $this->booleanValue($input, 'is_available', true),
                'track_inventory' => $trackInventory,
                'stock_quantity' => $trackInventory ? $this->integerValue($input['stock_quantity'] ?? null, 0) : null,
                'stock_reset_frequency' => $stockResetFrequency?->value,
                'stock_reset_quantity' => $stockResetFrequency !== null
                    ? $this->integerValue($input['stock_reset_quantity'] ?? null, 0)
                    : null,
                'last_stock_reset_at' => null,
                'customization_options' => $this->customizationOptions($input['customization_options'] ?? null),
            ]);

            return $this->success(
                action: 'create',
                resource: 'menu_item',
                id: (int) $item->id,
                name: $item->name,
                message: "Menu {$item->name} berhasil dibuat di kategori {$category->name}.",
                url: route('menu.index', ['branch_id' => $branch->id, 'tab' => 'items'], false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'menu_category_id' => (int) $category->id,
                    'price' => (float) $item->price,
                    'is_available' => (bool) $item->is_available,
                ],
            );
        }

        $item = $this->resolveMenuItem($input);

        if (! $item instanceof MenuItem) {
            return $item;
        }

        if (! $this->user->hasBranchPermission((int) $item->branch_id, 'manage-menu')) {
            return $this->forbidden('Kamu belum punya akses manage-menu untuk menu ini.');
        }

        $updates = [];

        if ($this->shouldUpdateName($input)) {
            $name = (string) $input['name'];

            if ($name !== $item->name) {
                if ($this->menuItemNameExists((int) $item->branch_id, $name, (int) $item->id)) {
                    return $this->error("Menu {$name} sudah ada di cabang ini.");
                }

                $updates['name'] = $name;
                $updates['slug'] = $this->uniqueMenuItemSlug((int) $item->branch_id, $name, (int) $item->id);
            }
        }

        if (array_key_exists('description', $input)) {
            $updates['description'] = $this->nullableString($input['description'] ?? null);
        }

        if (array_key_exists('price', $input)) {
            $price = $this->decimalValue($input['price'] ?? null);

            if ($price < 0) {
                return $this->error('Harga menu tidak boleh minus.');
            }

            $updates['price'] = $price;
        }

        if ($this->hasValue($input, 'menu_category_id') || $this->hasValue($input, 'category_name')) {
            $branch = Branch::query()->find((int) $item->branch_id);
            $category = $branch instanceof Branch
                ? $this->resolveCategoryForMenuItem($branch, $input, createWhenNamed: true)
                : $this->error('Cabang menu tidak ditemukan.');

            if (! $category instanceof MenuCategory) {
                return $category;
            }

            $updates['menu_category_id'] = (int) $category->id;
        }

        if (array_key_exists('is_available', $input)) {
            $updates['is_available'] = $this->booleanValue($input, 'is_available', true);
        }

        if (array_key_exists('track_inventory', $input)) {
            $updates['track_inventory'] = $this->booleanValue($input, 'track_inventory', false);
        }

        if (array_key_exists('stock_quantity', $input)) {
            $updates['stock_quantity'] = $this->integerValue($input['stock_quantity'] ?? null, 0);
        }

        if (array_key_exists('stock_reset_frequency', $input)) {
            $stockResetFrequency = $this->stockResetFrequency($input['stock_reset_frequency'] ?? null);
            $updates['stock_reset_frequency'] = $stockResetFrequency?->value;
            $updates['stock_reset_quantity'] = $stockResetFrequency !== null
                ? $this->integerValue($input['stock_reset_quantity'] ?? null, (int) ($item->stock_reset_quantity ?? 0))
                : null;
        } elseif (array_key_exists('stock_reset_quantity', $input)) {
            $updates['stock_reset_quantity'] = $this->integerValue($input['stock_reset_quantity'] ?? null, 0);
        }

        if (array_key_exists('customization_options', $input)) {
            $updates['customization_options'] = $this->customizationOptions($input['customization_options'] ?? null);
        }

        if (($updates['track_inventory'] ?? $item->track_inventory) === false) {
            $updates['stock_quantity'] = null;
            $updates['stock_reset_frequency'] = null;
            $updates['stock_reset_quantity'] = null;
        }

        if ($updates === []) {
            return $this->needsClarification('Mau update bagian apa dari menu ini?', ['name', 'price', 'description', 'category_name', 'is_available', 'stock_quantity']);
        }

        $item->update($updates);
        $item->refresh();

        return $this->success(
            action: 'update',
            resource: 'menu_item',
            id: (int) $item->id,
            name: $item->name,
            message: "Menu {$item->name} berhasil diperbarui.",
            url: route('menu.index', ['branch_id' => $item->branch_id, 'tab' => 'items'], false),
            details: [
                'branch_id' => (int) $item->branch_id,
                'menu_category_id' => (int) $item->menu_category_id,
                'price' => (float) $item->price,
                'is_available' => (bool) $item->is_available,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handlePromo(string $action, array $input): array
    {
        if ($action === 'create') {
            $branch = $this->resolveBranchForPermission($input, 'manage-orders');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $attributes = $this->promoAttributes($branch, $input);

            if (! is_array($attributes) || ($attributes['ok'] ?? true) === false) {
                return $attributes;
            }

            $promo = PromoVoucher::query()->create($attributes);

            return $this->success(
                action: 'create',
                resource: 'promo',
                id: (int) $promo->id,
                name: $promo->name,
                message: "Promo {$promo->name} berhasil dibuat untuk cabang {$branch->name}.",
                url: route('promos.index', ['branch_id' => $branch->id], false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'code' => $promo->code,
                    'campaign_type' => $promo->campaign_type instanceof PromoCampaignType
                        ? $promo->campaign_type->value
                        : (string) $promo->campaign_type,
                    'valid_until' => $promo->valid_until?->toDateString(),
                ],
            );
        }

        $promo = $this->resolvePromo($input);

        if (! $promo instanceof PromoVoucher) {
            return $promo;
        }

        $branch = Branch::query()->find((int) $promo->branch_id);

        if (! $branch instanceof Branch) {
            return $this->error('Cabang promo tidak ditemukan.');
        }

        if (! $this->user->hasBranchPermission((int) $branch->id, 'manage-orders')) {
            return $this->forbidden('Kamu belum punya akses manage-orders untuk promo ini.');
        }

        if ((int) $promo->user_id !== (int) $branch->user_id) {
            return $this->forbidden('Promo ini tidak cocok dengan owner cabang yang dipilih.');
        }

        $attributes = $this->promoAttributes($branch, $input, $promo);

        if (! is_array($attributes) || ($attributes['ok'] ?? true) === false) {
            return $attributes;
        }

        $promo->update($attributes);
        $promo->refresh();

        return $this->success(
            action: 'update',
            resource: 'promo',
            id: (int) $promo->id,
            name: $promo->name,
            message: "Promo {$promo->name} berhasil diperbarui.",
            url: route('promos.index', ['branch_id' => $branch->id], false),
            details: [
                'branch_id' => (int) $branch->id,
                'code' => $promo->code,
                'campaign_type' => $promo->campaign_type instanceof PromoCampaignType
                    ? $promo->campaign_type->value
                    : (string) $promo->campaign_type,
                'valid_until' => $promo->valid_until?->toDateString(),
            ],
        );
    }

    private function normalizedAction(mixed $value): ?string
    {
        $action = Str::of((string) $value)->lower()->trim()->toString();

        return in_array($action, ['create', 'update', 'delete'], true) ? $action : null;
    }

    private function normalizedResource(mixed $value): ?string
    {
        $resource = Str::of((string) $value)->lower()->trim()->replace('-', '_')->toString();

        return match ($resource) {
            'branch', 'branches', 'cabang' => 'branch',
            'dining_table', 'dining_tables', 'table', 'tables', 'meja' => 'dining_table',
            'menu_category', 'menu_categories', 'category', 'categories', 'kategori', 'kategori_menu' => 'menu_category',
            'menu_item', 'menu_items', 'item', 'items', 'menu' => 'menu_item',
            'promo', 'promos', 'voucher', 'vouchers', 'promo_voucher' => 'promo',
            default => null,
        };
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveBranchForPermission(array $input, string $permission): Branch|array
    {
        $branches = $this->manageableBranches($permission);

        if ($branches->isEmpty()) {
            return $this->forbidden("Tidak ada cabang yang bisa kamu kelola untuk permission {$permission}.");
        }

        $branchId = $this->positiveInteger($input['branch_id'] ?? null);
        $branchName = $this->nullableString($input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? $branch
                : $this->forbidden('Cabang yang dipilih tidak bisa diakses atau permission-nya kurang.');
        }

        if ($branchName !== null) {
            $branch = $this->findBranchByName($branches, $branchName);

            return $branch instanceof Branch
                ? $branch
                : $this->needsClarification("Cabang {$branchName} tidak ditemukan di akses kamu.", ['branch_id']);
        }

        if ($branches->count() === 1) {
            /** @var Branch $branch */
            $branch = $branches->first();

            return $branch;
        }

        return $this->needsClarification(
            'Cabang mana yang mau dipakai untuk aksi ini?',
            ['branch_id'],
            ['available_branches' => $this->branchOptions($branches)],
        );
    }

    /**
     * @return Collection<int, Branch>
     */
    private function manageableBranches(string $permission): Collection
    {
        return $this->user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get()
            ->filter(fn (Branch $branch): bool => $this->user->hasBranchPermission($branch, $permission))
            ->values();
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveOwnedBranch(array $input): Branch|array
    {
        $branches = $this->user
            ->branches()
            ->orderBy('name')
            ->get();

        if ($branches->isEmpty()) {
            return $this->forbidden('Kamu belum punya cabang yang bisa diubah.');
        }

        $branchId = $this->positiveInteger($input['id'] ?? $input['branch_id'] ?? null);
        $lookupName = $this->nullableString($input['lookup_name'] ?? $input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? $branch
                : $this->forbidden('Cabang ini bukan milik owner yang sedang login.');
        }

        if ($lookupName !== null) {
            $branch = $this->findBranchByName($branches, $lookupName);

            return $branch instanceof Branch
                ? $branch
                : $this->needsClarification("Cabang {$lookupName} tidak ditemukan di akun owner ini.", ['id']);
        }

        if ($branches->count() === 1) {
            /** @var Branch $branch */
            $branch = $branches->first();

            return $branch;
        }

        return $this->needsClarification(
            'Cabang mana yang mau diperbarui?',
            ['id'],
            ['available_branches' => $this->branchOptions($branches)],
        );
    }

    /**
     * @param  Collection<int, Branch>  $branches
     */
    private function findBranchByName(Collection $branches, string $name): ?Branch
    {
        $lookup = Str::of($name)->lower()->trim()->toString();

        return $branches->first(function (Branch $branch) use ($lookup): bool {
            return Str::of($branch->name)->lower()->trim()->toString() === $lookup
                || Str::of($branch->slug)->lower()->trim()->toString() === $lookup;
        });
    }

    /**
     * @param  Collection<int, Branch>  $branches
     * @return array<int, array{id: int, name: string}>
     */
    private function branchOptions(Collection $branches): array
    {
        return $branches
            ->map(fn (Branch $branch): array => [
                'id' => (int) $branch->id,
                'name' => $branch->name,
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveDiningTable(array $input): DiningTable|array
    {
        $branchIds = $this->manageableBranches('manage-tables')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('Tidak ada cabang yang bisa kamu kelola untuk meja.');
        }

        $tableId = $this->positiveInteger($input['id'] ?? null);

        if ($tableId !== null) {
            $table = DiningTable::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($tableId)
                ->first();

            return $table instanceof DiningTable
                ? $table
                : $this->forbidden('Meja ini tidak ditemukan di cabang yang bisa kamu kelola.');
        }

        $lookupCode = $this->nullableString($input['lookup_name'] ?? null);

        if ($lookupCode === null && $this->hasValue($input, 'code') && $this->hasAnyUpdateField($input, ['seats', 'status'])) {
            $lookupCode = $this->nullableString($input['code']);
        }

        if ($lookupCode === null) {
            return $this->needsClarification('Meja mana yang mau diperbarui? Pakai id atau lookup_name berisi kode meja lama.', ['id', 'lookup_name']);
        }

        $branch = $this->resolveBranchForPermission($input, 'manage-tables');

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $table = DiningTable::query()
            ->where('branch_id', (int) $branch->id)
            ->whereRaw('LOWER(code) = ?', [Str::lower($lookupCode)])
            ->first();

        return $table instanceof DiningTable
            ? $table
            : $this->needsClarification("Meja {$lookupCode} tidak ditemukan di cabang {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveMenuCategory(array $input): MenuCategory|array
    {
        $categoryId = $this->positiveInteger($input['id'] ?? $input['menu_category_id'] ?? null);
        $branchIds = $this->manageableBranches('manage-menu')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('Tidak ada cabang yang bisa kamu kelola untuk menu.');
        }

        if ($categoryId !== null) {
            $category = MenuCategory::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($categoryId)
                ->first();

            return $category instanceof MenuCategory
                ? $category
                : $this->forbidden('Kategori menu ini tidak ditemukan di cabang yang bisa kamu kelola.');
        }

        $lookupName = $this->nullableString($input['lookup_name'] ?? $input['category_name'] ?? null);

        if ($lookupName === null && $this->hasValue($input, 'name') && $this->hasAnyUpdateField($input, ['sort_order', 'is_active'])) {
            $lookupName = $this->nullableString($input['name']);
        }

        if ($lookupName === null) {
            return $this->needsClarification('Kategori mana yang mau diperbarui? Pakai id atau lookup_name berisi nama kategori lama.', ['id', 'lookup_name']);
        }

        $branch = $this->resolveBranchForPermission($input, 'manage-menu');

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $category = MenuCategory::query()
            ->where('branch_id', (int) $branch->id)
            ->where(function (Builder $query) use ($lookupName): void {
                $query->whereRaw('LOWER(name) = ?', [Str::lower($lookupName)])
                    ->orWhereRaw('LOWER(slug) = ?', [Str::lower(Str::slug($lookupName))]);
            })
            ->first();

        return $category instanceof MenuCategory
            ? $category
            : $this->needsClarification("Kategori {$lookupName} tidak ditemukan di cabang {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveMenuItem(array $input): MenuItem|array
    {
        $itemId = $this->positiveInteger($input['id'] ?? null);
        $branchIds = $this->manageableBranches('manage-menu')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('Tidak ada cabang yang bisa kamu kelola untuk menu.');
        }

        if ($itemId !== null) {
            $item = MenuItem::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($itemId)
                ->first();

            return $item instanceof MenuItem
                ? $item
                : $this->forbidden('Menu ini tidak ditemukan di cabang yang bisa kamu kelola.');
        }

        $lookupName = $this->nullableString($input['lookup_name'] ?? null);

        if ($lookupName === null && $this->hasValue($input, 'name') && $this->hasAnyUpdateField($input, [
            'price',
            'description',
            'category_name',
            'menu_category_id',
            'is_available',
            'track_inventory',
            'stock_quantity',
            'stock_reset_frequency',
            'stock_reset_quantity',
            'customization_options',
        ])) {
            $lookupName = $this->nullableString($input['name']);
        }

        if ($lookupName === null) {
            return $this->needsClarification('Menu mana yang mau diperbarui? Pakai id atau lookup_name berisi nama menu lama.', ['id', 'lookup_name']);
        }

        $branch = $this->resolveBranchForPermission($input, 'manage-menu');

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $item = MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->where(function (Builder $query) use ($lookupName): void {
                $query->whereRaw('LOWER(name) = ?', [Str::lower($lookupName)])
                    ->orWhereRaw('LOWER(slug) = ?', [Str::lower(Str::slug($lookupName))]);
            })
            ->first();

        return $item instanceof MenuItem
            ? $item
            : $this->needsClarification("Menu {$lookupName} tidak ditemukan di cabang {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolvePromo(array $input): PromoVoucher|array
    {
        $branchIds = $this->manageableBranches('manage-orders')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('Tidak ada cabang yang bisa kamu kelola untuk promo.');
        }

        $promoId = $this->positiveInteger($input['id'] ?? null);

        if ($promoId !== null) {
            $promo = PromoVoucher::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($promoId)
                ->first();

            return $promo instanceof PromoVoucher
                ? $promo
                : $this->forbidden('Promo ini tidak ditemukan di cabang yang bisa kamu kelola.');
        }

        $lookup = $this->nullableString($input['lookup_name'] ?? null);

        if ($lookup === null && $this->hasValue($input, 'code') && $this->hasAnyUpdateField($input, [
            'name',
            'description',
            'type',
            'discount_value',
            'max_discount_amount',
            'min_order_amount',
            'usage_limit',
            'per_customer_limit',
            'valid_from',
            'valid_until',
            'channel_scopes',
            'priority',
            'is_active',
        ])) {
            $lookup = $this->nullableString($input['code']);
        }

        if ($lookup === null) {
            return $this->needsClarification('Promo mana yang mau diperbarui? Pakai id atau lookup_name berisi kode/nama promo lama.', ['id', 'lookup_name']);
        }

        $branch = $this->resolveBranchForPermission($input, 'manage-orders');

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $promo = PromoVoucher::query()
            ->where('user_id', (int) $branch->user_id)
            ->where('branch_id', (int) $branch->id)
            ->where(function (Builder $query) use ($lookup): void {
                $query->whereRaw('LOWER(code) = ?', [Str::lower($lookup)])
                    ->orWhereRaw('LOWER(name) = ?', [Str::lower($lookup)]);
            })
            ->first();

        return $promo instanceof PromoVoucher
            ? $promo
            : $this->needsClarification("Promo {$lookup} tidak ditemukan di cabang {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveCategoryForMenuItem(Branch $branch, array $input, bool $createWhenNamed): MenuCategory|array
    {
        $categoryId = $this->positiveInteger($input['menu_category_id'] ?? null);

        if ($categoryId !== null) {
            $category = MenuCategory::query()
                ->where('branch_id', (int) $branch->id)
                ->whereKey($categoryId)
                ->first();

            return $category instanceof MenuCategory
                ? $category
                : $this->needsClarification('Kategori menu yang dipilih tidak ada di cabang ini.', ['menu_category_id']);
        }

        $categoryName = $this->nullableString($input['category_name'] ?? null);

        if ($categoryName === null) {
            return $this->needsClarification('Kategori menu untuk item ini wajib diisi.', ['menu_category_id', 'category_name']);
        }

        $category = MenuCategory::query()
            ->where('branch_id', (int) $branch->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($categoryName)])
            ->first();

        if ($category instanceof MenuCategory) {
            return $category;
        }

        if (! $createWhenNamed) {
            return $this->needsClarification("Kategori {$categoryName} belum ada di cabang {$branch->name}.", ['menu_category_id']);
        }

        return MenuCategory::query()->create([
            'branch_id' => (int) $branch->id,
            'name' => $categoryName,
            'slug' => $this->uniqueCategorySlug((int) $branch->id, $categoryName),
            'sort_order' => 0,
            'is_active' => true,
        ]);
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function promoAttributes(Branch $branch, array $input, ?PromoVoucher $promo = null): array
    {
        $currentCampaignType = $promo?->campaign_type instanceof PromoCampaignType
            ? $promo->campaign_type->value
            : (is_string($promo?->campaign_type) ? $promo->campaign_type : null);

        $campaignType = PromoCampaignType::tryFrom((string) ($input['campaign_type'] ?? $currentCampaignType ?? PromoCampaignType::Voucher->value))
            ?? PromoCampaignType::Voucher;

        $name = $this->nullableString($input['name'] ?? null) ?? $promo?->name;

        if ($name === null) {
            return $this->needsClarification('Nama promo wajib diisi dulu.', ['name']);
        }

        $validFrom = $this->dateValue($input['valid_from'] ?? null, $promo?->valid_from?->toDateString() ?? CarbonImmutable::now()->toDateString());
        $validUntil = $this->dateValue($input['valid_until'] ?? null, $promo?->valid_until?->toDateString());

        if (! $validFrom instanceof CarbonImmutable) {
            return $this->needsClarification('Tanggal mulai promo belum valid.', ['valid_from']);
        }

        if (! $validUntil instanceof CarbonImmutable) {
            return $this->needsClarification('Tanggal selesai promo wajib diisi dulu.', ['valid_until']);
        }

        if ($validUntil->lessThanOrEqualTo($validFrom)) {
            return $this->error('Tanggal selesai promo harus setelah tanggal mulai.');
        }

        $code = $this->nullableString($input['code'] ?? null);

        if ($code !== null) {
            $code = Str::upper($code);
        }

        if ($promo === null && $campaignType === PromoCampaignType::Voucher && $code === null) {
            return $this->needsClarification('Kode voucher wajib diisi untuk promo voucher manual.', ['code']);
        }

        $code ??= $promo?->code ?? $this->automaticPromoCode($branch, $campaignType);

        if ($this->promoCodeExists((int) $branch->user_id, $code, $promo?->id)) {
            return $this->error("Kode promo {$code} sudah dipakai di tenant owner ini.");
        }

        $type = $this->nullableString($input['type'] ?? null) ?? $promo?->type;
        $discountValue = array_key_exists('discount_value', $input)
            ? $this->decimalValue($input['discount_value'])
            : ($promo !== null ? (float) $promo->discount_value : null);

        if (in_array($campaignType, [PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit], true)) {
            if (! in_array($type, ['nominal', 'percent'], true)) {
                return $this->needsClarification('Tipe diskon promo harus nominal atau percent.', ['type']);
            }

            if ($discountValue === null || $discountValue <= 0) {
                return $this->needsClarification('Nilai diskon promo wajib lebih dari 0.', ['discount_value']);
            }
        }

        $requiredItems = $this->requiredItems($input['required_items'] ?? $promo?->trigger_config['required_items'] ?? []);

        if (in_array($campaignType, [PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY], true) && $requiredItems === []) {
            return $this->needsClarification('Promo paket atau buy x get y perlu required_items.', ['required_items']);
        }

        if ($requiredItems !== []) {
            $requiredItemIds = collect($requiredItems)->pluck('menu_item_id')->unique()->values()->all();
            $existingRequiredItemCount = MenuItem::query()
                ->where('branch_id', (int) $branch->id)
                ->whereIn('id', $requiredItemIds)
                ->count();

            if ($existingRequiredItemCount !== count($requiredItemIds)) {
                return $this->needsClarification('Ada required_items yang bukan menu di cabang promo ini.', ['required_items']);
            }
        }

        $triggerConfig = match ($campaignType) {
            PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY => [
                'required_items' => $requiredItems,
            ],
            PromoCampaignType::RepeatVisit => array_filter([
                'required_completed_orders' => $this->positiveInteger($input['required_completed_orders'] ?? $promo?->trigger_config['required_completed_orders'] ?? null),
                'lookback_days' => $this->positiveInteger($input['lookback_days'] ?? $promo?->trigger_config['lookback_days'] ?? null),
            ], fn ($value): bool => $value !== null),
            default => null,
        };

        if ($campaignType === PromoCampaignType::RepeatVisit && empty($triggerConfig['required_completed_orders'])) {
            return $this->needsClarification('Promo repeat order perlu jumlah order selesai minimal.', ['required_completed_orders']);
        }

        $rewardConfig = match ($campaignType) {
            PromoCampaignType::BundlePrice => [
                'bundle_price' => $this->decimalValue($input['bundle_price'] ?? $promo?->reward_config['bundle_price'] ?? null),
            ],
            PromoCampaignType::BuyXGetY => [
                'reward_menu_item_id' => $this->positiveInteger($input['reward_menu_item_id'] ?? $promo?->reward_config['reward_menu_item_id'] ?? null),
                'reward_quantity' => $this->positiveInteger($input['reward_quantity'] ?? $promo?->reward_config['reward_quantity'] ?? 1) ?? 1,
                'discount_percent' => $this->decimalValue($input['reward_discount_percent'] ?? $promo?->reward_config['discount_percent'] ?? 100),
            ],
            default => null,
        };

        if ($campaignType === PromoCampaignType::BundlePrice && (float) ($rewardConfig['bundle_price'] ?? 0) <= 0) {
            return $this->needsClarification('Promo paket perlu harga paket yang lebih dari 0.', ['bundle_price']);
        }

        if ($campaignType === PromoCampaignType::BuyXGetY && empty($rewardConfig['reward_menu_item_id'])) {
            return $this->needsClarification('Promo buy x get y perlu menu reward.', ['reward_menu_item_id']);
        }

        if ($campaignType === PromoCampaignType::BuyXGetY && ! MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->whereKey((int) $rewardConfig['reward_menu_item_id'])
            ->exists()) {
            return $this->needsClarification('Menu reward bukan bagian dari cabang promo ini.', ['reward_menu_item_id']);
        }

        return [
            'user_id' => (int) $branch->user_id,
            'branch_id' => (int) $branch->id,
            'code' => $code,
            'name' => $name,
            'description' => array_key_exists('description', $input)
                ? $this->nullableString($input['description'])
                : $promo?->description,
            'campaign_type' => $campaignType->value,
            'type' => match ($campaignType) {
                PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit => $type,
                PromoCampaignType::BuyXGetY => 'percent',
                PromoCampaignType::BundlePrice => 'nominal',
            },
            'discount_value' => match ($campaignType) {
                PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit => $discountValue,
                PromoCampaignType::BuyXGetY => (float) ($rewardConfig['discount_percent'] ?? 100),
                PromoCampaignType::BundlePrice => 0,
            },
            'max_discount_amount' => in_array($campaignType, [PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit], true)
                ? (array_key_exists('max_discount_amount', $input)
                    ? $this->nullableDecimalValue($input['max_discount_amount'])
                    : $promo?->max_discount_amount)
                : null,
            'min_order_amount' => array_key_exists('min_order_amount', $input)
                ? $this->decimalValue($input['min_order_amount'])
                : (float) ($promo?->min_order_amount ?? 0),
            'usage_limit' => array_key_exists('usage_limit', $input)
                ? $this->positiveInteger($input['usage_limit'])
                : $promo?->usage_limit,
            'per_customer_limit' => array_key_exists('per_customer_limit', $input)
                ? $this->positiveInteger($input['per_customer_limit'])
                : ($promo?->per_customer_limit ?? 1),
            'valid_from' => $validFrom->startOfDay(),
            'valid_until' => $validUntil->endOfDay(),
            'channel_scopes' => $this->channelScopes($input['channel_scopes'] ?? $promo?->channel_scopes ?? []),
            'trigger_config' => $triggerConfig,
            'reward_config' => $rewardConfig,
            'priority' => $this->positiveInteger($input['priority'] ?? $promo?->priority ?? 100) ?? 100,
            'is_active' => $this->booleanValue($input, 'is_active', (bool) ($promo?->is_active ?? true)),
        ];
    }

    private function dateValue(mixed $value, ?string $default = null): ?CarbonImmutable
    {
        $rawValue = $this->nullableString($value) ?? $default;

        if ($rawValue === null) {
            return null;
        }

        try {
            return CarbonImmutable::parse($rawValue);
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * @return array<int, array{menu_item_id: int, quantity: int}>
     */
    private function requiredItems(mixed $items): array
    {
        if (! is_array($items)) {
            return [];
        }

        return collect($items)
            ->map(function (mixed $item): ?array {
                if (! is_array($item)) {
                    return null;
                }

                $menuItemId = $this->positiveInteger($item['menu_item_id'] ?? null);
                $quantity = $this->positiveInteger($item['quantity'] ?? null);

                if ($menuItemId === null || $quantity === null) {
                    return null;
                }

                return [
                    'menu_item_id' => $menuItemId,
                    'quantity' => $quantity,
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @return array<int, string>
     */
    private function channelScopes(mixed $scopes): array
    {
        if (! is_array($scopes)) {
            return [];
        }

        $allowed = collect(OrderSource::cases())
            ->map(fn (OrderSource $source): string => $source->value)
            ->all();

        return collect($scopes)
            ->map(fn (mixed $scope): string => (string) $scope)
            ->filter(fn (string $scope): bool => in_array($scope, $allowed, true))
            ->unique()
            ->values()
            ->all();
    }

    private function ownedBranchNameExists(string $name, ?int $ignoreId = null): bool
    {
        return Branch::query()
            ->where('user_id', (int) $this->user->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function tableCodeExists(int $branchId, string $code, ?int $ignoreId = null): bool
    {
        return DiningTable::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(code) = ?', [Str::lower($code)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function categoryNameExists(int $branchId, string $name, ?int $ignoreId = null): bool
    {
        return MenuCategory::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function menuItemNameExists(int $branchId, string $name, ?int $ignoreId = null): bool
    {
        return MenuItem::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function promoCodeExists(int $ownerId, string $code, ?int $ignoreId = null): bool
    {
        return PromoVoucher::query()
            ->where('user_id', $ownerId)
            ->whereRaw('LOWER(code) = ?', [Str::lower($code)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function uniqueBranchSlug(string $name, ?int $ignoreId = null): string
    {
        return $this->uniqueSlug(
            base: $name,
            fallback: 'branch',
            query: Branch::query()->where('user_id', (int) $this->user->id),
            ignoreId: $ignoreId,
        );
    }

    private function uniqueCategorySlug(int $branchId, string $name, ?int $ignoreId = null): string
    {
        return $this->uniqueSlug(
            base: $name,
            fallback: 'category',
            query: MenuCategory::query()->where('branch_id', $branchId),
            ignoreId: $ignoreId,
        );
    }

    private function uniqueMenuItemSlug(int $branchId, string $name, ?int $ignoreId = null): string
    {
        return $this->uniqueSlug(
            base: $name,
            fallback: 'item',
            query: MenuItem::query()->where('branch_id', $branchId),
            ignoreId: $ignoreId,
        );
    }

    private function uniqueSlug(string $base, string $fallback, Builder $query, ?int $ignoreId = null): string
    {
        $baseSlug = Str::slug($base);

        if ($baseSlug === '') {
            $baseSlug = $fallback;
        }

        $slug = $baseSlug;
        $counter = 1;

        while ((clone $query)
            ->where('slug', $slug)
            ->when($ignoreId !== null, fn (Builder $builder) => $builder->whereKeyNot($ignoreId))
            ->exists()) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }

    private function uniqueQrToken(): string
    {
        do {
            $token = Str::lower(Str::random(40));
        } while (DiningTable::query()->where('qr_token', $token)->exists());

        return $token;
    }

    private function automaticPromoCode(Branch $branch, PromoCampaignType $campaignType): string
    {
        $prefix = match ($campaignType) {
            PromoCampaignType::BundlePrice => 'BUNDLE',
            PromoCampaignType::BuyXGetY => 'BONUS',
            PromoCampaignType::RepeatVisit => 'BALIK',
            PromoCampaignType::Voucher => 'PROMO',
        };

        do {
            $candidate = sprintf('%s%s', $prefix, random_int(1000, 9999));
        } while ($this->promoCodeExists((int) $branch->user_id, $candidate));

        return $candidate;
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function shouldUpdateName(array $input): bool
    {
        return $this->hasValue($input, 'name')
            && ($this->hasValue($input, 'lookup_name') || $this->positiveInteger($input['id'] ?? null) !== null);
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<int, string>  $fields
     */
    private function hasAnyUpdateField(array $input, array $fields): bool
    {
        foreach ($fields as $field) {
            if (array_key_exists($field, $input)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function hasValue(array $input, string $key): bool
    {
        if (! array_key_exists($key, $input)) {
            return false;
        }

        $value = $input[$key];

        return $value !== null && (! is_string($value) || trim($value) !== '');
    }

    private function nullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $string = trim((string) $value);

        return $string === '' ? null : $string;
    }

    private function integerValue(mixed $value, int $default): int
    {
        if ($value === null || $value === '') {
            return $default;
        }

        return (int) $value;
    }

    private function positiveInteger(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        $integer = (int) $value;

        return $integer > 0 ? $integer : null;
    }

    private function decimalValue(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (is_string($value)) {
            $value = trim(str_ireplace('rp', '', $value));
            $value = preg_replace('/\s+/', '', $value) ?? $value;

            if (preg_match('/^\d{1,3}(\.\d{3})+(,\d+)?$/', $value) === 1) {
                $value = str_replace(',', '.', str_replace('.', '', $value));
            } elseif (preg_match('/^\d{1,3}(,\d{3})+(\.\d+)?$/', $value) === 1) {
                $value = str_replace(',', '', $value);
            } elseif (str_contains($value, ',') && ! str_contains($value, '.')) {
                $value = str_replace(',', '.', $value);
            }
        }

        return round((float) $value, 2);
    }

    private function nullableDecimalValue(mixed $value): ?float
    {
        return $value === null || $value === '' ? null : $this->decimalValue($value);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function booleanValue(array $input, string $key, bool $default): bool
    {
        if (! array_key_exists($key, $input)) {
            return $default;
        }

        $value = $input[$key];

        if (is_bool($value)) {
            return $value;
        }

        if (is_numeric($value)) {
            return (int) $value === 1;
        }

        return in_array(Str::lower(trim((string) $value)), ['1', 'true', 'yes', 'ya', 'aktif', 'active'], true);
    }

    private function stockResetFrequency(mixed $value): ?StockResetFrequency
    {
        $frequency = $this->nullableString($value);

        return $frequency === null ? null : StockResetFrequency::tryFrom($frequency);
    }

    /**
     * @return array<int, array{label: string, values: array<int, string>}>
     */
    private function customizationOptions(mixed $value): array
    {
        if ($value === null || $value === '') {
            return [];
        }

        if (is_array($value)) {
            return collect($value)
                ->map(function (mixed $option): ?array {
                    if (! is_array($option)) {
                        return null;
                    }

                    $label = $this->nullableString($option['label'] ?? null);
                    $values = collect($option['values'] ?? [])
                        ->map(fn (mixed $item): ?string => $this->nullableString($item))
                        ->filter()
                        ->unique()
                        ->values()
                        ->all();

                    return $label !== null && $values !== []
                        ? ['label' => $label, 'values' => $values]
                        : null;
                })
                ->filter()
                ->values()
                ->all();
        }

        $lines = preg_split('/\r\n|\r|\n/', (string) $value) ?: [];

        return collect($lines)
            ->map(fn (string $line): string => trim($line))
            ->filter()
            ->map(function (string $line): ?array {
                preg_match_all('/\[([^\]]+)\]/', $line, $matches);

                if (count($matches[1]) >= 2) {
                    $parts = collect($matches[1])
                        ->map(fn (string $part): string => trim($part))
                        ->filter()
                        ->values();

                    $label = $parts->first();
                    $values = $parts->slice(1)->unique()->values()->all();

                    return is_string($label) && $label !== '' && $values !== []
                        ? ['label' => $label, 'values' => $values]
                        : null;
                }

                [$rawLabel, $rawValues] = array_pad(explode(':', $line, 2), 2, '');
                $label = trim($rawLabel);
                $values = collect(explode(',', $rawValues))
                    ->map(fn (string $item): string => trim($item))
                    ->filter()
                    ->unique()
                    ->values()
                    ->all();

                return $label !== '' && $values !== []
                    ? ['label' => $label, 'values' => $values]
                    : null;
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @param  array<int, string>  $missingFields
     * @param  array<string, mixed>  $details
     * @return array<string, mixed>
     */
    private function needsClarification(string $message, array $missingFields = [], array $details = []): array
    {
        return [
            'ok' => false,
            'needs_clarification' => true,
            'message' => $message,
            'missing_fields' => $missingFields,
            'details' => $details,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function forbidden(string $message): array
    {
        return [
            'ok' => false,
            'forbidden' => true,
            'message' => $message,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function error(string $message): array
    {
        return [
            'ok' => false,
            'message' => $message,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function deleteBlocked(string $resource): array
    {
        return [
            'ok' => false,
            'confirmation_required' => true,
            'resource' => $resource,
            'message' => 'Delete tidak dijalankan dari chat AI karena berisiko menghapus data operasional. Minta owner konfirmasi dan lakukan hapus dari halaman terkait.',
        ];
    }

    /**
     * @param  array<string, mixed>  $details
     * @return array<string, mixed>
     */
    private function success(
        string $action,
        string $resource,
        int $id,
        string $name,
        string $message,
        string $url,
        array $details = [],
    ): array {
        return [
            'ok' => true,
            'action' => $action,
            'resource' => $resource,
            'id' => $id,
            'name' => $name,
            'url' => $url,
            'message' => $message,
            'details' => $details,
        ];
    }
}
