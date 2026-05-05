<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('kitchen board surfaces new qr orders before cashier confirmation', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();

    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    createOrder(OrderStatus::New->value, $branch);
    createOrder(OrderStatus::Confirmed->value, $branch);

    $this->actingAs($owner)
        ->get(route('kitchen.index', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('kitchen/index')
            ->where('metrics.incoming_count', 2)
            ->where('metrics.needs_confirmation_count', 1)
            ->has('sections.incoming.orders', 2)
            ->where('sections.incoming.label', 'Needs Confirmation')
        );
});
