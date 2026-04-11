<?php

namespace App\Http\Controllers\Promos;

use App\Http\Controllers\Controller;
use App\Http\Requests\Promos\SavePromoRequest;
use App\Models\PromoVoucher;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PromoController extends Controller
{
    /**
     * Display promo management page.
     */
    public function index(Request $request, Team $current_team): Response
    {
        $promos = PromoVoucher::query()
            ->where('team_id', $current_team->id)
            ->orderByDesc('valid_from')
            ->get([
                'id',
                'code',
                'name',
                'type',
                'discount_value',
                'usage_limit',
                'usage_count',
                'valid_from',
                'valid_until',
                'is_active',
            ])
            ->map(fn (PromoVoucher $p) => [
                'id' => $p->id,
                'code' => $p->code,
                'name' => $p->name,
                'type' => $p->type,
                'discount_value' => (float) $p->discount_value,
                'usage_limit' => $p->usage_limit,
                'usage_count' => $p->usage_count,
                'valid_from' => $p->valid_from->toIso8601String(),
                'valid_until' => $p->valid_until->toIso8601String(),
                'is_active' => $p->is_active,
            ]);

        return Inertia::render('promos/index', [
            'promos' => $promos,
        ]);
    }

    /**
     * Store new promo.
     */
    public function store(SavePromoRequest $request, Team $current_team): RedirectResponse
    {
        PromoVoucher::query()->create([
            'team_id' => $current_team->id,
            'code' => strtoupper($request->validated('code')),
            'name' => $request->validated('name'),
            'description' => $request->validated('description'),
            'type' => $request->validated('type'),
            'discount_value' => $request->validated('discount_value'),
            'max_discount_amount' => $request->validated('max_discount_amount'),
            'min_order_amount' => $request->validated('min_order_amount', 0),
            'usage_limit' => $request->validated('usage_limit'),
            'per_customer_limit' => $request->validated('per_customer_limit', 1),
            'valid_from' => $request->validated('valid_from'),
            'valid_until' => $request->validated('valid_until'),
            'is_active' => $request->validated('is_active', true),
        ]);

        return back()->with('toast', ['type' => 'success', 'message' => 'Promo berhasil dibuat.']);
    }

    /**
     * Update promo.
     */
    public function update(SavePromoRequest $request, Team $current_team, PromoVoucher $promo): RedirectResponse
    {
        abort_unless($promo->team_id === $current_team->id, 404);

        $promo->update([
            'name' => $request->validated('name'),
            'description' => $request->validated('description'),
            'type' => $request->validated('type'),
            'discount_value' => $request->validated('discount_value'),
            'max_discount_amount' => $request->validated('max_discount_amount'),
            'min_order_amount' => $request->validated('min_order_amount', 0),
            'usage_limit' => $request->validated('usage_limit'),
            'per_customer_limit' => $request->validated('per_customer_limit', 1),
            'valid_from' => $request->validated('valid_from'),
            'valid_until' => $request->validated('valid_until'),
            'is_active' => $request->validated('is_active', true),
        ]);

        return back()->with('toast', ['type' => 'success', 'message' => 'Promo berhasil diperbarui.']);
    }

    /**
     * Delete promo.
     */
    public function destroy(Team $current_team, PromoVoucher $promo): RedirectResponse
    {
        abort_unless($promo->team_id === $current_team->id, 404);

        $promo->delete();

        return back()->with('toast', ['type' => 'success', 'message' => 'Promo berhasil dihapus.']);
    }
}
