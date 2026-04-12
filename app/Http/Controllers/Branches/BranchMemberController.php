<?php

namespace App\Http\Controllers\Branches;

use App\Http\Controllers\Controller;
use App\Http\Requests\Branches\SaveBranchMemberRequest;
use App\Models\Branch;
use App\Models\BranchMembership;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class BranchMemberController extends Controller
{
    public function store(SaveBranchMemberRequest $request, Branch $branch): RedirectResponse
    {
        $this->authorize('update', $branch);

        $payload = $request->validated();

        BranchMembership::query()->firstOrCreate([
            'branch_id' => $branch->id,
            'user_id' => (int) $payload['user_id'],
            'role' => $payload['role'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch role assigned.')]);

        return back();
    }

    public function destroy(Branch $branch, BranchMembership $membership): RedirectResponse
    {
        $this->authorize('update', $branch);

        abort_unless($membership->branch_id === $branch->id, 404);

        $membership->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Branch role removed.')]);

        return back();
    }
}
