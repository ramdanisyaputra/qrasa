<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\User;
use App\Support\BranchBranding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('preferred branch is reused across filtered pages', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Senopati',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Kemang',
    ]);

    createOrder(OrderStatus::Confirmed->value, $branchA);
    $selectedOrder = createOrder(OrderStatus::Confirmed->value, $branchB);

    $this->actingAs($owner)
        ->get(route('reports.index', ['branch_id' => $branchB->id]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('reports/index')
            ->where('filters.branch_id', $branchB->id)
        );

    $this->actingAs($owner)
        ->get(route('orders.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('orders/index')
            ->where('filters.branch_id', $branchB->id)
            ->where('filters.show_all_branches', false)
            ->has('orders', 1)
            ->where('orders.0.id', $selectedOrder->id)
            ->where('orders.0.branch_name', 'QRasa Kemang')
        );
});

test('branch slug query selects and remembers the active branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();

    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Alpha',
        'slug' => 'qrasa-alpha',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Bravo',
        'slug' => 'qrasa-bravo',
    ]);

    createOrder(OrderStatus::Confirmed->value, $branchA);
    $selectedOrder = createOrder(OrderStatus::Confirmed->value, $branchB);

    $this->actingAs($owner)
        ->get(route('menu.index', ['branch' => $branchB->slug]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('menu/index')
            ->where('selectedBranchId', $branchB->id)
        );

    $this->actingAs($owner)
        ->get(route('orders.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('orders/index')
            ->where('filters.branch_id', $branchB->id)
            ->has('orders', 1)
            ->where('orders.0.id', $selectedOrder->id)
        );
});

test('branch id query remains supported for legacy scoped links', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();

    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Legacy A',
        'slug' => 'qrasa-legacy-a',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Legacy B',
        'slug' => 'qrasa-legacy-b',
    ]);

    createOrder(OrderStatus::Confirmed->value, $branchA);
    $selectedOrder = createOrder(OrderStatus::Confirmed->value, $branchB);

    $this->actingAs($owner)
        ->get(route('payments.index', ['branch_id' => $branchB->id]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->where('filters.branch_id', $branchB->id)
            ->where('filters.show_all_branches', false)
            ->has('ordersAwaitingPayment', 1)
            ->where('ordersAwaitingPayment.0.id', $selectedOrder->id)
        );
});

test('explicit all branches filter does not clear remembered branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Bandung',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Jakarta',
        'primary_color' => '#123abc',
        'secondary_color' => '#456def',
        'logo_path' => 'branch-branding/jakarta-logo.png',
    ]);

    createOrder(OrderStatus::Confirmed->value, $branchA);
    $selectedOrder = createOrder(OrderStatus::Confirmed->value, $branchB);

    $this->actingAs($owner)
        ->get(route('payments.index', ['branch_id' => $branchB->id]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->where('filters.branch_id', $branchB->id)
            ->where('filters.show_all_branches', false)
            ->where('branding.primary_color', '#123abc')
            ->where('branding.secondary_color', '#456def')
            ->where('branding.logo_url', '/storage/branch-branding/jakarta-logo.png')
            ->has('ordersAwaitingPayment', 1)
            ->where('ordersAwaitingPayment.0.id', $selectedOrder->id)
        );

    $this->actingAs($owner)
        ->get(route('payments.index', ['branch' => 'all']))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->where('filters.branch_id', null)
            ->where('filters.show_all_branches', true)
            ->where('branding.primary_color', BranchBranding::DEFAULT_PRIMARY_COLOR)
            ->where('branding.secondary_color', BranchBranding::DEFAULT_SECONDARY_COLOR)
            ->where('branding.logo_url', BranchBranding::DEFAULT_LOGO_URL)
            ->has('ordersAwaitingPayment', 2)
        );

    $this->actingAs($owner)
        ->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->where('filters.branch_id', $branchB->id)
            ->where('filters.show_all_branches', false)
            ->where('branding.primary_color', '#123abc')
            ->where('branding.secondary_color', '#456def')
            ->where('branding.logo_url', '/storage/branch-branding/jakarta-logo.png')
            ->has('ordersAwaitingPayment', 1)
            ->where('ordersAwaitingPayment.0.id', $selectedOrder->id)
        );
});

test('inaccessible branch slug cannot select another owners branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();
    /** @var User $otherOwner */
    $otherOwner = User::factory()->create();

    /** @var Branch $safeBranch */
    $safeBranch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Safe',
        'slug' => 'qrasa-safe',
    ]);
    /** @var Branch $privateBranch */
    $privateBranch = Branch::factory()->create([
        'user_id' => $otherOwner->id,
        'name' => 'QRasa Private',
        'slug' => 'qrasa-private',
    ]);

    $this->actingAs($owner)
        ->get(route('menu.index', ['branch' => $privateBranch->slug]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('menu/index')
            ->where('selectedBranchId', $safeBranch->id)
        );
});

test('ambiguous branch slug does not override remembered branch for staff users', function () {
    /** @var User $ownerA */
    $ownerA = User::factory()->create();
    $ownerA->branches()->delete();
    /** @var User $ownerB */
    $ownerB = User::factory()->create();
    $ownerB->branches()->delete();
    /** @var User $member */
    $member = User::factory()->create();
    $member->branches()->delete();

    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $ownerA->id,
        'name' => 'Alpha Shared',
        'slug' => 'shared-branch',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $ownerB->id,
        'name' => 'Beta Shared',
        'slug' => 'shared-branch',
    ]);
    /** @var Branch $rememberedBranch */
    $rememberedBranch = Branch::factory()->create([
        'user_id' => $ownerB->id,
        'name' => 'Gamma Remembered',
        'slug' => 'gamma-remembered',
    ]);

    $branchA->members()->attach($member->id);
    $branchB->members()->attach($member->id);
    $rememberedBranch->members()->attach($member->id);

    $this->actingAs($member)
        ->withSession(["preferred_branch_id.{$member->id}" => $rememberedBranch->id])
        ->get(route('menu.index', ['branch' => 'shared-branch']))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('menu/index')
            ->where('selectedBranchId', $rememberedBranch->id)
        );
});

test('tax and service charge page follows remembered preferred branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Surabaya',
        'slug' => 'qrasa-surabaya',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Bali',
        'slug' => 'qrasa-bali',
    ]);

    $this->actingAs($owner)
        ->get(route('reports.index', ['branch_id' => $branchB->id]))
        ->assertOk();

    $this->actingAs($owner)
        ->get(route('tax-service-charge.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('tax-service-charge/index')
            ->where('branch.id', $branchB->id)
            ->where('branch.slug', 'qrasa-bali')
        );
});

test('branch scoped redirects prefer branch slug', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Redirect',
        'slug' => 'qrasa-redirect',
    ]);

    $this->actingAs($owner)
        ->post(route('dining-tables.store'), [
            'branch_id' => $branch->id,
            'code' => 'A1',
            'seats' => 4,
            'status' => 'available',
        ])
        ->assertRedirect(route('dining-tables.index', ['branch' => $branch->slug]));
});

test('preferred branch can be changed from shared navigation', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Sidebar',
    ]);

    createOrder(OrderStatus::Confirmed->value, $branch);

    $this->actingAs($owner)
        ->post(route('branch-preference.update'), [
            'branch_id' => $branch->id,
        ])
        ->assertRedirect();

    $this->actingAs($owner)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('reports/index')
            ->where('filters.branch_id', $branch->id)
            ->where('selectedBranch.name', 'QRasa Sidebar')
        );
});

test('preferred branch cannot be changed to an inaccessible branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $otherBranch */
    $otherBranch = Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
        'name' => 'QRasa Private',
    ]);

    $this->actingAs($owner)
        ->from(route('dashboard'))
        ->post(route('branch-preference.update'), [
            'branch_id' => $otherBranch->id,
        ])
        ->assertSessionHasErrors('branch_id');
});
