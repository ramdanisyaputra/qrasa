<?php

namespace App\Http\Controllers\Branches;

use App\Http\Controllers\Controller;
use App\Http\Requests\Branches\SaveBranchRequest;
use App\Models\Branch;
use App\Support\CurrencyOptions;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class BranchController extends Controller
{
    use AuthorizesRequests;

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        abort_unless($user?->canManageAnyBranch(), 403);

        $branches = $user
            ->accessibleBranchesQuery()
            ->latest('id')
            ->get()
            ->map(fn (Branch $branch) => [
                'id' => $branch->id,
                'name' => $branch->name,
                'slug' => $branch->slug,
                'phone' => $branch->phone,
                'address' => $branch->address,
                'currency_code' => $branch->currency_code,
                'is_active' => $branch->is_active,
                'is_owner' => $branch->user_id === $user->id,
            ])
            ->values();

        return Inertia::render('branches/index', [
            'branches' => $branches,
            'metrics' => [
                'total' => $branches->count(),
                'active' => $branches->where('is_active', true)->count(),
            ],
            'currencyOptions' => CurrencyOptions::all(),
            'defaultCurrencyCode' => CurrencyOptions::DEFAULT_CODE,
            'canManageBranches' => true,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(SaveBranchRequest $request): RedirectResponse
    {
        $user = $request->user();

        abort_unless($user?->canManageAnyBranch(), 403);

        $payload = $request->validated();

        Branch::create([
            'user_id' => $user->id,
            'name' => $payload['name'],
            'slug' => $this->generateUniqueSlug($user->id, $payload['name']),
            'phone' => $payload['phone'] ?? null,
            'address' => $payload['address'] ?? null,
            'currency_code' => CurrencyOptions::normalize($payload['currency_code'] ?? null),
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch created.')]);

        return to_route('branches.index');
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(SaveBranchRequest $request, Branch $branch): RedirectResponse
    {
        $this->authorize('update', $branch);

        $payload = $request->validated();

        $branch->update([
            'name' => $payload['name'],
            'slug' => $branch->name === $payload['name']
                ? $branch->slug
                : $this->generateUniqueSlug($branch->user_id, $payload['name'], $branch->id),
            'phone' => $payload['phone'] ?? null,
            'address' => $payload['address'] ?? null,
            'currency_code' => CurrencyOptions::normalize($payload['currency_code'] ?? $branch->currency_code),
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch updated.')]);

        return to_route('branches.index');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Branch $branch): RedirectResponse
    {
        $this->authorize('delete', $branch);

        $branch->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch deleted.')]);

        return to_route('branches.index');
    }

    /**
     * Generate a unique slug for a branch within a user's branches.
     */
    private function generateUniqueSlug(int $userId, string $name, ?int $excludoBranchId = null): string
    {
        $baseSlug = Str::slug($name);

        if ($baseSlug === '') {
            $baseSlug = 'branch';
        }

        $slug = $baseSlug;
        $counter = 1;

        while (Branch::where('user_id', $userId)
            ->where('slug', $slug)
            ->when($excludoBranchId, fn ($query) => $query->whereKeyNot($excludoBranchId))
            ->exists()) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
