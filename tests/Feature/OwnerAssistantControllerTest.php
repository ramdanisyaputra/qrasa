<?php

use App\Ai\Agents\OwnerAssistant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Ai\Prompts\AgentPrompt;

uses(RefreshDatabase::class);

test('guests cannot access owner assistant endpoint', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $response = $this->postJson(route('assistant.ask', [
        'current_team' => $owner->currentTeam->slug,
    ]), [
        'prompt' => 'Ringkas performa hari ini',
    ]);

    $response->assertUnauthorized();
});

test('authenticated team members can ask owner assistant', function () {
    OwnerAssistant::fake([
        'Order hari ini meningkat, fokus dorong repeat order pada jam makan malam.',
    ]);

    /** @var User $owner */
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->postJson(route('assistant.ask', [
            'current_team' => $owner->currentTeam->slug,
        ]), [
            'prompt' => 'Bagaimana performa operasional tim saya hari ini?',
        ]);

    $response
        ->assertSuccessful()
        ->assertJsonPath('message', 'Order hari ini meningkat, fokus dorong repeat order pada jam makan malam.')
        ->assertJsonStructure(['message', 'conversation_id']);

    OwnerAssistant::assertPrompted(function (AgentPrompt $prompt) use ($owner) {
        return $prompt->contains('Bagaimana performa operasional tim saya hari ini?')
            && $prompt->contains((string) $owner->currentTeam->name);
    });
});

test('users cannot ask assistant for teams they do not belong to', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $intruder */
    $intruder = User::factory()->create();

    $response = $this
        ->actingAs($intruder)
        ->postJson(route('assistant.ask', [
            'current_team' => $owner->currentTeam->slug,
        ]), [
            'prompt' => 'Berikan insight penjualan.',
        ]);

    $response->assertForbidden();
});
