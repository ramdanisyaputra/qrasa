<?php

namespace App\Http\Controllers\Branches;

use App\Http\Controllers\Controller;
use App\Http\Requests\Branches\SaveBranchRequest;
use App\Models\Branch;
use App\Support\BranchBranding;
use App\Support\CurrencyOptions;
use App\Support\LanguageOptions;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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
                'primary_color' => $branch->primary_color,
                'secondary_color' => $branch->secondary_color,
                'logo_path' => $branch->logo_path,
                'logo_url' => BranchBranding::assetUrl($branch->logo_path, BranchBranding::DEFAULT_LOGO_URL),
                'receipt_logo_path' => $branch->receipt_logo_path,
                'receipt_logo_url' => BranchBranding::assetUrl($branch->receipt_logo_path, BranchBranding::DEFAULT_RECEIPT_LOGO_URL),
                'guest_language' => LanguageOptions::normalize($branch->guest_language),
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
            'languageOptions' => LanguageOptions::all(),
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
        $logoPath = $this->storeBrandingImage($request->file('logo'));
        $receiptLogoPath = $this->storeBrandingImage($request->file('receipt_logo'));

        Branch::create([
            'user_id' => $user->id,
            'name' => $payload['name'],
            'slug' => $this->generateUniqueSlug($user->id, $payload['name']),
            'phone' => $payload['phone'] ?? null,
            'address' => $payload['address'] ?? null,
            'currency_code' => CurrencyOptions::normalize($payload['currency_code'] ?? null),
            'primary_color' => $payload['primary_color'] ?? null,
            'secondary_color' => $payload['secondary_color'] ?? null,
            'logo_path' => $logoPath,
            'receipt_logo_path' => $receiptLogoPath,
            'guest_language' => LanguageOptions::normalize($payload['guest_language'] ?? null),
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
        $newLogoPath = $this->storeBrandingImage($request->file('logo'));
        $newReceiptLogoPath = $this->storeBrandingImage($request->file('receipt_logo'));
        $shouldRemoveLogo = (bool) ($payload['remove_logo'] ?? false);
        $shouldRemoveReceiptLogo = (bool) ($payload['remove_receipt_logo'] ?? false);

        if ($newLogoPath !== null || $shouldRemoveLogo) {
            $this->deleteBrandingImage($branch->logo_path);
        }

        if ($newReceiptLogoPath !== null || $shouldRemoveReceiptLogo) {
            $this->deleteBrandingImage($branch->receipt_logo_path);
        }

        $branch->update([
            'name' => $payload['name'],
            'slug' => $branch->name === $payload['name']
                ? $branch->slug
                : $this->generateUniqueSlug($branch->user_id, $payload['name'], $branch->id),
            'phone' => $payload['phone'] ?? null,
            'address' => $payload['address'] ?? null,
            'currency_code' => CurrencyOptions::normalize($payload['currency_code'] ?? $branch->currency_code),
            'primary_color' => $payload['primary_color'] ?? null,
            'secondary_color' => $payload['secondary_color'] ?? null,
            'logo_path' => $newLogoPath ?? ($shouldRemoveLogo ? null : $branch->logo_path),
            'receipt_logo_path' => $newReceiptLogoPath ?? ($shouldRemoveReceiptLogo ? null : $branch->receipt_logo_path),
            'guest_language' => LanguageOptions::normalize($payload['guest_language'] ?? $branch->guest_language),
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

        $this->deleteBrandingImage($branch->logo_path);
        $this->deleteBrandingImage($branch->receipt_logo_path);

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

    private function storeBrandingImage(?UploadedFile $image): ?string
    {
        if ($image === null) {
            return null;
        }

        return $image->store('branch-branding', 'public');
    }

    private function deleteBrandingImage(?string $path): void
    {
        if ($path === null || Str::startsWith($path, ['http://', 'https://', 'data:'])) {
            return;
        }

        $diskPath = Str::startsWith($path, '/storage/')
            ? Str::after($path, '/storage/')
            : ltrim($path, '/');

        if ($diskPath !== '') {
            Storage::disk('public')->delete($diskPath);
        }
    }
}
