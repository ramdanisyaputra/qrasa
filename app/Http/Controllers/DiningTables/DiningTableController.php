<?php

namespace App\Http\Controllers\DiningTables;

use App\Http\Controllers\Controller;
use App\Http\Requests\DiningTables\SaveDiningTableRequest;
use App\Models\Branch;
use App\Models\DiningTable;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DiningTableController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches(): Collection
    {
        $user = auth()->user();

        return Branch::query()
            ->where(function ($query) use ($user) {
                $query->where('user_id', $user->id)
                    ->orWhereHas('members', fn ($q) => $q->where('user_id', $user->id));
            })
            ->orderBy('name')
            ->get(['id', 'name']);
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request): Response
    {
        $branches = $this->getAccessibleBranches();

        $selectedBranchId = $request->integer('branch_id');

        if (! $branches->contains(fn (Branch $branch) => $branch->id === $selectedBranchId)) {
            $selectedBranchId = $branches->first()?->id;
        }

        $tablesQuery = DiningTable::query()
            ->whereIn('branch_id', $branches->pluck('id'));

        if ($selectedBranchId !== null) {
            $tablesQuery->where('branch_id', $selectedBranchId);
        }

        return Inertia::render('dining-tables/index', [
            'branches' => $branches->map(fn (Branch $branch) => [
                'id' => $branch->id,
                'name' => $branch->name,
            ]),
            'selectedBranchId' => $selectedBranchId,
            'tables' => $tablesQuery
                ->orderBy('code')
                ->get()
                ->map(fn (DiningTable $table) => [
                    'id' => $table->id,
                    'branch_id' => $table->branch_id,
                    'code' => $table->code,
                    'qr_token' => $table->qr_token,
                    'seats' => $table->seats,
                    'status' => $table->status,
                ]),
            'allTableQrs' => DiningTable::query()
                ->whereIn('branch_id', $branches->pluck('id'))
                ->with('branch:id,name')
                ->orderBy('branch_id')
                ->orderBy('code')
                ->get()
                ->map(function (DiningTable $table): array {
                    $menuUrl = route('qr-menu.show', ['dining_table' => $table->qr_token]);

                    return [
                        'id' => $table->id,
                        'branch_name' => $table->branch?->name,
                        'code' => $table->code,
                        'menu_url' => $menuUrl,
                        'qr_svg' => $this->generateQrSvg($menuUrl),
                    ];
                })
                ->values(),
            'metrics' => [
                'total' => DiningTable::query()
                    ->whereIn('branch_id', $branches->pluck('id'))
                    ->count(),
                'available' => DiningTable::query()
                    ->whereIn('branch_id', $branches->pluck('id'))
                    ->where('status', 'available')
                    ->count(),
            ],
            'canManageDiningTables' => $request->user()?->hasPermissionTo('manage_branches') ?? false,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(SaveDiningTableRequest $request): RedirectResponse
    {
        $payload = $request->validated();

        $branch = Branch::findOrFail($payload['branch_id']);
        $this->authorizeBranchAccess($branch);

        DiningTable::query()->create([
            'branch_id' => $payload['branch_id'],
            'code' => strtoupper($payload['code']),
            'qr_token' => $this->generateQrToken(),
            'seats' => $payload['seats'],
            'status' => $payload['status'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Dining table created.')]);

        return to_route('dining-tables.index', [
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(SaveDiningTableRequest $request, DiningTable $dining_table): RedirectResponse
    {
        $branch = $dining_table->branch;
        $this->authorizeBranchAccess($branch);

        $payload = $request->validated();

        $dining_table->update([
            'branch_id' => $payload['branch_id'],
            'code' => strtoupper($payload['code']),
            'seats' => $payload['seats'],
            'status' => $payload['status'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Dining table updated.')]);

        return to_route('dining-tables.index', [
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(DiningTable $dining_table): RedirectResponse
    {
        $branch = $dining_table->branch;
        $this->authorizeBranchAccess($branch);

        $branchId = $dining_table->branch_id;

        $dining_table->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Dining table deleted.')]);

        return to_route('dining-tables.index', [
            'branch_id' => $branchId,
        ]);
    }

    /**
     * Authorize user access to a branch.
     */
    private function authorizeBranchAccess(Branch $branch): void
    {
        $user = auth()->user();

        abort_unless(
            $branch->user_id === $user->id || $branch->members()->where('user_id', $user->id)->exists(),
            403
        );
    }

    /**
     * Generate a unique QR token for table ordering links.
     */
    private function generateQrToken(): string
    {
        do {
            $token = Str::lower(Str::random(40));
        } while (DiningTable::query()->where('qr_token', $token)->exists());

        return $token;
    }

    /**
     * Generate an SVG QR code string for a URL.
     */
    private function generateQrSvg(string $url): string
    {
        $renderer = new ImageRenderer(
            new RendererStyle(340, 8),
            new SvgImageBackEnd,
        );

        return (new Writer($renderer))->writeString($url);
    }
}
