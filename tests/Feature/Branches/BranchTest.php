<?php

use App\Enums\TeamRole;
use App\Models\Branch;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('team members can access branches index', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('branches.index', ['current_team' => $user->currentTeam->slug]));

    $response->assertSuccessful();
});

test('owners can create branches', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post(route('branches.store', ['current_team' => $owner->currentTeam->slug]), [
            'name' => 'Branch Braga',
            'phone' => '081234567890',
            'address' => 'Jalan Braga No. 88',
            'is_active' => true,
        ]);

    $response->assertRedirect(route('branches.index', ['current_team' => $owner->currentTeam->slug]));

    $this->assertDatabaseHas('branches', [
        'team_id' => $owner->currentTeam->id,
        'name' => 'Branch Braga',
        'slug' => 'branch-braga',
    ]);
});

test('members cannot create branches', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;

    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $response = $this
        ->actingAs($member)
        ->post(route('branches.store', ['current_team' => $team->slug]), [
            'name' => 'Branch Cibadak',
        ]);

    $response->assertForbidden();
});

test('owners can update branches', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
        'name' => 'Branch Lama',
        'slug' => 'branch-lama',
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('branches.update', [
            'current_team' => $owner->currentTeam->slug,
            'branch' => $branch->id,
        ]), [
            'name' => 'Branch Baru',
            'phone' => '082222222222',
            'address' => 'Alamat baru',
            'is_active' => false,
        ]);

    $response->assertRedirect(route('branches.index', ['current_team' => $owner->currentTeam->slug]));

    $this->assertDatabaseHas('branches', [
        'id' => $branch->id,
        'name' => 'Branch Baru',
        'slug' => 'branch-baru',
        'is_active' => false,
    ]);
});

test('branch updates are isolated by team', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $otherTeam = Team::factory()->create();
    $otherTeam->members()->attach($owner, ['role' => TeamRole::Admin->value]);

    $foreignBranch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('branches.update', [
            'current_team' => $otherTeam->slug,
            'branch' => $foreignBranch->id,
        ]), [
            'name' => 'Tidak Boleh',
        ]);

    $response->assertNotFound();
});

test('owners can delete branches', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->delete(route('branches.destroy', [
            'current_team' => $owner->currentTeam->slug,
            'branch' => $branch->id,
        ]));

    $response->assertRedirect(route('branches.index', ['current_team' => $owner->currentTeam->slug]));

    $this->assertDatabaseMissing('branches', [
        'id' => $branch->id,
    ]);
});
