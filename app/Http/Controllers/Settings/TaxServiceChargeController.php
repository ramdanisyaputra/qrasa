<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\SaveTaxServiceChargeRequest;
use App\Models\Branch;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class TaxServiceChargeController extends Controller
{
    /**
     * Display tax and service charge settings for branches.
     */
    public function index(Team $current_team): Response
    {
        $configurations = TaxServiceChargeConfiguration::query()
            ->where('team_id', $current_team->id)
            ->with('branch:id,name')
            ->orderBy('branch_id')
            ->get();

        $branches = Branch::query()
            ->where('team_id', $current_team->id)
            ->orderBy('name')
            ->get(['id', 'name']);

        // Ensure every branch has a configuration
        $branchesWithConfig = $branches->map(function (Branch $branch) use ($configurations) {
            $config = $configurations->firstWhere('branch_id', $branch->id);
            if (! $config) {
                $config = TaxServiceChargeConfiguration::create([
                    'team_id' => $branch->team_id,
                    'branch_id' => $branch->id,
                    'tax_type' => 'percent',
                    'tax_rate' => 10.00,
                    'service_charge_type' => 'percent',
                    'service_charge_rate' => 0,
                    'is_tax_active' => true,
                    'is_service_charge_active' => false,
                ]);
            }

            return [
                'id' => $config->id,
                'branch_id' => $config->branch_id,
                'branch_name' => $branch->name,
                'tax_type' => $config->tax_type,
                'tax_rate' => (float) $config->tax_rate,
                'service_charge_type' => $config->service_charge_type,
                'service_charge_rate' => (float) $config->service_charge_rate,
                'is_tax_active' => $config->is_tax_active,
                'is_service_charge_active' => $config->is_service_charge_active,
            ];
        });

        return Inertia::render('settings/tax-service-charge', [
            'configurations' => $branchesWithConfig,
        ]);
    }

    /**
     * Update tax and service charge settings.
     */
    public function update(SaveTaxServiceChargeRequest $request, Team $current_team): RedirectResponse
    {
        $configuration = TaxServiceChargeConfiguration::query()
            ->where('team_id', $current_team->id)
            ->where('id', $request->integer('id'))
            ->firstOrFail();

        $configuration->update($request->validated());

        return redirect()->back()->with('success', 'Tax and service charge settings updated successfully.');
    }
}
