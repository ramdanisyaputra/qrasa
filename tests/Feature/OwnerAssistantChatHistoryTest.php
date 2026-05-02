<?php

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Models\Branch;
use App\Models\OwnerAssistantMessage;
use App\Models\User;
use App\Services\OwnerAssistantChatHistory;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

test('owner assistant saves raw chat messages after a response', function () {
    Event::fake([OwnerAssistantResponseReady::class]);
    OwnerAssistant::fake(['Jawaban operasional']);

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();

    $this->actingAs($user)
        ->postJson(route('assistant.ask'), [
            'prompt' => 'Apa yang harus saya cek hari ini?',
            'request_id' => $requestId,
            'period' => 'today',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
        ])
        ->assertOk()
        ->assertJsonPath('message', 'Jawaban operasional');

    expect(OwnerAssistantMessage::query()->count())->toBe(2);

    $messages = OwnerAssistantMessage::query()->orderBy('id')->get();

    expect($messages[0]->role)->toBe('user')
        ->and($messages[0]->content)->toBe('Apa yang harus saya cek hari ini?')
        ->and($messages[0]->branch_id)->toBe($branch->id)
        ->and($messages[1]->role)->toBe('assistant')
        ->and($messages[1]->content)->toBe('Jawaban operasional');
});

test('dashboard loads the latest ten assistant chat messages for the active scope', function () {
    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();
    $chatHistory = app(OwnerAssistantChatHistory::class);

    foreach (range(1, 6) as $index) {
        $chatHistory->storeExchange(
            user: $user,
            conversationId: $conversationId,
            requestId: (string) Str::uuid(),
            branchId: $branch->id,
            includeAllBranches: false,
            period: '7d',
            prompt: "Pertanyaan {$index}",
            response: "Jawaban {$index}",
        );
    }

    $this->actingAs($user)
        ->get(route('dashboard', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('assistantHistory.conversation_id', $conversationId)
            ->has('assistantHistory.messages', 10)
            ->where('assistantHistory.messages.0.content', 'Pertanyaan 2')
            ->where('assistantHistory.messages.9.content', 'Jawaban 6')
        );
});

test('assistant history endpoint returns the latest messages for the requested scope', function () {
    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();
    $chatHistory = app(OwnerAssistantChatHistory::class);

    foreach (range(1, 6) as $index) {
        $chatHistory->storeExchange(
            user: $user,
            conversationId: $conversationId,
            requestId: (string) Str::uuid(),
            branchId: $branch->id,
            includeAllBranches: false,
            period: '7d',
            prompt: "Pertanyaan {$index}",
            response: "Jawaban {$index}",
        );
    }

    $this->actingAs($user)
        ->getJson(route('assistant.history', ['branch_id' => $branch->id]))
        ->assertOk()
        ->assertJsonPath('conversation_id', $conversationId)
        ->assertJsonCount(10, 'messages')
        ->assertJsonPath('messages.0.content', 'Pertanyaan 2')
        ->assertJsonPath('messages.9.content', 'Jawaban 6');
});

test('owner assistant can stream response chunks and save the exchange', function () {
    Event::fake([OwnerAssistantResponseReady::class]);
    OwnerAssistant::fake(['Jawaban streaming operasional']);

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();

    $response = $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'Kasih ringkasan cepat',
            'request_id' => $requestId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
        ], [
            'Accept' => 'text/event-stream',
        ])
        ->assertOk()
        ->assertHeader('content-type', 'text/event-stream; charset=UTF-8');

    $stream = $response->streamedContent();

    expect($stream)
        ->toContain('event: start')
        ->toContain('event: delta')
        ->toContain('Jawaban')
        ->toContain('event: done');

    expect(OwnerAssistantMessage::query()->count())->toBe(2);
});
