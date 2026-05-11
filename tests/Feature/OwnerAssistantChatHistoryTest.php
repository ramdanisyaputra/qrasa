<?php

use App\Ai\Agents\OwnerAssistant;
use App\Events\OwnerAssistantResponseReady;
use App\Jobs\ProcessOwnerAssistantPrompt;
use App\Models\Branch;
use App\Models\OwnerAssistantMessage;
use App\Models\User;
use App\Services\OwnerAssistantChatHistory;
use App\Support\OwnerAssistantContextBuilder;
use App\Support\OwnerAssistantPromptComposer;
use App\Support\OwnerAssistantProviderErrors;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Laravel\Ai\Exceptions\RateLimitedException;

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
        ->assertJsonPath('messages.9.content', 'Jawaban 6')
        ->assertJsonPath('has_more', true);
});

test('assistant history endpoint paginates older messages for the requested conversation', function () {
    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();
    $chatHistory = app(OwnerAssistantChatHistory::class);

    foreach (range(1, 8) as $index) {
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

    $latestResponse = $this->actingAs($user)
        ->getJson(route('assistant.history', ['branch_id' => $branch->id]))
        ->assertOk()
        ->assertJsonCount(10, 'messages')
        ->assertJsonPath('messages.0.content', 'Pertanyaan 4')
        ->assertJsonPath('messages.9.content', 'Jawaban 8')
        ->assertJsonPath('has_more', true);

    $beforeId = $latestResponse->json('next_before_id');

    expect(is_int($beforeId))->toBeTrue();

    $this->actingAs($user)
        ->getJson(route('assistant.history', [
            'branch_id' => $branch->id,
            'conversation_id' => $conversationId,
            'before_id' => $beforeId,
        ]))
        ->assertOk()
        ->assertJsonPath('conversation_id', $conversationId)
        ->assertJsonCount(6, 'messages')
        ->assertJsonPath('messages.0.content', 'Pertanyaan 1')
        ->assertJsonPath('messages.5.content', 'Jawaban 3')
        ->assertJsonPath('has_more', false)
        ->assertJsonPath('next_before_id', null);
});

test('owner assistant queues sse-preferring requests and saves the exchange', function () {
    Event::fake([OwnerAssistantResponseReady::class]);
    OwnerAssistant::fake(['Jawaban async operasional']);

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
        ->assertStatus(202)
        ->assertJsonPath('queued', true)
        ->assertJsonPath('request_id', $requestId);

    expect(OwnerAssistantMessage::query()->count())->toBe(2);

    $this
        ->actingAs($user)
        ->getJson(route('assistant.response', [
            'requestId' => $requestId,
            'branch_id' => $branch->id,
        ]))
        ->assertOk()
        ->assertJsonPath('done', true)
        ->assertJsonPath('request_id', $requestId)
        ->assertJsonPath('message', 'Jawaban async operasional');
});

test('queued assistant progress remains visible after reload while job is pending', function () {
    Queue::fake();

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();

    $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'lanjut buat recipe',
            'request_id' => $requestId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(202)
        ->assertJsonPath('queued', true)
        ->assertJsonPath('request_id', $requestId);

    Queue::assertPushed(ProcessOwnerAssistantPrompt::class);

    $this
        ->actingAs($user)
        ->getJson(route('assistant.history', ['branch_id' => $branch->id]))
        ->assertOk()
        ->assertJsonPath('messages.0.role', 'user')
        ->assertJsonPath('messages.0.content', 'lanjut buat recipe')
        ->assertJsonPath('messages.1.role', 'assistant')
        ->assertJsonPath('messages.1.content', '')
        ->assertJsonPath('messages.1.pending', true)
        ->assertJsonPath('messages.1.streaming', true)
        ->assertJsonPath('messages.1.progressStep', 'processing')
        ->assertJsonPath('messages.1.requestId', $requestId);

    $this
        ->actingAs($user)
        ->getJson(route('assistant.response', [
            'requestId' => $requestId,
            'branch_id' => $branch->id,
        ]))
        ->assertOk()
        ->assertJsonPath('done', false)
        ->assertJsonPath('request_id', $requestId);
});

test('owner assistant rejects another queued prompt while the previous reply is pending', function () {
    Queue::fake();

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();

    $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'lanjut buat recipe',
            'request_id' => (string) Str::uuid(),
            'conversation_id' => $conversationId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(202)
        ->assertJsonPath('queued', true);

    $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'lanjut lagi',
            'request_id' => (string) Str::uuid(),
            'conversation_id' => $conversationId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(409)
        ->assertJsonPath('message', 'AI masih memproses pesan sebelumnya. Tunggu sampai jawabannya selesai dulu, lalu kirim instruksi berikutnya.');

    Queue::assertPushed(ProcessOwnerAssistantPrompt::class, 1);
});

test('stale pending assistant replies expire instead of blocking the next prompt', function () {
    Queue::fake();

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();
    $oldRequestId = (string) Str::uuid();

    app(OwnerAssistantChatHistory::class)->storePendingExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: $oldRequestId,
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: 'lanjut buat recipe',
    );

    OwnerAssistantMessage::query()
        ->where('request_id', $oldRequestId)
        ->where('role', 'assistant')
        ->update(['updated_at' => now()->subMinutes(OwnerAssistantChatHistory::PENDING_RESPONSE_STALE_MINUTES + 1)]);

    $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'cek operasional hari ini',
            'request_id' => (string) Str::uuid(),
            'conversation_id' => $conversationId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(202)
        ->assertJsonPath('queued', true);

    $this->assertDatabaseHas('owner_assistant_messages', [
        'request_id' => $oldRequestId,
        'role' => 'assistant',
        'content' => 'Proses AI sebelumnya tidak selesai. Silakan kirim ulang instruksinya kalau masih ingin dilanjutkan.',
    ]);

    Queue::assertPushed(ProcessOwnerAssistantPrompt::class, 1);
});

test('owner assistant answers pure greetings from local memory without queueing provider', function () {
    Queue::fake();

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();

    $response = $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'halo',
            'request_id' => $requestId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertOk()
        ->assertJsonPath('memory_hit', true)
        ->assertJsonPath('request_id', $requestId);

    expect($response->json('message'))->toContain('Halo, saya siap bantu');

    Queue::assertNothingPushed();
});

test('owner assistant uses recent provider interruption memory instead of queueing another prompt', function () {
    Queue::fake();

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();
    $requestId = (string) Str::uuid();

    app(OwnerAssistantChatHistory::class)->storeExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: (string) Str::uuid(),
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: 'lanjut buat recipe',
        response: OwnerAssistantProviderErrors::rateLimitMessage('id', 'lanjut buat recipe'),
    );

    app(OwnerAssistantChatHistory::class)->storeExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: (string) Str::uuid(),
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: 'halo',
        response: 'Halo, saya siap bantu. Tanyakan operasional hari ini, stok, menu, supplier, atau kirim instruksi yang spesifik untuk proses terakhir.',
    );

    $response = $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'cek operasional hari ini',
            'request_id' => $requestId,
            'conversation_id' => $conversationId,
            'period' => 'today',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertOk()
        ->assertJsonPath('memory_hit', true)
        ->assertJsonPath('request_id', $requestId)
        ->assertJsonPath('conversation_id', $conversationId);

    expect($response->json('message'))
        ->toContain('tidak mengirim request baru')
        ->toContain('rate limit provider');

    $this->assertDatabaseHas('owner_assistant_messages', [
        'request_id' => $requestId,
        'role' => 'assistant',
        'content' => $response->json('message'),
    ]);

    Queue::assertNothingPushed();
});

test('provider interruption memory expires and allows queued prompts again', function () {
    Queue::fake();
    config(['ai.owner_assistant.rate_limit_cooldown_seconds' => 60]);

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $conversationId = (string) Str::uuid();
    $oldRequestId = (string) Str::uuid();

    app(OwnerAssistantChatHistory::class)->storeExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: $oldRequestId,
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: 'lanjut buat recipe',
        response: OwnerAssistantProviderErrors::rateLimitMessage('id', 'lanjut buat recipe'),
    );

    OwnerAssistantMessage::query()
        ->where('request_id', $oldRequestId)
        ->where('role', 'assistant')
        ->update([
            'created_at' => now()->subSeconds(61),
            'updated_at' => now()->subSeconds(61),
        ]);

    $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'cek operasional hari ini',
            'request_id' => (string) Str::uuid(),
            'conversation_id' => $conversationId,
            'period' => 'today',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(202)
        ->assertJsonPath('queued', true);

    Queue::assertPushed(ProcessOwnerAssistantPrompt::class, 1);
});

test('owner assistant accepts single-letter choice replies over queued chat requests', function () {
    Event::fake([OwnerAssistantResponseReady::class]);
    OwnerAssistant::fake(['Siap, saya lanjutkan paket A.']);

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();

    $response = $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => 'a',
            'request_id' => $requestId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(202)
        ->assertJsonPath('queued', true)
        ->assertJsonPath('request_id', $requestId);

    $this
        ->actingAs($user)
        ->getJson(route('assistant.response', [
            'requestId' => $requestId,
            'branch_id' => $branch->id,
        ]))
        ->assertOk()
        ->assertJsonPath('done', true)
        ->assertJsonPath('message', 'Siap, saya lanjutkan paket A.');
});

test('assistant prompt validation returns json for sse-preferring requests', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $this
        ->actingAs($user)
        ->post(route('assistant.ask'), [
            'prompt' => str_repeat('x', 2001),
            'request_id' => (string) Str::uuid(),
        ], [
            'Accept' => 'text/event-stream, application/json',
            'X-Requested-With' => 'XMLHttpRequest',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['prompt']);
});

test('synchronous assistant returns a visible localized rate limit message', function () {
    OwnerAssistant::fake(fn () => throw RateLimitedException::forProvider('openai'));

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);

    $this
        ->actingAs($user)
        ->postJson(route('assistant.ask'), [
            'prompt' => 'lanjut buat recipe',
            'request_id' => (string) Str::uuid(),
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ])
        ->assertStatus(429)
        ->assertJsonPath('message', 'AI sedang kena rate limit dari provider. Jika tadi ada aksi data, sebagian mungkin sudah tersimpan; cek data terbaru lalu kirim "lanjut" untuk meneruskan batch berikutnya.');
});

test('queued assistant completes visibly when provider rate limit happens before tools run', function () {
    Event::fake([OwnerAssistantResponseReady::class]);
    OwnerAssistant::fake(fn () => throw RateLimitedException::forProvider('openai'));

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();
    $conversationId = (string) Str::uuid();
    $prompt = 'cek stock hari ini';

    app(OwnerAssistantChatHistory::class)->storePendingExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: $requestId,
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: $prompt,
    );

    $job = (new ProcessOwnerAssistantPrompt(
        userId: (int) $user->id,
        payload: [
            'prompt' => $prompt,
            'request_id' => $requestId,
            'conversation_id' => $conversationId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ],
        requestId: $requestId,
        conversationId: $conversationId,
        branchId: (int) $branch->id,
        includeAllBranches: false,
    ))->withFakeQueueInteractions();

    $job->handle(
        app(OwnerAssistantContextBuilder::class),
        app(OwnerAssistantPromptComposer::class),
        app(OwnerAssistantChatHistory::class),
    );

    $job->assertNotReleased();

    $this->assertDatabaseHas('owner_assistant_messages', [
        'request_id' => $requestId,
        'role' => 'assistant',
        'content' => 'AI sedang kena rate limit dari provider. Jika tadi ada aksi data, sebagian mungkin sudah tersimpan; cek data terbaru lalu kirim "lanjut" untuk meneruskan batch berikutnya.',
    ]);

    Event::assertDispatched(OwnerAssistantResponseReady::class);
});

test('queued assistant completes visibly when provider rate limit happens after tools run', function () {
    Event::fake([OwnerAssistantResponseReady::class]);

    $thrower = new class
    {
        public function continueWithToolResults(): never
        {
            throw RateLimitedException::forProvider('openai');
        }
    };

    OwnerAssistant::fake(fn () => $thrower->continueWithToolResults());

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();
    $conversationId = (string) Str::uuid();
    $prompt = 'lanjut buat recipe';

    app(OwnerAssistantChatHistory::class)->storePendingExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: $requestId,
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: $prompt,
    );

    $job = (new ProcessOwnerAssistantPrompt(
        userId: (int) $user->id,
        payload: [
            'prompt' => $prompt,
            'request_id' => $requestId,
            'conversation_id' => $conversationId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ],
        requestId: $requestId,
        conversationId: $conversationId,
        branchId: (int) $branch->id,
        includeAllBranches: false,
    ))->withFakeQueueInteractions();

    $job->handle(
        app(OwnerAssistantContextBuilder::class),
        app(OwnerAssistantPromptComposer::class),
        app(OwnerAssistantChatHistory::class),
    );

    $job->assertNotReleased();

    $this->assertDatabaseHas('owner_assistant_messages', [
        'request_id' => $requestId,
        'role' => 'assistant',
        'content' => 'AI sedang kena rate limit dari provider. Jika tadi ada aksi data, sebagian mungkin sudah tersimpan; cek data terbaru lalu kirim "lanjut" untuk meneruskan batch berikutnya.',
    ]);

    Event::assertDispatched(OwnerAssistantResponseReady::class);
});

test('failed queued assistant job completes its pending placeholder', function () {
    Event::fake([OwnerAssistantResponseReady::class]);

    /** @var User $user */
    $user = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $user->id]);
    $requestId = (string) Str::uuid();
    $conversationId = (string) Str::uuid();
    $prompt = 'lanjut buat recipe';

    app(OwnerAssistantChatHistory::class)->storePendingExchange(
        user: $user,
        conversationId: $conversationId,
        requestId: $requestId,
        branchId: $branch->id,
        includeAllBranches: false,
        period: '7d',
        prompt: $prompt,
    );

    (new ProcessOwnerAssistantPrompt(
        userId: (int) $user->id,
        payload: [
            'prompt' => $prompt,
            'request_id' => $requestId,
            'conversation_id' => $conversationId,
            'period' => '7d',
            'branch_id' => $branch->id,
            'include_all_branches' => false,
            'response_language' => 'id',
        ],
        requestId: $requestId,
        conversationId: $conversationId,
        branchId: (int) $branch->id,
        includeAllBranches: false,
    ))->failed(new RuntimeException('Provider unavailable'));

    $this->assertDatabaseHas('owner_assistant_messages', [
        'request_id' => $requestId,
        'role' => 'assistant',
        'content' => 'AI assistant sedang tidak tersedia sementara. Coba lagi sebentar lagi, atau kirim "lanjut" untuk meneruskan proses terakhir.',
    ]);

    Event::assertDispatched(OwnerAssistantResponseReady::class);
});
