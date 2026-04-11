<?php

namespace App\Http\Controllers\Branches;

use App\Enums\TeamRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Branches\SaveBranchRequest;
use App\Models\Branch;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class BranchController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request, Team $current_team): Response
    {
        return Inertia::render('branches/index', [
            'branches' => Branch::query()
                ->where('team_id', $current_team->id)
                ->latest('id')
                ->get()
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                    'phone' => $branch->phone,
                    'address' => $branch->address,
                    'is_active' => $branch->is_active,
                ])
                ->values(),
            'metrics' => [
                'total' => Branch::query()->where('team_id', $current_team->id)->count(),
                'active' => Branch::query()
                    ->where('team_id', $current_team->id)
                    ->where('is_active', true)
                    ->count(),
            ],
            'canManageBranches' => $request->user()?->teamRole($current_team)?->isAtLeast(TeamRole::Admin) ?? false,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(SaveBranchRequest $request, Team $current_team): RedirectResponse
    {
        $payload = $request->validated();

        Branch::query()->create([
            'team_id' => $current_team->id,
            'name' => $payload['name'],
            'slug' => $this->generateSlug($current_team, $payload['name']),
            'phone' => $payload['phone'] ?? null,
            'address' => $payload['address'] ?? null,
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch created.')]);

        return to_route('branches.index', ['current_team' => $current_team->slug]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(SaveBranchRequest $request, Team $current_team, Branch $branch): RedirectResponse
    {
        abort_unless($branch->team_id === $current_team->id, 404);

        $payload = $request->validated();

        $branch->update([
            'name' => $payload['name'],
            'slug' => $branch->name === $payload['name']
                ? $branch->slug
                : $this->generateSlug($current_team, $payload['name'], $branch->id),
            'phone' => $payload['phone'] ?? null,
            'address' => $payload['address'] ?? null,
            'is_active' => $payload['is_active'] ?? true,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch updated.')]);

        return to_route('branches.index', ['current_team' => $current_team->slug]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Team $current_team, Branch $branch): RedirectResponse
    {
        abort_unless($branch->team_id === $current_team->id, 404);

        $branch->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch deleted.')]);

        return to_route('branches.index', ['current_team' => $current_team->slug]);
    }

    /**
     * Generate a unique slug per team for a branch name.
     */
    private function generateSlug(Team $team, string $name, ?int $ignoreBranchId = null): string
    {
        $baseSlug = Str::slug($name);

        if ($baseSlug === '') {
            $baseSlug = 'branch';
        }

        $slug = $baseSlug;
        $counter = 1;

        while (Branch::query()
            ->where('team_id', $team->id)
            ->where('slug', $slug)
            ->when($ignoreBranchId, fn ($query) => $query->whereKeyNot($ignoreBranchId))
            ->exists()) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
