<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\User;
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

    $this->actingAs($owner)
        ->get(route('payments.index', ['branch_id' => 'all']))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->where('filters.branch_id', null)
            ->where('filters.show_all_branches', true)
            ->has('ordersAwaitingPayment', 2)
        );

    $this->actingAs($owner)
        ->get(route('payments.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->where('filters.branch_id', $branchB->id)
            ->where('filters.show_all_branches', false)
            ->has('ordersAwaitingPayment', 1)
            ->where('ordersAwaitingPayment.0.id', $selectedOrder->id)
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
