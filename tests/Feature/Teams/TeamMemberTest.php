<?php

use App\Enums\TeamRole;
use App\Models\Team;
use App\Models\User;

function createTeamMemberUser(): User
{
    /** @var User $user */
    $user = User::factory()->createOne();

    return $user;
}

test('team members can be created manually by owners', function () {
    $owner = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);

    $response = $this
        ->actingAs($owner)
        ->post(route('teams.members.store', $team), [
            'name' => 'Cashier One',
            'email' => 'cashier@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => TeamRole::Member->value,
        ]);

    $response->assertRedirect(route('teams.edit', $team));

    /** @var User $member */
    $member = User::query()->where('email', 'cashier@example.com')->firstOrFail();

    expect($member->belongsToTeam($team))->toBeTrue();
    expect($member->personalTeam())->not->toBeNull();
    expect($member->fresh()->currentTeam?->is($team))->toBeTrue();
});

test('team members can be created manually by admins', function () {
    $owner = createTeamMemberUser();
    $admin = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($admin, ['role' => TeamRole::Admin->value]);

    $response = $this
        ->actingAs($admin)
        ->post(route('teams.members.store', $team), [
            'name' => 'Server One',
            'email' => 'server@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => TeamRole::Member->value,
        ]);

    $response->assertRedirect(route('teams.edit', $team));

    $this->assertDatabaseHas('users', [
        'email' => 'server@example.com',
    ]);
});

test('team members cannot be created manually by members', function () {
    $owner = createTeamMemberUser();
    $member = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($member)
        ->post(route('teams.members.store', $team), [
            'name' => 'No Access',
            'email' => 'no-access@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => TeamRole::Member->value,
        ]);

    $response->assertForbidden();
});

test('team member roles can be updated by owners', function () {
    $owner = createTeamMemberUser();
    $member = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('teams.members.update', [$team, $member]), [
            'role' => TeamRole::Admin->value,
        ]);

    $response->assertRedirect(route('teams.edit', $team));

    expect($team->members()->where('user_id', $member->id)->first()->pivot->role->value)->toEqual(TeamRole::Admin->value);
});

test('team member roles can be updated by admins', function () {
    $owner = createTeamMemberUser();
    $admin = createTeamMemberUser();
    $member = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($admin, ['role' => TeamRole::Admin->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($admin)
        ->patch(route('teams.members.update', [$team, $member]), [
            'role' => TeamRole::Admin->value,
        ]);

    $response->assertRedirect(route('teams.edit', $team));

    expect($team->members()->where('user_id', $member->id)->first()->pivot->role->value)->toEqual(TeamRole::Admin->value);
});

test('team member roles cannot be updated by members', function () {
    $owner = createTeamMemberUser();
    $admin = createTeamMemberUser();
    $member = createTeamMemberUser();
    $anotherMember = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($admin, ['role' => TeamRole::Admin->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $team->members()->attach($anotherMember, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($member)
        ->patch(route('teams.members.update', [$team, $anotherMember]), [
            'role' => TeamRole::Admin->value,
        ]);

    $response->assertForbidden();
});

test('team members can be removed by owners', function () {
    $owner = createTeamMemberUser();
    $member = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($owner)
        ->delete(route('teams.members.destroy', [$team, $member]));

    $response->assertRedirect(route('teams.edit', $team));

    expect($member->fresh()->belongsToTeam($team))->toBeFalse();
});

test('team members can be removed by admins', function () {
    $owner = createTeamMemberUser();
    $admin = createTeamMemberUser();
    $member = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($admin, ['role' => TeamRole::Admin->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($admin)
        ->delete(route('teams.members.destroy', [$team, $member]));

    $response->assertRedirect(route('teams.edit', $team));

    expect($member->fresh()->belongsToTeam($team))->toBeFalse();
});

test('team members cannot be removed by members', function () {
    $owner = createTeamMemberUser();
    $admin = createTeamMemberUser();
    $member = createTeamMemberUser();
    $anotherMember = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($admin, ['role' => TeamRole::Admin->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $team->members()->attach($anotherMember, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($member)
        ->delete(route('teams.members.destroy', [$team, $anotherMember]));

    $response->assertForbidden();
});

test('team owner cannot be removed', function () {
    $owner = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);

    $response = $this
        ->actingAs($owner)
        ->delete(route('teams.members.destroy', [$team, $owner]));

    $response->assertForbidden();

    expect($owner->fresh()->belongsToTeam($team))->toBeTrue();
});

test('team member role cannot be set to owner', function () {
    $owner = createTeamMemberUser();
    $member = createTeamMemberUser();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('teams.members.update', [$team, $member]), [
            'role' => TeamRole::Owner->value,
        ]);

    $response->assertSessionHasErrors('role');

    expect($team->members()->where('user_id', $member->id)->first()->pivot->role->value)->toEqual(TeamRole::Member->value);
});

test('removed member current team is set to personal team', function () {
    $owner = createTeamMemberUser();
    $member = createTeamMemberUser();
    $personalTeam = $member->personalTeam();
    $team = Team::factory()->create();

    $team->members()->attach($owner, ['role' => TeamRole::Owner->value]);
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);

    $member->update(['current_team_id' => $team->id]);

    $this
        ->actingAs($owner)
        ->delete(route('teams.members.destroy', [$team, $member]));

    expect($member->fresh()->current_team_id)->toEqual($personalTeam->id);
});
