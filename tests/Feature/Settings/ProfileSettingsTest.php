<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia;

test('profile settings can update dashboard language', function () {
    $user = User::factory()->create([
        'preferred_language' => 'en',
    ]);

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('settings/profile')
            ->has('languageOptions', 2)
        );

    $this->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => $user->name,
            'email' => $user->email,
            'preferred_language' => 'id',
        ])
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->preferred_language)->toBe('id');
});
