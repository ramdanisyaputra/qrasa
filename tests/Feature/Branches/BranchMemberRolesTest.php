<?php

use App\Enums\BranchRole;
use App\Enums\TeamRole;
use App\Models\Branch;
use App\Models\BranchMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('admin can assign multiple roles to the same user in one branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $branch = Branch::factory()->create(['team_id' => $team->id]);

    $this
        ->actingAs($owner)
        ->post(route('branches.members.store', [
            'team' => $team->slug,
            'branch' => $branch->id,
        ]), [
            'user_id' => $member->id,
            'role' => BranchRole::Cashier->value,
        ])
        ->assertRedirect();

    $this
        ->actingAs($owner)
        ->post(route('branches.members.store', [
            'team' => $team->slug,
            'branch' => $branch->id,
        ]), [
            'user_id' => $member->id,
            'role' => BranchRole::Kitchen->value,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('branch_members', [
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'user_id' => $member->id,
        'role' => BranchRole::Cashier->value,
    ]);

    $this->assertDatabaseHas('branch_members', [
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'user_id' => $member->id,
        'role' => BranchRole::Kitchen->value,
    ]);

    expect($member->branchRoles($branch)->map->value->all())->toEqualCanonicalizing([
        BranchRole::Cashier->value,
        BranchRole::Kitchen->value,
    ]);
});

test('admin can remove a specific branch role assignment', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $branch = Branch::factory()->create(['team_id' => $team->id]);

    $cashierMembership = BranchMembership::query()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'user_id' => $member->id,
        'role' => BranchRole::Cashier->value,
    ]);

    BranchMembership::query()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'user_id' => $member->id,
        'role' => BranchRole::Kitchen->value,
    ]);

    $this
        ->actingAs($owner)
        ->delete(route('branches.members.destroy', [
            'team' => $team->slug,
            'branch' => $branch->id,
            'membership' => $cashierMembership->id,
        ]))
        ->assertRedirect();

    $this->assertDatabaseMissing('branch_members', [
        'id' => $cashierMembership->id,
    ]);

    $this->assertDatabaseHas('branch_members', [
        'branch_id' => $branch->id,
        'user_id' => $member->id,
        'role' => BranchRole::Kitchen->value,
    ]);
});
