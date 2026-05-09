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
use App\Support\BranchUrlScope;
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
            return $this->needsClarification('The action is not clear yet. Choose create, update, or delete.', ['action']);
        }

        if ($resource === null) {
            return $this->needsClarification('The resource is not clear yet. Choose branch, dining table, menu category, menu item, or promo.', ['resource']);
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
                default => $this->needsClarification('This resource is not supported yet.', ['resource']),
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
                return $this->needsClarification('Branch name is required first.', ['name']);
            }

            if ($this->ownedBranchNameExists($name)) {
                return $this->error('A branch with that name already exists in this owner account.');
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
                message: "Branch {$branch->name} was created.",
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
                return $this->error('A branch with that name already exists in this owner account.');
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
            return $this->needsClarification('Which part of this branch should be updated?', ['name', 'phone', 'address', 'is_active']);
        }

        $branch->update($updates);

        return $this->success(
            action: 'update',
            resource: 'branch',
            id: (int) $branch->id,
            name: $branch->refresh()->name,
            message: "Branch {$branch->name} was updated.",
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
            if ($this->arrayList($input['branch_targets'] ?? null) !== []) {
                return $this->createDiningTablesForBranchTargets($input);
            }

            $branch = $this->resolveBranchForPermission($input, 'manage-tables');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $specs = $this->diningTableCreationSpecs($input);

            if ($this->isToolResponse($specs)) {
                return $specs;
            }

            return $this->createDiningTables($branch, $specs);
        }

        $table = $this->resolveDiningTable($input);

        if (! $table instanceof DiningTable) {
            return $table;
        }

        if (! $this->user->hasBranchPermission((int) $table->branch_id, 'manage-tables')) {
            return $this->forbidden('You do not have manage-tables access for this dining table.');
        }

        $updates = [];

        if ($this->hasValue($input, 'code')) {
            $newCode = Str::upper((string) $input['code']);

            if ($newCode !== $table->code) {
                if ($this->tableCodeExists((int) $table->branch_id, $newCode, (int) $table->id)) {
                    return $this->error("Table {$newCode} already exists in this branch.");
                }

                $updates['code'] = $newCode;
            }
        }

        if (array_key_exists('seats', $input)) {
            $seats = $this->integerValue($input['seats'] ?? null, (int) $table->seats);

            if ($seats < 1 || $seats > 20) {
                return $this->error('Table seats must be between 1 and 20.');
            }

            $updates['seats'] = $seats;
        }

        if ($this->hasValue($input, 'status')) {
            $status = (string) $input['status'];

            if (! in_array($status, self::TABLE_STATUSES, true)) {
                return $this->error('Table status must be one of: available, occupied, reserved, maintenance.');
            }

            $updates['status'] = $status;
        }

        if ($updates === []) {
            return $this->needsClarification('Which part of this table should be updated?', ['code', 'seats', 'status']);
        }

        $table->update($updates);
        $table->refresh();

        return $this->success(
            action: 'update',
            resource: 'dining_table',
            id: (int) $table->id,
            name: $table->code,
            message: "Dining table {$table->code} was updated.",
            url: route('dining-tables.index', BranchUrlScope::query((int) $table->branch_id), false),
            details: [
                'branch_id' => (int) $table->branch_id,
                'seats' => (int) $table->seats,
                'status' => $table->status,
            ],
        );
    }

    /**
     * Build one or more dining table creation specs from a tool request.
     *
     * @param  array<string, mixed>  $input
     * @return array<int, array{code: string, seats: int, status: string}>|array<string, mixed>
     */
    private function diningTableCreationSpecs(array $input): array
    {
        $specs = [];
        $defaultSeats = $this->integerValue($input['seats'] ?? null, 4);
        $defaultStatus = $this->nullableString($input['status'] ?? null) ?? 'available';

        $tableGroups = $this->arrayList($input['table_groups'] ?? null);

        foreach ($tableGroups as $rawGroup) {
            $group = $this->arrayFromMixed($rawGroup);

            if ($group === null) {
                return $this->error('Each table group must be an object with codes or a code range.');
            }

            $groupSeats = $this->integerValue($group['seats'] ?? null, $defaultSeats);
            $groupStatus = $this->nullableString($group['status'] ?? null) ?? $defaultStatus;
            $codes = $this->tableCodesFromInput($group);

            if ($this->isToolResponse($codes)) {
                return $codes;
            }

            $error = $this->appendDiningTableSpecs($specs, $codes, $groupSeats, $groupStatus);

            if ($error !== null) {
                return $error;
            }
        }

        $topLevelCodes = $this->tableCodesFromInput($input);

        if ($this->isToolResponse($topLevelCodes)) {
            return $topLevelCodes;
        }

        if ($topLevelCodes !== []) {
            $error = $this->appendDiningTableSpecs($specs, $topLevelCodes, $defaultSeats, $defaultStatus);

            if ($error !== null) {
                return $error;
            }
        }

        if ($specs === []) {
            return $this->needsClarification('Add a table code first, for example A1. For bulk creation, send table_groups or code_ranges.', ['code']);
        }

        return $specs;
    }

    /**
     * @param  array<int, array{code: string, seats: int, status: string}>  $specs
     * @return array<string, mixed>
     */
    private function createDiningTables(Branch $branch, array $specs): array
    {
        $validationError = $this->validateDiningTableCreation($branch, $specs);

        if ($validationError !== null) {
            return $validationError;
        }

        $createdTables = $this->persistDiningTables($branch, $specs);

        /** @var DiningTable $firstTable */
        $firstTable = $createdTables->first();
        $createdCount = $createdTables->count();
        $createdCodes = $createdTables
            ->pluck('code')
            ->map(fn (string $code): string => Str::upper($code))
            ->values()
            ->all();
        $message = $createdCount === 1
            ? "Dining table {$firstTable->code} was created in {$branch->name}."
            : "Created {$createdCount} dining tables in {$branch->name}: ".$this->summarizeTableCodes($createdCodes).'.';

        return $this->success(
            action: 'create',
            resource: 'dining_table',
            id: (int) $firstTable->id,
            name: $createdCount === 1 ? $firstTable->code : "{$createdCount} dining tables",
            message: $message,
            url: route('dining-tables.index', BranchUrlScope::query($branch), false),
            details: [
                'branch_id' => (int) $branch->id,
                'branch_name' => $branch->name,
                'created_count' => $createdCount,
                'created_tables' => $createdTables
                    ->map(fn (DiningTable $table): array => [
                        'id' => (int) $table->id,
                        'code' => $table->code,
                        'qr_url' => route('qr-menu.show', ['dining_table' => $table->qr_token], false),
                        'seats' => (int) $table->seats,
                        'status' => $table->status,
                    ])
                    ->all(),
            ],
        );
    }

    /**
     * Create dining table batches for multiple branches in one guarded request.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function createDiningTablesForBranchTargets(array $input): array
    {
        $branchSpecs = [];

        foreach ($this->arrayList($input['branch_targets'] ?? null) as $rawTarget) {
            $target = $this->branchTargetFromMixed($rawTarget);

            if ($target === null) {
                return $this->error('Each branch target must include branch_id or branch_name.');
            }

            $targetInput = $this->branchTargetInput($input, $target);
            $branch = $this->resolveBranchForPermission($targetInput, 'manage-tables');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $specs = $this->diningTableCreationSpecs($targetInput);

            if ($this->isToolResponse($specs)) {
                return $specs;
            }

            $branchKey = (string) $branch->id;

            if (! isset($branchSpecs[$branchKey])) {
                $branchSpecs[$branchKey] = [
                    'branch' => $branch,
                    'specs' => [],
                ];
            }

            array_push($branchSpecs[$branchKey]['specs'], ...$specs);
        }

        if ($branchSpecs === []) {
            return $this->needsClarification('Which branches should receive these tables?', ['branch_targets']);
        }

        foreach ($branchSpecs as $branchSpec) {
            /** @var Branch $branch */
            $branch = $branchSpec['branch'];
            $validationError = $this->validateDiningTableCreation($branch, $branchSpec['specs']);

            if ($validationError !== null) {
                return $validationError;
            }
        }

        $createdByBranch = collect($branchSpecs)
            ->map(function (array $branchSpec): array {
                /** @var Branch $branch */
                $branch = $branchSpec['branch'];
                $createdTables = $this->persistDiningTables($branch, $branchSpec['specs']);
                $createdCodes = $createdTables
                    ->pluck('code')
                    ->map(fn (string $code): string => Str::upper($code))
                    ->values()
                    ->all();

                return [
                    'branch' => $branch,
                    'created_tables' => $createdTables,
                    'created_codes' => $createdCodes,
                ];
            })
            ->values();

        $createdCount = (int) $createdByBranch
            ->sum(fn (array $branchResult): int => $branchResult['created_tables']->count());
        $firstBranchResult = $createdByBranch->first();
        /** @var DiningTable $firstTable */
        $firstTable = $firstBranchResult['created_tables']->first();
        $branchSummaries = $createdByBranch
            ->map(function (array $branchResult): string {
                /** @var Branch $branch */
                $branch = $branchResult['branch'];

                return $branch->name.' ('.$this->summarizeTableCodes($branchResult['created_codes']).')';
            })
            ->all();

        return $this->success(
            action: 'create',
            resource: 'dining_table',
            id: (int) $firstTable->id,
            name: "{$createdCount} dining tables",
            message: "Created {$createdCount} dining tables across ".$createdByBranch->count().' branches: '.implode('; ', $branchSummaries).'.',
            url: route('dining-tables.index', BranchUrlScope::query($firstBranchResult['branch']), false),
            details: [
                'created_count' => $createdCount,
                'branch_count' => $createdByBranch->count(),
                'branches' => $createdByBranch
                    ->map(function (array $branchResult): array {
                        /** @var Branch $branch */
                        $branch = $branchResult['branch'];

                        return [
                            'branch_id' => (int) $branch->id,
                            'branch_name' => $branch->name,
                            'created_count' => $branchResult['created_tables']->count(),
                            'created_tables' => $branchResult['created_tables']
                                ->map(fn (DiningTable $table): array => [
                                    'id' => (int) $table->id,
                                    'code' => $table->code,
                                    'qr_url' => route('qr-menu.show', ['dining_table' => $table->qr_token], false),
                                    'seats' => (int) $table->seats,
                                    'status' => $table->status,
                                ])
                                ->all(),
                        ];
                    })
                    ->all(),
            ],
        );
    }

    /**
     * @param  array<int, array{code: string, seats: int, status: string}>  $specs
     * @return array<string, mixed>|null
     */
    private function validateDiningTableCreation(Branch $branch, array $specs): ?array
    {
        $normalizedCodes = collect($specs)
            ->pluck('code')
            ->map(fn (string $code): string => Str::lower($code))
            ->values();
        $duplicateCodes = $normalizedCodes
            ->duplicates()
            ->map(fn (string $code): string => Str::upper($code))
            ->unique()
            ->values()
            ->all();

        if ($duplicateCodes !== []) {
            return $this->error('Duplicate table codes were requested for '.$branch->name.': '.implode(', ', $duplicateCodes).'.');
        }

        $existingCodes = DiningTable::query()
            ->where('branch_id', (int) $branch->id)
            ->whereIn(DB::raw('LOWER(code)'), $normalizedCodes->all())
            ->pluck('code')
            ->map(fn (string $code): string => Str::upper($code))
            ->values()
            ->all();

        if ($existingCodes !== []) {
            return $this->error('These tables already exist in '.$branch->name.': '.implode(', ', $existingCodes).'.');
        }

        return null;
    }

    /**
     * @param  array<int, array{code: string, seats: int, status: string}>  $specs
     * @return Collection<int, DiningTable>
     */
    private function persistDiningTables(Branch $branch, array $specs): Collection
    {
        return collect($specs)
            ->map(function (array $spec) use ($branch): DiningTable {
                return DiningTable::query()->create([
                    'branch_id' => (int) $branch->id,
                    'code' => $spec['code'],
                    'qr_token' => $this->uniqueQrToken(),
                    'seats' => $spec['seats'],
                    'status' => $spec['status'],
                ]);
            })
            ->values();
    }

    /**
     * @return array<string, mixed>|null
     */
    private function branchTargetFromMixed(mixed $value): ?array
    {
        if (is_string($value)) {
            $branchName = $this->nullableString($value);

            return $branchName === null ? null : ['branch_name' => $branchName];
        }

        $target = $this->arrayFromMixed($value);

        if ($target === null) {
            return null;
        }

        if ($this->positiveInteger($target['branch_id'] ?? null) === null
            && $this->nullableString($target['branch_name'] ?? null) === null) {
            return null;
        }

        return $target;
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<string, mixed>  $target
     * @return array<string, mixed>
     */
    private function branchTargetInput(array $input, array $target): array
    {
        $targetInput = $input;
        unset($targetInput['branch_targets'], $targetInput['branch_id'], $targetInput['branch_name']);

        foreach ([
            'branch_id',
            'branch_name',
            'code',
            'code_range',
            'table_codes',
            'code_ranges',
            'table_groups',
            'prefix',
            'start_number',
            'end_number',
            'seats',
            'status',
            'menu_items',
        ] as $key) {
            if (array_key_exists($key, $target) && $this->hasBranchTargetValue($target[$key])) {
                $targetInput[$key] = $target[$key];
            }
        }

        return $targetInput;
    }

    private function hasBranchTargetValue(mixed $value): bool
    {
        if ($value === null) {
            return false;
        }

        if (is_string($value)) {
            return trim($value) !== '';
        }

        if (is_array($value)) {
            return $value !== [];
        }

        return true;
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<int, string>|array<string, mixed>
     */
    private function tableCodesFromInput(array $input): array
    {
        $codes = [];

        foreach ($this->arrayList($input['table_codes'] ?? null) as $rawCode) {
            $code = $this->nullableString($rawCode);

            if ($code !== null) {
                $codes[] = $code;
            }
        }

        foreach ($this->arrayList($input['code_ranges'] ?? null) as $rawRange) {
            $expandedCodes = $this->expandedTableCodeRange($this->nullableString($rawRange));

            if (is_string($expandedCodes)) {
                return $this->error($expandedCodes);
            }

            if ($expandedCodes !== null) {
                array_push($codes, ...$expandedCodes);
            }
        }

        $singleRange = $this->expandedTableCodeRange($this->nullableString($input['code_range'] ?? null));

        if (is_string($singleRange)) {
            return $this->error($singleRange);
        }

        if ($singleRange !== null) {
            array_push($codes, ...$singleRange);
        }

        $prefix = $this->nullableString($input['prefix'] ?? null);
        $startNumber = $this->positiveInteger($input['start_number'] ?? null);
        $endNumber = $this->positiveInteger($input['end_number'] ?? null);

        if ($prefix !== null || $startNumber !== null || $endNumber !== null) {
            if ($prefix === null || $startNumber === null || $endNumber === null) {
                return $this->needsClarification('Table ranges need prefix, start_number, and end_number.', ['prefix', 'start_number', 'end_number']);
            }

            $generatedCodes = $this->generateTableCodeRange($prefix, $startNumber, $endNumber);

            if (is_string($generatedCodes)) {
                return $this->error($generatedCodes);
            }

            array_push($codes, ...$generatedCodes);
        }

        if ($codes === []) {
            $rawCode = $this->nullableString($input['code'] ?? $input['name'] ?? null);

            if ($rawCode !== null) {
                $expandedCodes = $this->expandedTableCodeRange($rawCode);

                if (is_string($expandedCodes)) {
                    return $this->error($expandedCodes);
                }

                array_push($codes, ...($expandedCodes ?? [$rawCode]));
            }
        }

        return $codes;
    }

    /**
     * @param  array<int, array{code: string, seats: int, status: string}>  $specs
     * @param  array<int, string>  $codes
     * @return array<string, mixed>|null
     */
    private function appendDiningTableSpecs(array &$specs, array $codes, int $seats, string $status): ?array
    {
        if ($codes === []) {
            return $this->needsClarification('Add at least one table code or table range.', ['code']);
        }

        if ($seats < 1 || $seats > 20) {
            return $this->error('Table seats must be between 1 and 20.');
        }

        if (! in_array($status, self::TABLE_STATUSES, true)) {
            return $this->error('Table status must be one of: available, occupied, reserved, maintenance.');
        }

        foreach ($codes as $rawCode) {
            $code = $this->nullableString($rawCode);

            if ($code === null) {
                return $this->needsClarification('Every table needs a code, for example A1.', ['code']);
            }

            $code = Str::upper($code);

            if (mb_strlen($code) > 20) {
                return $this->error("Table code {$code} is too long. Use 20 characters or fewer.");
            }

            $specs[] = [
                'code' => $code,
                'seats' => $seats,
                'status' => $status,
            ];
        }

        return null;
    }

    /**
     * @return array<int, string>|string|null
     */
    private function expandedTableCodeRange(?string $value): array|string|null
    {
        if ($value === null) {
            return null;
        }

        $normalizedValue = str_replace(['–', '—'], '-', $value);
        $rangePattern = '/^\s*([a-z]+)(\d+)\s*(?:-|to|until|through|sampai|sampe|hingga|sd|s\/d)\s*([a-z]+)?(\d+)\s*$/i';

        if (preg_match($rangePattern, $normalizedValue, $matches) !== 1) {
            return null;
        }

        $startPrefix = Str::upper($matches[1]);
        $endPrefix = Str::upper($matches[3] !== '' ? $matches[3] : $matches[1]);

        if ($startPrefix !== $endPrefix) {
            return "Table ranges must use the same prefix. Received {$matches[1]} and {$matches[3]}.";
        }

        $shouldPreservePadding = str_starts_with($matches[2], '0')
            || str_starts_with($matches[4], '0');

        return $this->generateTableCodeRange(
            prefix: $startPrefix,
            startNumber: (int) $matches[2],
            endNumber: (int) $matches[4],
            numberWidth: $shouldPreservePadding ? max(strlen($matches[2]), strlen($matches[4])) : 0,
        );
    }

    /**
     * @return array<int, string>|string
     */
    private function generateTableCodeRange(string $prefix, int $startNumber, int $endNumber, int $numberWidth = 0): array|string
    {
        $cleanPrefix = Str::upper($this->nullableString($prefix) ?? '');

        if ($cleanPrefix === '') {
            return 'Table ranges need a code prefix, for example A.';
        }

        if ($startNumber < 1 || $endNumber < 1) {
            return 'Table range numbers must be positive.';
        }

        if ($endNumber < $startNumber) {
            return 'Table range end_number must be greater than or equal to start_number.';
        }

        $count = $endNumber - $startNumber + 1;

        if ($count > 100) {
            return 'Create up to 100 tables at a time.';
        }

        return collect(range($startNumber, $endNumber))
            ->map(fn (int $number): string => $cleanPrefix.($numberWidth > 0
                ? str_pad((string) $number, $numberWidth, '0', STR_PAD_LEFT)
                : (string) $number))
            ->all();
    }

    /**
     * @param  array<int, string>  $codes
     */
    private function summarizeTableCodes(array $codes): string
    {
        if (count($codes) <= 12) {
            return implode(', ', $codes);
        }

        return implode(', ', array_slice($codes, 0, 6)).', ... '.implode(', ', array_slice($codes, -3));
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
                return $this->needsClarification('Menu category name is required first.', ['name']);
            }

            if ($this->categoryNameExists((int) $branch->id, $name)) {
                return $this->error("Category {$name} already exists in branch {$branch->name}.");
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
                message: "Menu category {$category->name} was created.",
                url: route('menu.index', BranchUrlScope::query($branch, ['tab' => 'categories']), false),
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
            return $this->forbidden('You do not have manage-menu access for this category.');
        }

        $updates = [];

        if ($this->hasValue($input, 'name')) {
            $name = (string) $input['name'];

            if ($name !== $category->name) {
                if ($this->categoryNameExists((int) $category->branch_id, $name, (int) $category->id)) {
                    return $this->error("Category {$name} already exists in this branch.");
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
            return $this->needsClarification('Which part of this category should be updated?', ['name', 'sort_order', 'is_active']);
        }

        $category->update($updates);
        $category->refresh();

        return $this->success(
            action: 'update',
            resource: 'menu_category',
            id: (int) $category->id,
            name: $category->name,
            message: "Menu category {$category->name} was updated.",
            url: route('menu.index', BranchUrlScope::query((int) $category->branch_id, ['tab' => 'categories']), false),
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
            if ($this->arrayList($input['menu_items'] ?? null) !== []
                || $this->arrayList($input['branch_targets'] ?? null) !== []) {
                return $this->createMenuItemsForTargets($input);
            }

            $branch = $this->resolveBranchForPermission($input, 'manage-menu');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $name = $this->nullableString($input['name'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Menu item name is required first.', ['name']);
            }

            if (! $this->hasValue($input, 'price')) {
                return $this->needsClarification('Menu item price is required first.', ['price']);
            }

            $category = $this->resolveCategoryForMenuItem($branch, $input, createWhenNamed: true);

            if (! $category instanceof MenuCategory) {
                return $category;
            }

            if ($this->menuItemNameExists((int) $branch->id, $name)) {
                return $this->error("Menu item {$name} already exists in branch {$branch->name}.");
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
                message: "Menu item {$item->name} was created in category {$category->name}.",
                url: route('menu.index', BranchUrlScope::query($branch, ['tab' => 'items']), false),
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
            return $this->forbidden('You do not have manage-menu access for this menu item.');
        }

        $updates = [];

        if ($this->shouldUpdateName($input)) {
            $name = (string) $input['name'];

            if ($name !== $item->name) {
                if ($this->menuItemNameExists((int) $item->branch_id, $name, (int) $item->id)) {
                    return $this->error("Menu item {$name} already exists in this branch.");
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
                return $this->error('Menu item price cannot be negative.');
            }

            $updates['price'] = $price;
        }

        if ($this->hasValue($input, 'menu_category_id') || $this->hasValue($input, 'category_name')) {
            $branch = Branch::query()->find((int) $item->branch_id);
            $category = $branch instanceof Branch
                ? $this->resolveCategoryForMenuItem($branch, $input, createWhenNamed: true)
                : $this->error('Menu branch was not found.');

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
            return $this->needsClarification('Which part of this menu item should be updated?', ['name', 'price', 'description', 'category_name', 'is_available', 'stock_quantity']);
        }

        $item->update($updates);
        $item->refresh();

        return $this->success(
            action: 'update',
            resource: 'menu_item',
            id: (int) $item->id,
            name: $item->name,
            message: "Menu item {$item->name} was updated.",
            url: route('menu.index', BranchUrlScope::query((int) $item->branch_id, ['tab' => 'items']), false),
            details: [
                'branch_id' => (int) $item->branch_id,
                'menu_category_id' => (int) $item->menu_category_id,
                'price' => (float) $item->price,
                'is_available' => (bool) $item->is_available,
            ],
        );
    }

    /**
     * Create menu item batches for one or more branches in one guarded request.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function createMenuItemsForTargets(array $input): array
    {
        $branchSpecs = [];
        $branchTargets = $this->arrayList($input['branch_targets'] ?? null);

        if ($branchTargets === []) {
            $branch = $this->resolveBranchForPermission($input, 'manage-menu');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $specs = $this->menuItemCreationSpecs($input, $branch);

            if ($this->isToolResponse($specs)) {
                return $specs;
            }

            $branchSpecs[(string) $branch->id] = [
                'branch' => $branch,
                'specs' => $specs,
            ];
        }

        foreach ($branchTargets as $rawTarget) {
            $target = $this->branchTargetFromMixed($rawTarget);

            if ($target === null) {
                return $this->error('Each branch target must include branch_id or branch_name.');
            }

            $targetInput = $this->branchTargetInput($input, $target);
            $branch = $this->resolveBranchForPermission($targetInput, 'manage-menu');

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $specs = $this->menuItemCreationSpecs($targetInput, $branch);

            if ($this->isToolResponse($specs)) {
                return $specs;
            }

            $branchSpecs[(string) $branch->id] = [
                'branch' => $branch,
                'specs' => $specs,
            ];
        }

        foreach ($branchSpecs as $branchSpec) {
            /** @var Branch $branch */
            $branch = $branchSpec['branch'];
            $validationError = $this->validateMenuItemCreation($branch, $branchSpec['specs']);

            if ($validationError !== null) {
                return $validationError;
            }
        }

        $createdByBranch = collect($branchSpecs)
            ->map(function (array $branchSpec): array {
                /** @var Branch $branch */
                $branch = $branchSpec['branch'];
                $createdItems = $this->persistMenuItems($branch, $branchSpec['specs']);

                return [
                    'branch' => $branch,
                    'created_items' => $createdItems,
                ];
            })
            ->values();

        $createdCount = (int) $createdByBranch
            ->sum(fn (array $branchResult): int => $branchResult['created_items']->count());
        $firstBranchResult = $createdByBranch->first();
        /** @var MenuItem $firstItem */
        $firstItem = $firstBranchResult['created_items']->first();
        $branchSummaries = $createdByBranch
            ->map(function (array $branchResult): string {
                /** @var Branch $branch */
                $branch = $branchResult['branch'];
                $itemNames = $branchResult['created_items']
                    ->pluck('name')
                    ->values()
                    ->all();

                return $branch->name.' ('.$this->summarizeNames($itemNames).')';
            })
            ->all();

        return $this->success(
            action: 'create',
            resource: 'menu_item',
            id: (int) $firstItem->id,
            name: "{$createdCount} menu items",
            message: "Created {$createdCount} menu items across ".$createdByBranch->count().' branches: '.implode('; ', $branchSummaries).'.',
            url: route('menu.index', BranchUrlScope::query($firstBranchResult['branch'], ['tab' => 'items']), false),
            details: [
                'created_count' => $createdCount,
                'branch_count' => $createdByBranch->count(),
                'branches' => $createdByBranch
                    ->map(function (array $branchResult): array {
                        /** @var Branch $branch */
                        $branch = $branchResult['branch'];

                        return [
                            'branch_id' => (int) $branch->id,
                            'branch_name' => $branch->name,
                            'currency_code' => $branch->currency_code,
                            'created_count' => $branchResult['created_items']->count(),
                            'created_items' => $branchResult['created_items']
                                ->map(fn (MenuItem $item): array => [
                                    'id' => (int) $item->id,
                                    'name' => $item->name,
                                    'category_name' => $item->category?->name,
                                    'price' => (float) $item->price,
                                    'customization_options' => $item->customization_options ?? [],
                                    'is_available' => (bool) $item->is_available,
                                ])
                                ->all(),
                        ];
                    })
                    ->all(),
            ],
        );
    }

    /**
     * @return array<int, array<string, mixed>>|array<string, mixed>
     */
    private function menuItemCreationSpecs(array $input, Branch $branch): array
    {
        $rawItems = $this->arrayList($input['menu_items'] ?? null);

        if ($rawItems === []) {
            $rawItems = [$input];
        }

        $useDefaultPrices = $this->booleanValue($input, 'use_default_prices', false);
        $specs = [];

        foreach ($rawItems as $rawItem) {
            $item = $this->arrayFromMixed($rawItem);

            if ($item === null) {
                return $this->error('Each menu item must be an object with a name.');
            }

            $name = $this->nullableString($item['name'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Menu item name is required first.', ['name']);
            }

            $categoryName = $this->nullableString($item['category_name'] ?? $input['category_name'] ?? null)
                ?? $this->defaultMenuCategoryName($name);
            $hasExplicitPrice = $this->hasValue($item, 'price') || $this->hasValue($input, 'price');

            if (! $hasExplicitPrice && ! $useDefaultPrices) {
                return $this->needsClarification('Menu item price is required first.', ['price']);
            }

            $price = $hasExplicitPrice
                ? $this->decimalValue($item['price'] ?? $input['price'] ?? null)
                : $this->defaultMenuItemPrice($branch, $name, $categoryName);

            if ($price < 0) {
                return $this->error('Menu item price cannot be negative.');
            }

            $trackInventory = $this->booleanValue($item, 'track_inventory', $this->booleanValue($input, 'track_inventory', false));

            $specs[] = [
                'name' => $name,
                'category_name' => $categoryName,
                'description' => $this->nullableString($item['description'] ?? $input['description'] ?? null),
                'price' => $price,
                'is_available' => $this->booleanValue($item, 'is_available', $this->booleanValue($input, 'is_available', true)),
                'track_inventory' => $trackInventory,
                'stock_quantity' => $trackInventory
                    ? $this->integerValue($item['stock_quantity'] ?? $input['stock_quantity'] ?? null, 0)
                    : null,
                'customization_options' => $this->customizationOptions($item['customization_options'] ?? $input['customization_options'] ?? null),
            ];
        }

        return $specs;
    }

    /**
     * @param  array<int, array<string, mixed>>  $specs
     * @return array<string, mixed>|null
     */
    private function validateMenuItemCreation(Branch $branch, array $specs): ?array
    {
        $normalizedNames = collect($specs)
            ->pluck('name')
            ->map(fn (string $name): string => Str::lower($name))
            ->values();
        $duplicateNames = $normalizedNames
            ->duplicates()
            ->unique()
            ->values()
            ->all();

        if ($duplicateNames !== []) {
            return $this->error('Duplicate menu items were requested for '.$branch->name.': '.implode(', ', $duplicateNames).'.');
        }

        $existingNames = MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->whereIn(DB::raw('LOWER(name)'), $normalizedNames->all())
            ->pluck('name')
            ->values()
            ->all();

        if ($existingNames !== []) {
            return $this->error('These menu items already exist in '.$branch->name.': '.implode(', ', $existingNames).'.');
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $specs
     * @return Collection<int, MenuItem>
     */
    private function persistMenuItems(Branch $branch, array $specs): Collection
    {
        return collect($specs)
            ->map(function (array $spec) use ($branch): MenuItem {
                $category = $this->resolveCategoryForMenuItem($branch, [
                    'category_name' => $spec['category_name'],
                ], createWhenNamed: true);

                if (! $category instanceof MenuCategory) {
                    throw new \RuntimeException('Menu category could not be created.');
                }

                return MenuItem::query()->create([
                    'branch_id' => (int) $branch->id,
                    'menu_category_id' => (int) $category->id,
                    'name' => $spec['name'],
                    'slug' => $this->uniqueMenuItemSlug((int) $branch->id, $spec['name']),
                    'description' => $spec['description'],
                    'price' => $spec['price'],
                    'is_available' => $spec['is_available'],
                    'track_inventory' => $spec['track_inventory'],
                    'stock_quantity' => $spec['stock_quantity'],
                    'customization_options' => $spec['customization_options'],
                ])->load('category');
            })
            ->values();
    }

    private function defaultMenuCategoryName(string $name): string
    {
        $normalizedName = Str::of($name)->lower()->toString();

        if (preg_match('/\b(es|teh|jeruk|tomat|minum|minuman)\b/u', $normalizedName) === 1) {
            return 'Drinks';
        }

        if (str_contains($normalizedName, 'semangka')) {
            return 'Fruit';
        }

        return 'Food';
    }

    private function defaultMenuItemPrice(Branch $branch, string $name, string $categoryName): float
    {
        $currencyCode = Str::upper((string) ($branch->currency_code ?? 'USD'));
        $normalizedName = Str::of($name)->lower()->toString();
        $normalizedCategory = Str::of($categoryName)->lower()->toString();
        $isDrink = str_contains($normalizedCategory, 'drink')
            || preg_match('/\b(es|teh|jeruk|tomat)\b/u', $normalizedName) === 1;
        $isFruit = str_contains($normalizedCategory, 'fruit')
            || str_contains($normalizedName, 'semangka');

        if ($currencyCode === 'IDR') {
            if (str_contains($normalizedName, 'nasgor')) {
                return 35000.0;
            }

            if (str_contains($normalizedName, 'ayam bakar')) {
                return 38000.0;
            }

            if (str_contains($normalizedName, 'ayam goreng')) {
                return 35000.0;
            }

            if (str_contains($normalizedName, 'es teh')) {
                return 10000.0;
            }

            if ($isDrink) {
                return 12000.0;
            }

            return $isFruit ? 15000.0 : 30000.0;
        }

        if (str_contains($normalizedName, 'nasgor')) {
            return 8.0;
        }

        if (str_contains($normalizedName, 'ayam bakar')) {
            return 9.0;
        }

        if (str_contains($normalizedName, 'ayam goreng')) {
            return 8.5;
        }

        if (str_contains($normalizedName, 'es teh')) {
            return 2.5;
        }

        if ($isDrink) {
            return 3.0;
        }

        return $isFruit ? 3.5 : 7.0;
    }

    /**
     * @param  array<int, string>  $names
     */
    private function summarizeNames(array $names): string
    {
        if (count($names) <= 6) {
            return implode(', ', $names);
        }

        return implode(', ', array_slice($names, 0, 4)).', and '.(count($names) - 4).' more';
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
                message: "Promo {$promo->name} was created for branch {$branch->name}.",
                url: route('promos.index', BranchUrlScope::query($branch), false),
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
            return $this->error('Promo branch was not found.');
        }

        if (! $this->user->hasBranchPermission((int) $branch->id, 'manage-orders')) {
            return $this->forbidden('You do not have manage-orders access for this promo.');
        }

        if ((int) $promo->user_id !== (int) $branch->user_id) {
            return $this->forbidden('This promo does not match the selected branch owner.');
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
            message: "Promo {$promo->name} was updated.",
            url: route('promos.index', BranchUrlScope::query($branch), false),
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
     * @param  array<mixed>  $value
     */
    private function isToolResponse(array $value): bool
    {
        return array_key_exists('ok', $value);
    }

    /**
     * @return array<int, mixed>
     */
    private function arrayList(mixed $value): array
    {
        if (! is_array($value)) {
            return [];
        }

        return array_is_list($value) ? $value : array_values($value);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function arrayFromMixed(mixed $value): ?array
    {
        if (is_array($value)) {
            return $value;
        }

        if (is_object($value)) {
            return get_object_vars($value);
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveBranchForPermission(array $input, string $permission): Branch|array
    {
        $branches = $this->manageableBranches($permission);

        if ($branches->isEmpty()) {
            return $this->forbidden("No branch is available for the {$permission} permission.");
        }

        $branchId = $this->positiveInteger($input['branch_id'] ?? null);
        $branchName = $this->nullableString($input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? $branch
                : $this->forbidden('The selected branch is not accessible or does not have the required permission.');
        }

        if ($branchName !== null) {
            $branch = $this->findBranchByName($branches, $branchName);

            return $branch instanceof Branch
                ? $branch
                : $this->needsClarification("Branch {$branchName} was not found in your access.", ['branch_id']);
        }

        if ($branches->count() === 1) {
            /** @var Branch $branch */
            $branch = $branches->first();

            return $branch;
        }

        return $this->needsClarification(
            'Which branch should be used for this action?',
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
            return $this->forbidden('You do not have any branch that can be updated.');
        }

        $branchId = $this->positiveInteger($input['id'] ?? $input['branch_id'] ?? null);
        $lookupName = $this->nullableString($input['lookup_name'] ?? $input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? $branch
                : $this->forbidden('This branch does not belong to the currently signed-in owner.');
        }

        if ($lookupName !== null) {
            $branch = $this->findBranchByName($branches, $lookupName);

            return $branch instanceof Branch
                ? $branch
                : $this->needsClarification("Branch {$lookupName} was not found in this owner account.", ['id']);
        }

        if ($branches->count() === 1) {
            /** @var Branch $branch */
            $branch = $branches->first();

            return $branch;
        }

        return $this->needsClarification(
            'Which branch should be updated?',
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
     * @return array<int, array{id: int, name: string, currency_code: string|null}>
     */
    private function branchOptions(Collection $branches): array
    {
        return $branches
            ->map(fn (Branch $branch): array => [
                'id' => (int) $branch->id,
                'name' => $branch->name,
                'currency_code' => $branch->currency_code,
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
            return $this->forbidden('No branch is available where you can manage dining tables.');
        }

        $tableId = $this->positiveInteger($input['id'] ?? null);

        if ($tableId !== null) {
            $table = DiningTable::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($tableId)
                ->first();

            return $table instanceof DiningTable
                ? $table
                : $this->forbidden('This dining table was not found in a branch you can manage.');
        }

        $lookupCode = $this->nullableString($input['lookup_name'] ?? null);

        if ($lookupCode === null && $this->hasValue($input, 'code') && $this->hasAnyUpdateField($input, ['seats', 'status'])) {
            $lookupCode = $this->nullableString($input['code']);
        }

        if ($lookupCode === null) {
            return $this->needsClarification('Which dining table should be updated? Use id or lookup_name with the existing table code.', ['id', 'lookup_name']);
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
            : $this->needsClarification("Dining table {$lookupCode} was not found in branch {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveMenuCategory(array $input): MenuCategory|array
    {
        $categoryId = $this->positiveInteger($input['id'] ?? $input['menu_category_id'] ?? null);
        $branchIds = $this->manageableBranches('manage-menu')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('No branch is available where you can manage menus.');
        }

        if ($categoryId !== null) {
            $category = MenuCategory::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($categoryId)
                ->first();

            return $category instanceof MenuCategory
                ? $category
                : $this->forbidden('This menu category was not found in a branch you can manage.');
        }

        $lookupName = $this->nullableString($input['lookup_name'] ?? $input['category_name'] ?? null);

        if ($lookupName === null && $this->hasValue($input, 'name') && $this->hasAnyUpdateField($input, ['sort_order', 'is_active'])) {
            $lookupName = $this->nullableString($input['name']);
        }

        if ($lookupName === null) {
            return $this->needsClarification('Which category should be updated? Use id or lookup_name with the existing category name.', ['id', 'lookup_name']);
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
            : $this->needsClarification("Category {$lookupName} was not found in branch {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveMenuItem(array $input): MenuItem|array
    {
        $itemId = $this->positiveInteger($input['id'] ?? null);
        $branchIds = $this->manageableBranches('manage-menu')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('No branch is available where you can manage menus.');
        }

        if ($itemId !== null) {
            $item = MenuItem::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($itemId)
                ->first();

            return $item instanceof MenuItem
                ? $item
                : $this->forbidden('This menu item was not found in a branch you can manage.');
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
            return $this->needsClarification('Which menu item should be updated? Use id or lookup_name with the existing menu item name.', ['id', 'lookup_name']);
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
            : $this->needsClarification("Menu item {$lookupName} was not found in branch {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolvePromo(array $input): PromoVoucher|array
    {
        $branchIds = $this->manageableBranches('manage-orders')->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('No branch is available where you can manage promos.');
        }

        $promoId = $this->positiveInteger($input['id'] ?? null);

        if ($promoId !== null) {
            $promo = PromoVoucher::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($promoId)
                ->first();

            return $promo instanceof PromoVoucher
                ? $promo
                : $this->forbidden('This promo was not found in a branch you can manage.');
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
            'campaign_type',
            'required_items',
            'bundle_price',
            'bundle_discount_percent',
            'reward_menu_item_id',
            'reward_quantity',
            'reward_discount_percent',
            'is_active',
        ])) {
            $lookup = $this->nullableString($input['code']);
        }

        if ($lookup === null) {
            return $this->needsClarification('Which promo should be updated? Use id or lookup_name with the existing promo code/name.', ['id', 'lookup_name']);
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
            : $this->needsClarification("Promo {$lookup} was not found in branch {$branch->name}.", ['id']);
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
                : $this->needsClarification('The selected menu category does not exist in this branch.', ['menu_category_id']);
        }

        $categoryName = $this->nullableString($input['category_name'] ?? null);

        if ($categoryName === null) {
            return $this->needsClarification('A menu category is required for this item.', ['menu_category_id', 'category_name']);
        }

        $category = MenuCategory::query()
            ->where('branch_id', (int) $branch->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($categoryName)])
            ->first();

        if ($category instanceof MenuCategory) {
            return $category;
        }

        if (! $createWhenNamed) {
            return $this->needsClarification("Category {$categoryName} does not exist yet in branch {$branch->name}.", ['menu_category_id']);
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
            return $this->needsClarification('Promo name is required first.', ['name']);
        }

        $validFrom = $this->dateValue($input['valid_from'] ?? null, $promo?->valid_from?->toDateString() ?? CarbonImmutable::now()->toDateString());
        $defaultValidUntil = $promo?->valid_until?->toDateString()
            ?? ($promo === null ? CarbonImmutable::now()->addMonth()->toDateString() : null);
        $validUntil = $this->dateValue($input['valid_until'] ?? null, $defaultValidUntil);

        if (! $validFrom instanceof CarbonImmutable) {
            return $this->needsClarification('Promo start date is not valid yet.', ['valid_from']);
        }

        if (! $validUntil instanceof CarbonImmutable) {
            return $this->needsClarification('Promo end date is required first.', ['valid_until']);
        }

        if ($validUntil->lessThanOrEqualTo($validFrom)) {
            return $this->error('Promo end date must be after the start date.');
        }

        $code = $this->nullableString($input['code'] ?? null);

        if ($code !== null) {
            $code = Str::upper($code);
        }

        if ($promo === null && $campaignType === PromoCampaignType::Voucher && $code === null) {
            return $this->needsClarification('Voucher code is required for a manual voucher promo.', ['code']);
        }

        $code ??= $promo?->code ?? $this->automaticPromoCode($branch, $campaignType);

        if ($this->promoCodeExists((int) $branch->user_id, $code, $promo?->id)) {
            return $this->error("Promo code {$code} is already used in this owner tenant.");
        }

        $type = $this->nullableString($input['type'] ?? null) ?? $promo?->type;
        $discountValue = array_key_exists('discount_value', $input)
            ? $this->decimalValue($input['discount_value'])
            : ($promo !== null ? (float) $promo->discount_value : null);

        if (in_array($campaignType, [PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit], true)) {
            if (! in_array($type, ['nominal', 'percent'], true)) {
                return $this->needsClarification('Promo discount type must be nominal or percent.', ['type']);
            }

            if ($discountValue === null || $discountValue <= 0) {
                return $this->needsClarification('Promo discount value must be greater than 0.', ['discount_value']);
            }
        }

        $requiredItems = $this->requiredItems($input['required_items'] ?? $promo?->trigger_config['required_items'] ?? [], $branch);

        if ($this->isToolResponse($requiredItems)) {
            return $requiredItems;
        }

        if (in_array($campaignType, [PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY], true) && $requiredItems === []) {
            return $this->needsClarification('Promo paket perlu menu yang wajib dibeli, misalnya Nasi Goreng Spesial x1 + Es Teh Manis x1.', ['required_items']);
        }

        if ($requiredItems !== []) {
            $requiredItemIds = collect($requiredItems)->pluck('menu_item_id')->unique()->values()->all();
            $existingRequiredItemCount = MenuItem::query()
                ->where('branch_id', (int) $branch->id)
                ->whereIn('id', $requiredItemIds)
                ->count();

            if ($existingRequiredItemCount !== count($requiredItemIds)) {
                return $this->needsClarification('Some required_items are not menu items in this promo branch.', ['required_items']);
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
            return $this->needsClarification('Repeat visit promo needs a minimum completed order count.', ['required_completed_orders']);
        }

        $bundlePrice = null;

        if ($campaignType === PromoCampaignType::BundlePrice) {
            $bundlePrice = $this->decimalValue($input['bundle_price'] ?? $promo?->reward_config['bundle_price'] ?? null);

            if (($bundlePrice === null || $bundlePrice <= 0) && $this->hasValue($input, 'bundle_discount_percent')) {
                $bundleDiscountPercent = $this->nullableDecimalValue($input['bundle_discount_percent']);

                if ($bundleDiscountPercent === null || $bundleDiscountPercent <= 0 || $bundleDiscountPercent >= 100) {
                    return $this->needsClarification('Bundle discount percent must be between 0 and 100.', ['bundle_discount_percent']);
                }

                $regularPrice = $this->requiredItemsRegularPrice($branch, $requiredItems);

                if ($regularPrice <= 0) {
                    return $this->needsClarification('Bundle discount percent needs priced required menu items.', ['required_items']);
                }

                $bundlePrice = round($regularPrice * (1 - ($bundleDiscountPercent / 100)), 2);
            }
        }

        $rewardConfig = match ($campaignType) {
            PromoCampaignType::BundlePrice => [
                'bundle_price' => $bundlePrice,
            ],
            PromoCampaignType::BuyXGetY => [
                'reward_menu_item_id' => $this->positiveInteger($input['reward_menu_item_id'] ?? $promo?->reward_config['reward_menu_item_id'] ?? null),
                'reward_quantity' => $this->positiveInteger($input['reward_quantity'] ?? $promo?->reward_config['reward_quantity'] ?? 1) ?? 1,
                'discount_percent' => $this->decimalValue($input['reward_discount_percent'] ?? $promo?->reward_config['discount_percent'] ?? 100),
            ],
            default => null,
        };

        if ($campaignType === PromoCampaignType::BundlePrice && (float) ($rewardConfig['bundle_price'] ?? 0) <= 0) {
            return $this->needsClarification('Bundle promo needs either a final bundle price or a discount percent.', ['bundle_price', 'bundle_discount_percent']);
        }

        if ($campaignType === PromoCampaignType::BuyXGetY && empty($rewardConfig['reward_menu_item_id'])) {
            return $this->needsClarification('Buy X Get Y promo needs a reward menu item.', ['reward_menu_item_id']);
        }

        if ($campaignType === PromoCampaignType::BuyXGetY && ! MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->whereKey((int) $rewardConfig['reward_menu_item_id'])
            ->exists()) {
            return $this->needsClarification('The reward menu item is not part of this promo branch.', ['reward_menu_item_id']);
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
     * @return array<int, array{menu_item_id: int, quantity: int}>|array<string, mixed>
     */
    private function requiredItems(mixed $items, Branch $branch): array
    {
        if (! is_array($items)) {
            return [];
        }

        $requiredItems = [];

        foreach ($items as $item) {
            if (! is_array($item)) {
                continue;
            }

            $quantity = $this->positiveInteger($item['quantity'] ?? null);

            if ($quantity === null) {
                continue;
            }

            $menuItemId = $this->positiveInteger($item['menu_item_id'] ?? null);

            if ($menuItemId === null) {
                $menuItemName = $this->nullableString($item['menu_item_name'] ?? $item['name'] ?? $item['lookup_name'] ?? null);

                if ($menuItemName === null) {
                    continue;
                }

                $menuItemId = $this->menuItemIdByName($branch, $menuItemName);

                if ($menuItemId === null) {
                    return $this->needsClarification(
                        "Menu item {$menuItemName} was not found in branch {$branch->name}.",
                        ['required_items'],
                    );
                }
            }

            $requiredItems[] = [
                'menu_item_id' => $menuItemId,
                'quantity' => $quantity,
            ];
        }

        return collect($requiredItems)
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
     * @param  array<int, array{menu_item_id: int, quantity: int}>  $requiredItems
     */
    private function requiredItemsRegularPrice(Branch $branch, array $requiredItems): float
    {
        if ($requiredItems === []) {
            return 0.0;
        }

        $prices = MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->whereIn('id', collect($requiredItems)->pluck('menu_item_id')->unique()->values()->all())
            ->pluck('price', 'id');

        return round((float) collect($requiredItems)->sum(
            fn (array $item): float => (float) ($prices[$item['menu_item_id']] ?? 0) * (int) $item['quantity'],
        ), 2);
    }

    private function menuItemIdByName(Branch $branch, string $name): ?int
    {
        $menuItem = MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->where(function (Builder $query) use ($name): void {
                $query->whereRaw('LOWER(name) = ?', [Str::lower($name)])
                    ->orWhereRaw('LOWER(slug) = ?', [Str::lower(Str::slug($name))]);
            })
            ->first(['id']);

        return $menuItem instanceof MenuItem ? (int) $menuItem->id : null;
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
            'message' => 'Delete was not executed from AI chat because it could remove operational data. Ask the owner to confirm and delete from the relevant page.',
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
