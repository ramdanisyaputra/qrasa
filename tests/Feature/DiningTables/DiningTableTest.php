<?php

use App\Enums\TeamRole;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('team members can access dining tables index', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('dining-tables.index', ['current_team' => $user->currentTeam->slug]));

    $response->assertSuccessful();
});

test('owners can create dining tables', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post(route('dining-tables.store', ['current_team' => $owner->currentTeam->slug]), [
            'branch_id' => $branch->id,
            'code' => 'A7',
            'seats' => 4,
            'status' => 'available',
        ]);

    $response->assertRedirect(route('dining-tables.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseHas('dining_tables', [
        'branch_id' => $branch->id,
        'code' => 'A7',
    ]);
});

test('members cannot create dining tables', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $branch = Branch::factory()->create(['team_id' => $team->id]);

    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $response = $this
        ->actingAs($member)
        ->post(route('dining-tables.store', ['current_team' => $team->slug]), [
            'branch_id' => $branch->id,
            'code' => 'B1',
            'seats' => 4,
            'status' => 'available',
        ]);

    $response->assertForbidden();
});

test('owners can update dining tables', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'code' => 'C3',
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('dining-tables.update', [
            'current_team' => $owner->currentTeam->slug,
            'dining_table' => $table->id,
        ]), [
            'branch_id' => $branch->id,
            'code' => 'C5',
            'seats' => 6,
            'status' => 'reserved',
        ]);

    $response->assertRedirect(route('dining-tables.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseHas('dining_tables', [
        'id' => $table->id,
        'code' => 'C5',
        'seats' => 6,
        'status' => 'reserved',
    ]);
});

test('table updates are scoped to current team branch validation', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $otherTeam = Team::factory()->create();
    $otherTeam->members()->attach($owner, ['role' => TeamRole::Admin->value]);

    $foreignBranch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
    ]);
    $foreignTable = DiningTable::factory()->create([
        'branch_id' => $foreignBranch->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('dining-tables.update', [
            'current_team' => $otherTeam->slug,
            'dining_table' => $foreignTable->id,
        ]), [
            'branch_id' => $foreignBranch->id,
            'code' => 'X1',
            'seats' => 4,
            'status' => 'available',
        ]);

    $response->assertSessionHasErrors('branch_id');
});

test('owners can delete dining tables', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $table = DiningTable::factory()->create(['branch_id' => $branch->id]);

    $response = $this
        ->actingAs($owner)
        ->delete(route('dining-tables.destroy', [
            'current_team' => $owner->currentTeam->slug,
            'dining_table' => $table->id,
        ]));

    $response->assertRedirect(route('dining-tables.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseMissing('dining_tables', ['id' => $table->id]);
});
