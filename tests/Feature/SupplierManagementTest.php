<?php

use App\Models\Branch;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\UploadedFile;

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
    ])->assertRedirect(route('supply-chain.suppliers.index', ['branch' => $branch->slug]));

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
    ])->assertRedirect(route('supply-chain.suppliers.index', ['branch' => $branch->slug]));

    $supplier->refresh();

    expect($supplier->name)->toBe('PT Segar Nusantara Baru')
        ->and($supplier->contact_person)->toBe('Dina Putri')
        ->and($supplier->payment_terms)->toBe('net_14')
        ->and($supplier->is_active)->toBeFalse();

    $this->delete(route('supply-chain.suppliers.destroy', $supplier))
        ->assertRedirect(route('supply-chain.suppliers.index', ['branch' => $branch->slug]));

    $this->assertDatabaseMissing('suppliers', [
        'id' => $supplier->id,
    ]);
});

it('imports suppliers into the selected branch', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $existingSupplier = Supplier::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'name' => 'Existing Supplier',
        'contact_person' => 'Old Contact',
    ]);

    $this->actingAs($owner);

    $file = UploadedFile::fake()->createWithContent('suppliers.csv', implode("\n", [
        'name,contact_person,phone,email,address,payment_terms,is_active,notes',
        'New Supplier,John Doe,0812,john@doe.test,Jakarta,net_30,true,Fast response',
        'Existing Supplier,New Contact,0899,sales@existing.test,Bandung,cod,false,Updated notes',
    ]));

    $this->post(route('supply-chain.suppliers.import'), [
        'branch_id' => $branch->id,
        'file' => $file,
    ])->assertRedirect(route('supply-chain.suppliers.index', ['branch' => $branch->slug]));

    expect(Supplier::query()->where('branch_id', $branch->id)->count())->toBe(2);

    $newSupplier = Supplier::query()->where('name', 'New Supplier')->firstOrFail();
    expect($newSupplier->contact_person)->toBe('John Doe')
        ->and($newSupplier->phone)->toBe('0812')
        ->and($newSupplier->email)->toBe('john@doe.test')
        ->and($newSupplier->address)->toBe('Jakarta')
        ->and($newSupplier->payment_terms)->toBe('net_30')
        ->and($newSupplier->is_active)->toBeTrue()
        ->and($newSupplier->notes)->toBe('Fast response');

    $updatedSupplier = $existingSupplier->fresh();
    expect($updatedSupplier->contact_person)->toBe('New Contact')
        ->and($updatedSupplier->phone)->toBe('0899')
        ->and($updatedSupplier->email)->toBe('sales@existing.test')
        ->and($updatedSupplier->address)->toBe('Bandung')
        ->and($updatedSupplier->payment_terms)->toBe('cod')
        ->and($updatedSupplier->is_active)->toBeFalse()
        ->and($updatedSupplier->notes)->toBe('Updated notes');
});
