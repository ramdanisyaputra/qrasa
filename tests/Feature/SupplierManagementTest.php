<?php

use App\Models\Branch;
use App\Models\Supplier;
use App\Models\User;

it('allows an owner to create update and delete suppliers for a branch', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);

    $this->actingAs($owner);

    $this->post(route('supply-chain.suppliers.store'), [
        'branch_id' => $branch->id,
        'name' => 'PT Segar Nusantara',
        'contact_person' => 'Dina',
        'phone' => '08123456789',
        'email' => 'dina@segar.test',
        'address' => 'Jakarta Timur',
        'payment_terms' => 'cod',
        'is_active' => true,
        'notes' => 'Pengiriman pagi',
    ])->assertRedirect(route('supply-chain.suppliers.index', ['branch_id' => $branch->id]));

    /** @var Supplier $supplier */
    $supplier = Supplier::query()->firstOrFail();

    expect($supplier->user_id)->toBe($owner->id)
        ->and($supplier->branch_id)->toBe($branch->id)
        ->and($supplier->name)->toBe('PT Segar Nusantara');

    $this->patch(route('supply-chain.suppliers.update', $supplier), [
        'branch_id' => $branch->id,
        'name' => 'PT Segar Nusantara Baru',
        'contact_person' => 'Dina Putri',
        'phone' => '08111111111',
        'email' => 'sales@segar.test',
        'address' => 'Bekasi',
        'payment_terms' => 'net_14',
        'is_active' => false,
        'notes' => 'Prioritas daging segar',
    ])->assertRedirect(route('supply-chain.suppliers.index', ['branch_id' => $branch->id]));

    $supplier->refresh();

    expect($supplier->name)->toBe('PT Segar Nusantara Baru')
        ->and($supplier->contact_person)->toBe('Dina Putri')
        ->and($supplier->payment_terms)->toBe('net_14')
        ->and($supplier->is_active)->toBeFalse();

    $this->delete(route('supply-chain.suppliers.destroy', $supplier))
        ->assertRedirect(route('supply-chain.suppliers.index', ['branch_id' => $branch->id]));

    $this->assertDatabaseMissing('suppliers', [
        'id' => $supplier->id,
    ]);
});
