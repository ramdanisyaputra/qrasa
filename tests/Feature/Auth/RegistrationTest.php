<?php

use App\Models\Branch;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('auth/register')
            ->where('defaultCurrencyCode', 'IDR')
            ->has('currencyOptions')
        );
});

test('new users can register', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();

    $user = User::where('email', 'test@example.com')->first();
    $response->assertRedirect(route('dashboard'));
    $this->assertDatabaseHas('branches', [
        'user_id' => $user?->id,
        'currency_code' => 'IDR',
    ]);
});

test('new users can choose their business currency', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Currency User',
        'email' => 'currency@example.com',
        'currency_code' => 'USD',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();

    $user = User::where('email', 'currency@example.com')->firstOrFail();
    $branch = Branch::where('user_id', $user->id)->firstOrFail();

    $response->assertRedirect(route('dashboard'));
    expect($branch->currency_code)->toBe('USD');
});

test('registration rejects unsupported currency codes', function () {
    $this->post(route('register.store'), [
        'name' => 'Unsupported Currency User',
        'email' => 'unsupported-currency@example.com',
        'currency_code' => 'ZZZ',
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertInvalid(['currency_code']);
});
