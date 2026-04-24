<?php

use App\Events\OperationsUpdated;
use App\Events\OwnerAssistantResponseReady;
use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\User;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

test('operations updated event targets owner and branch members', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    $branch->members()->attach($member->id);

    $event = new OperationsUpdated(
        branchId: (int) $branch->id,
        reason: 'order.status.updated',
        orderId: 42,
    );

    $channelNames = collect($event->broadcastOn())
        ->map(fn (PrivateChannel $channel): string => $channel->name)
        ->values()
        ->all();

    expect($channelNames)->toContain('private-users.'.$owner->id);
    expect($channelNames)->toContain('private-users.'.$member->id);
    expect($event->broadcastAs())->toBe('operations.updated');
    expect($event->broadcastWith())
        ->toMatchArray([
            'branch_id' => (int) $branch->id,
            'order_id' => 42,
            'reason' => 'order.status.updated',
        ]);
});

test('assistant response event uses user private channel payload', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $event = new OwnerAssistantResponseReady(
        userId: (int) $user->id,
        requestId: 'f65ef0ff-a258-4a76-a6f8-a8d780baf3cd',
        message: 'Prioritaskan throughput kitchen pada jam makan siang.',
        conversationId: '22f0a8ef-63ff-46cd-af4f-b8bbd0878cfb',
    );

    $channels = $event->broadcastOn();

    expect($channels)->toHaveCount(1);
    expect($channels[0])->toBeInstanceOf(PrivateChannel::class);
    expect($channels[0]->name)->toBe('private-users.'.$user->id);
    expect($event->broadcastAs())->toBe('assistant.response');
    expect($event->broadcastWith())
        ->toMatchArray([
            'request_id' => 'f65ef0ff-a258-4a76-a6f8-a8d780baf3cd',
            'message' => 'Prioritaskan throughput kitchen pada jam makan siang.',
            'conversation_id' => '22f0a8ef-63ff-46cd-af4f-b8bbd0878cfb',
        ]);
});

test('creating cashier order broadcasts operations update event', function () {
    Event::fake([OperationsUpdated::class]);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'is_available' => true,
    ]);

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch_id' => $branch->id]));

    Event::assertDispatched(OperationsUpdated::class, function (OperationsUpdated $event) use ($branch): bool {
        return $event->branchId === (int) $branch->id
            && $event->reason === 'cashier-order.created'
            && $event->orderId !== null;
    });
});
