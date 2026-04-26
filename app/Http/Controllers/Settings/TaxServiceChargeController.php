<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\SaveTaxServiceChargeRequest;
use App\Models\Branch;
use App\Services\TaxServiceChargeService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class TaxServiceChargeController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches($user): Collection
    {
        return Branch::query()
            ->where(function ($query) use ($user) {
                $query->where('user_id', $user->id)
                    ->orWhereHas('members', fn ($q) => $q->where('user_id', $user->id));
            })
            ->orderBy('name')
            ->get(['id', 'user_id', 'name', 'slug']);
    }

    /**
     * Display tax and service charge page for manageable branches.
     */
    public function index(Request $request, TaxServiceChargeService $taxServiceChargeService): Response
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $manageableBranches = $this->getAccessibleBranches($user)
            ->filter(fn (Branch $accessibleBranch) => $user->hasBranchPermission($accessibleBranch, 'manage-tax-settings'))
            ->values();

        abort_if($manageableBranches->isEmpty(), 403);

        $requestedBranchSlug = $request->string('branch')->toString();

        /** @var Branch $branch */
        $branch = $manageableBranches->firstWhere('slug', $requestedBranchSlug) ?? $manageableBranches->first();

        $configuration = $taxServiceChargeService->getConfiguration($branch);
        $previewSubtotal = 100000.0;
        $preview = $taxServiceChargeService->calculateTotals($previewSubtotal, 0.0, $branch);

        return Inertia::render('tax-service-charge/index', [
            'branch' => [
                'id' => (int) $branch->id,
                'name' => $branch->name,
                'slug' => $branch->slug,
            ],
            'branches' => $manageableBranches
                ->map(fn (Branch $manageableBranch) => [
                    'id' => (int) $manageableBranch->id,
                    'name' => $manageableBranch->name,
                    'slug' => $manageableBranch->slug,
                    'page_url' => route('tax-service-charge.index', ['branch' => $manageableBranch->slug]),
                ])
                ->values(),
            'configuration' => [
                'tax_type' => $configuration->tax_type,
                'tax_rate' => (float) $configuration->tax_rate,
                'service_charge_type' => $configuration->service_charge_type,
                'service_charge_rate' => (float) $configuration->service_charge_rate,
                'is_tax_active' => $configuration->is_tax_active,
                'is_service_charge_active' => $configuration->is_service_charge_active,
            ],
            'preview' => [
                'subtotal' => $previewSubtotal,
                'tax_amount' => (float) $preview['tax_amount'],
                'service_amount' => (float) $preview['service_amount'],
                'total_amount' => (float) $preview['total_amount'],
            ],
        ]);
    }

    /**
     * Update tax and service charge settings.
     */
    public function update(
        SaveTaxServiceChargeRequest $request,
        Branch $branch,
        TaxServiceChargeService $taxServiceChargeService
    ): RedirectResponse {
        abort_unless($request->user()?->hasBranchPermission($branch, 'manage-tax-settings'), 403);

        $configuration = $taxServiceChargeService->getConfiguration($branch);

        $configuration->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengaturan pajak & service charge berhasil diperbarui.',
        ]);

        return to_route('tax-service-charge.index', ['branch' => $branch->slug]);
    }
}
