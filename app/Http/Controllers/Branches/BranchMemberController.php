<?php

namespace App\Http\Controllers\Branches;

use App\Http\Controllers\Controller;
use App\Http\Requests\Branches\SaveBranchMemberRequest;
use App\Models\Branch;
use App\Models\BranchMembership;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class BranchMemberController extends Controller
{
    public function store(SaveBranchMemberRequest $request, Team $team, Branch $branch): RedirectResponse
    {
        Gate::authorize('updateMember', $team);

        abort_unless($branch->team_id === $team->id, 404);

        $payload = $request->validated();

        BranchMembership::query()->firstOrCreate([
            'branch_id' => $branch->id,
            'team_id' => $team->id,
            'user_id' => (int) $payload['user_id'],
            'role' => $payload['role'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch role assigned.')]);

        return back();
    }

    public function destroy(Team $team, Branch $branch, BranchMembership $membership): RedirectResponse
    {
        Gate::authorize('updateMember', $team);

        abort_unless($branch->team_id === $team->id, 404);
        abort_unless($membership->branch_id === $branch->id, 404);

        $membership->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch role removed.')]);

        return back();
    }
}
