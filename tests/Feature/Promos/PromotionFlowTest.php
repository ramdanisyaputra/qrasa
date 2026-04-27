<?php

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Enums\PromoCampaignType;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\PromoVoucher;
use App\Models\User;
use App\Support\CustomerPhoneNormalizer;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('owner can create bundle promo using localized rupiah input', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    /** @var MenuItem $rice */
    $rice = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Nasi Putih',
        'price' => 10000,
        'is_available' => true,
    ]);
    /** @var MenuItem $tea */
    $tea = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Es Teh Manis',
        'price' => 8000,
        'is_available' => true,
    ]);

    $this->actingAs($owner)
        ->post(route('promos.store'), [
            'branch_id' => $branch->id,
            'campaign_type' => PromoCampaignType::BundlePrice->value,
            'name' => 'Paket Hemat',
            'description' => 'Beli Nasi Goreng + Es Teh Manis',
            'channel_scopes' => [
                OrderSource::QrMenu->value,
                OrderSource::Manual->value,
                OrderSource::TakeAway->value,
                OrderSource::Gojek->value,
                OrderSource::Grab->value,
            ],
            'min_order_amount' => '0',
            'priority' => '100',
            'required_items' => [
                ['menu_item_id' => $rice->id, 'quantity' => 1],
                ['menu_item_id' => $tea->id, 'quantity' => 1],
            ],
            'bundle_price' => '30.000',
            'usage_limit' => '',
            'per_customer_limit' => '1',
            'valid_from' => now()->toDateString(),
            'valid_until' => now()->addMonth()->toDateString(),
            'is_active' => '1',
        ])
        ->assertRedirect(route('promos.index', ['branch_id' => $branch->id]));

    /** @var PromoVoucher $promo */
    $promo = PromoVoucher::query()->latest('id')->firstOrFail();

    expect($promo->user_id)->toBe($owner->id)
        ->and($promo->branch_id)->toBe($branch->id)
        ->and($promo->campaign_type)->toBe(PromoCampaignType::BundlePrice)
        ->and((float) data_get($promo->reward_config, 'bundle_price'))->toBe(30000.0);
});

test('cashier bundle promo applies automatic package discount', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    /** @var MenuItem $rice */
    $rice = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Nasi Putih',
        'price' => 10000,
        'is_available' => true,
        'track_inventory' => false,
    ]);
    /** @var MenuItem $chicken */
    $chicken = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Ayam Goreng',
        'price' => 20000,
        'is_available' => true,
        'track_inventory' => false,
    ]);

    PromoVoucher::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'code' => 'BUNDLE001',
        'name' => 'Paket Hemat Ayam',
        'description' => 'Nasi + ayam jadi lebih hemat',
        'campaign_type' => PromoCampaignType::BundlePrice->value,
        'type' => 'nominal',
        'discount_value' => 0,
        'max_discount_amount' => null,
        'min_order_amount' => 0,
        'usage_limit' => null,
        'usage_count' => 0,
        'per_customer_limit' => 1,
        'valid_from' => now()->subDay(),
        'valid_until' => now()->addDays(3),
        'channel_scopes' => [OrderSource::TakeAway->value],
        'trigger_config' => [
            'required_items' => [
                ['menu_item_id' => $rice->id, 'quantity' => 1],
                ['menu_item_id' => $chicken->id, 'quantity' => 1],
            ],
        ],
        'reward_config' => [
            'bundle_price' => 25000,
        ],
        'priority' => 1,
        'is_active' => true,
    ]);

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'order_source' => OrderSource::TakeAway->value,
            'items' => [
                ['menu_item_id' => $rice->id, 'quantity' => 1],
                ['menu_item_id' => $chicken->id, 'quantity' => 1],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch_id' => $branch->id]));

    /** @var Order $order */
    $order = Order::query()->latest('id')->firstOrFail();

    expect((float) $order->subtotal)->toBe(30000.0)
        ->and((float) $order->discount_amount)->toBe(5000.0)
        ->and($order->applied_promo_name)->toBe('Paket Hemat Ayam')
        ->and($order->applied_promo_campaign_type)->toBe(PromoCampaignType::BundlePrice->value);
});

test('cashier buy x get y promo adds bonus order item automatically', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    /** @var MenuItem $coffee */
    $coffee = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Kopi Susu',
        'price' => 18000,
        'is_available' => true,
        'track_inventory' => false,
    ]);
    /** @var MenuItem $donut */
    $donut = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Donat Gula',
        'price' => 12000,
        'is_available' => true,
        'track_inventory' => false,
    ]);

    PromoVoucher::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'code' => 'BONUS001',
        'name' => 'Beli 2 Kopi Bonus Donat',
        'description' => 'Bonus donat otomatis',
        'campaign_type' => PromoCampaignType::BuyXGetY->value,
        'type' => 'percent',
        'discount_value' => 100,
        'max_discount_amount' => null,
        'min_order_amount' => 0,
        'usage_limit' => null,
        'usage_count' => 0,
        'per_customer_limit' => 1,
        'valid_from' => now()->subDay(),
        'valid_until' => now()->addDays(3),
        'channel_scopes' => [OrderSource::TakeAway->value],
        'trigger_config' => [
            'required_items' => [
                ['menu_item_id' => $coffee->id, 'quantity' => 2],
            ],
        ],
        'reward_config' => [
            'reward_menu_item_id' => $donut->id,
            'reward_quantity' => 1,
            'discount_percent' => 100,
        ],
        'priority' => 1,
        'is_active' => true,
    ]);

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'order_source' => OrderSource::TakeAway->value,
            'items' => [
                ['menu_item_id' => $coffee->id, 'quantity' => 2],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch_id' => $branch->id]));

    /** @var Order $order */
    $order = Order::query()->latest('id')->firstOrFail();

    expect((float) $order->subtotal)->toBe(48000.0)
        ->and((float) $order->discount_amount)->toBe(12000.0)
        ->and($order->applied_promo_name)->toBe('Beli 2 Kopi Bonus Donat');

    $this->assertDatabaseHas('order_items', [
        'order_id' => $order->id,
        'menu_item_id' => $donut->id,
        'quantity' => 1,
    ]);
});

test('qr repeat order promo applies when customer has enough paid history', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var DiningTable $table */
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'available',
    ]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Mie Goreng',
        'price' => 30000,
        'is_available' => true,
        'track_inventory' => false,
    ]);

    $customerPhone = '08123456789';
    $normalizedPhone = CustomerPhoneNormalizer::normalize($customerPhone);

    foreach ([2, 1] as $daysAgo) {
        Order::query()->create([
            'branch_id' => $branch->id,
            'dining_table_id' => $table->id,
            'order_number' => 'ORD-HISTORY-'.$daysAgo,
            'channel' => 'cashier',
            'order_source' => OrderSource::Manual->value,
            'customer_name' => 'Pelanggan Setia',
            'customer_phone' => $customerPhone,
            'customer_phone_normalized' => $normalizedPhone,
            'notes' => null,
            'status' => OrderStatus::Completed->value,
            'subtotal' => 25000,
            'tax_amount' => 0,
            'service_amount' => 0,
            'discount_amount' => 0,
            'total_amount' => 25000,
            'placed_at' => now()->subDays($daysAgo),
            'paid_at' => now()->subDays($daysAgo),
        ]);
    }

    PromoVoucher::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'code' => 'BALIK001',
        'name' => 'Balik Lagi 10%',
        'description' => 'Promo untuk customer repeat order',
        'campaign_type' => PromoCampaignType::RepeatVisit->value,
        'type' => 'percent',
        'discount_value' => 10,
        'max_discount_amount' => null,
        'min_order_amount' => 0,
        'usage_limit' => null,
        'usage_count' => 0,
        'per_customer_limit' => 1,
        'valid_from' => now()->subDay(),
        'valid_until' => now()->addDays(3),
        'channel_scopes' => [OrderSource::QrMenu->value],
        'trigger_config' => [
            'required_completed_orders' => 2,
            'lookback_days' => 30,
        ],
        'reward_config' => null,
        'priority' => 1,
        'is_active' => true,
    ]);

    $this->post(route('qr-orders.store', ['dining_table' => $table->qr_token]), [
        'customer_name' => 'Pelanggan Setia',
        'customer_phone' => $customerPhone,
        'items' => [
            ['menu_item_id' => $menuItem->id, 'quantity' => 1],
        ],
    ])->assertRedirect();

    /** @var Order $order */
    $order = Order::query()->latest('id')->firstOrFail();

    expect($order->order_number)->not->toStartWith('ORD-HISTORY-')
        ->and((float) $order->subtotal)->toBe(30000.0)
        ->and((float) $order->discount_amount)->toBe(3000.0)
        ->and($order->applied_promo_name)->toBe('Balik Lagi 10%')
        ->and($order->applied_promo_campaign_type)->toBe(PromoCampaignType::RepeatVisit->value);
});
