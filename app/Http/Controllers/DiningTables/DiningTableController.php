<?php

namespace App\Http\Controllers\DiningTables;

use App\Enums\TeamRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\DiningTables\SaveDiningTableRequest;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Team;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DiningTableController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request, Team $current_team): Response
    {
        $branches = Branch::query()
            ->where('team_id', $current_team->id)
            ->orderBy('name')
            ->get(['id', 'name']);

        $selectedBranchId = $request->integer('branch_id');

        if (! $branches->contains(fn (Branch $branch) => $branch->id === $selectedBranchId)) {
            $selectedBranchId = $branches->first()?->id;
        }

        $tablesQuery = DiningTable::query()
            ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id));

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
                ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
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
                    ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
                    ->count(),
                'available' => DiningTable::query()
                    ->whereHas('branch', fn ($query) => $query->where('team_id', $current_team->id))
                    ->where('status', 'available')
                    ->count(),
            ],
            'canManageDiningTables' => $request->user()?->teamRole($current_team)?->isAtLeast(TeamRole::Admin) ?? false,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(SaveDiningTableRequest $request, Team $current_team): RedirectResponse
    {
        $payload = $request->validated();

        DiningTable::query()->create([
            'branch_id' => $payload['branch_id'],
            'code' => strtoupper($payload['code']),
            'qr_token' => $this->generateQrToken(),
            'seats' => $payload['seats'],
            'status' => $payload['status'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Dining table created.')]);

        return to_route('dining-tables.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(SaveDiningTableRequest $request, Team $current_team, DiningTable $dining_table): RedirectResponse
    {
        abort_unless($this->tableBelongsToTeam($dining_table, $current_team), 404);

        $payload = $request->validated();

        $dining_table->update([
            'branch_id' => $payload['branch_id'],
            'code' => strtoupper($payload['code']),
            'seats' => $payload['seats'],
            'status' => $payload['status'],
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Dining table updated.')]);

        return to_route('dining-tables.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $payload['branch_id'],
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Team $current_team, DiningTable $dining_table): RedirectResponse
    {
        abort_unless($this->tableBelongsToTeam($dining_table, $current_team), 404);

        $branchId = $dining_table->branch_id;

        $dining_table->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Dining table deleted.')]);

        return to_route('dining-tables.index', [
            'current_team' => $current_team->slug,
            'branch_id' => $branchId,
        ]);
    }

    /**
     * Determine whether the table belongs to the specified team.
     */
    private function tableBelongsToTeam(DiningTable $table, Team $team): bool
    {
        return Branch::query()
            ->whereKey($table->branch_id)
            ->where('team_id', $team->id)
            ->exists();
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
