<?php

namespace App\Http\Controllers\Branches;

use App\Http\Controllers\Controller;
use App\Support\PreferredBranchResolver;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BranchPreferenceController extends Controller
{
    /**
     * Remember the active branch used by branch-scoped screens.
     */
    public function __invoke(Request $request, PreferredBranchResolver $preferredBranchResolver): RedirectResponse
    {
        $user = $request->user();

        abort_unless($user !== null, 403);

        $accessibleBranchIds = $user
            ->accessibleBranchesQuery()
            ->pluck('id')
            ->map(fn ($branchId): int => (int) $branchId)
            ->values()
            ->all();

        $payload = $request->validate([
            'branch_id' => ['required', 'integer', Rule::in($accessibleBranchIds)],
        ]);

        $preferredBranchResolver->remember($request, (int) $payload['branch_id']);

        return back();
    }
}
