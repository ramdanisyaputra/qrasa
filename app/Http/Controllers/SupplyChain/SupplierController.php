<?php

namespace App\Http\Controllers\SupplyChain;

use App\Http\Controllers\Controller;
use App\Http\Requests\SupplyChain\SaveSupplierRequest;
use App\Models\Branch;
use App\Models\Supplier;
use App\Support\BranchUrlScope;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use App\Http\Requests\SupplyChain\ImportSuppliersRequest;
use App\Imports\SupplyChain\SuppliersImport;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Throwable;

class SupplierController extends Controller
{
    /**
     * Get branches where the current user can manage supply chain.
     */
    private function getManageableBranches(): Collection
    {
        $user = Auth::user();

        if ($user === null) {
            return new Collection;
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'user_id'])
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-supply-chain'))
            ->values();
    }

    /**
     * Display supplier management page.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $branches = $this->getManageableBranches();

        abort_if($branches->isEmpty(), 403);
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches);

        $suppliers = Supplier::query()
            ->where('branch_id', $selectedBranchId)
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (Supplier $supplier) => [
                'id' => (int) $supplier->id,
                'branch_id' => (int) $supplier->branch_id,
                'name' => $supplier->name,
                'contact_person' => $supplier->contact_person,
                'phone' => $supplier->phone,
                'email' => $supplier->email,
                'address' => $supplier->address,
                'payment_terms' => $supplier->payment_terms,
                'is_active' => (bool) $supplier->is_active,
                'notes' => $supplier->notes,
                'created_at' => $supplier->created_at?->toIso8601String(),
            ])
            ->values();

        return Inertia::render('supply-chain/suppliers/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                ])
                ->values(),
            'selectedBranchId' => $selectedBranchId,
            'suppliers' => $suppliers,
            'metrics' => [
                'total' => $suppliers->count(),
                'active' => $suppliers->where('is_active', true)->count(),
                'inactive' => $suppliers->where('is_active', false)->count(),
            ],
        ]);
    }

    /**
     * Store a new supplier.
     */
    public function store(SaveSupplierRequest $request): RedirectResponse
    {
        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);

        abort_unless($request->user()?->hasBranchPermission($branch, 'manage-supply-chain'), 403);

        Supplier::query()->create([
            ...$payload,
            'user_id' => $branch->user_id,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Supplier created.'),
        ]);

        return to_route('supply-chain.suppliers.index', BranchUrlScope::query($branch));
    }

    /**
     * Import suppliers from a spreadsheet into the selected branch.
     */
    public function import(ImportSuppliersRequest $request): RedirectResponse
    {
        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);

        abort_unless($request->user()?->hasBranchPermission($branch, 'manage-supply-chain'), 403);

        $import = new SuppliersImport(
            branch: $branch,
            createdByUserId: $request->user()?->id,
        );

        try {
            Excel::import($import, $request->file('file'));
        } catch (Throwable $exception) {
            report($exception);

            Inertia::flash('toast', [
                'type' => 'error',
                'message' => __('Supplier import failed. Check the file format and try again.'),
            ]);

            return to_route('supply-chain.suppliers.index', BranchUrlScope::query($branch));
        }

        $result = $import->result();
        $processedRows = $result['created'] + $result['updated'];
        $message = __('Imported :count supplier row(s). Created :created, updated :updated.', [
            'count' => $processedRows,
            'created' => $result['created'],
            'updated' => $result['updated'],
        ]);

        if ($result['skipped'] > 0) {
            $message .= ' '.__('Skipped :count row(s).', [
                'count' => $result['skipped'],
            ]);

            if ($result['errors'] !== []) {
                $message .= ' '.implode(' ', array_slice($result['errors'], 0, 3));
            }
        }

        Inertia::flash('toast', [
            'type' => $result['skipped'] > 0 ? 'warning' : 'success',
            'message' => $message,
        ]);

        return to_route('supply-chain.suppliers.index', BranchUrlScope::query($branch));
    }

    /**
     * Update the specified supplier.
     */
    public function update(SaveSupplierRequest $request, Supplier $supplier): RedirectResponse
    {
        abort_unless($request->user()?->hasBranchPermission((int) $supplier->branch_id, 'manage-supply-chain'), 403);

        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);

        abort_unless($request->user()?->hasBranchPermission($branch, 'manage-supply-chain'), 403);

        $supplier->update([
            ...$payload,
            'user_id' => $branch->user_id,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Supplier updated.'),
        ]);

        return to_route('supply-chain.suppliers.index', BranchUrlScope::query($branch));
    }

    /**
     * Remove the specified supplier.
     */
    public function destroy(Request $request, Supplier $supplier): RedirectResponse
    {
        abort_unless($request->user()?->hasBranchPermission((int) $supplier->branch_id, 'manage-supply-chain'), 403);

        $branchId = (int) $supplier->branch_id;
        $supplier->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Supplier deleted.'),
        ]);

        return to_route('supply-chain.suppliers.index', BranchUrlScope::query($branchId));
    }
}
