<?php

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Spatie\Permission\Models\Permission;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

uses(RefreshDatabase::class);

test('owner can view reports page with branch metrics', function () {
    Permission::firstOrCreate(['name' => 'view-reports', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id, 'name' => 'QRasa Kemang']);

    /** @var Order $order */
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-REPORT-0001',
        'channel' => 'qr',
        'customer_name' => 'Budi',
        'customer_phone' => '081234567890',
        'notes' => null,
        'status' => OrderStatus::Completed->value,
        'subtotal' => 100000,
        'tax_amount' => 11000,
        'service_amount' => 5000,
        'discount_amount' => 0,
        'total_amount' => 116000,
        'placed_at' => now()->subHour(),
        'paid_at' => now()->subMinutes(20),
    ]);

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => null,
        'item_name' => 'Nasi Goreng Spesial',
        'quantity' => 2,
        'unit_price' => 50000,
        'line_subtotal' => 100000,
        'notes' => null,
    ]);

    Payment::query()->create([
        'order_id' => $order->id,
        'method' => 'qris',
        'provider' => 'Manual',
        'status' => 'paid',
        'reference' => 'QR-REPORT-0001',
        'amount' => 116000,
        'paid_at' => now()->subMinutes(20),
        'meta' => null,
    ]);

    $this->actingAs($owner)
        ->get(route('reports.index', [
            'branch_id' => $branch->id,
            'date_from' => now()->subDay()->toDateString(),
            'date_to' => now()->toDateString(),
        ]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('reports/index')
            ->where('filters.branch_id', $branch->id)
            ->where('summary.total_orders', 1)
            ->where('summary.paid_orders', 1)
            ->where('summary.total_transactions', 1)
            ->where('statusBreakdown.0.label', 'Selesai')
            ->where('channelBreakdown.0.label', 'QR Menu')
            ->where('orderSourceBreakdown.0.label', 'QR Menu')
            ->where('paymentMethods.0.label', 'QRIS')
            ->where('topItems.0.item_name', 'Nasi Goreng Spesial')
        );
});

test('owner can open reports page with default date filters', function () {
    Permission::firstOrCreate(['name' => 'view-reports', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = $owner->branches()->firstOrFail();

    /** @var Order $order */
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-REPORT-0002',
        'channel' => 'cashier',
        'order_source' => OrderSource::Gojek->value,
        'customer_name' => 'Sari',
        'customer_phone' => '081298765432',
        'notes' => null,
        'status' => OrderStatus::Completed->value,
        'subtotal' => 85000,
        'tax_amount' => 8500,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 93500,
        'placed_at' => now()->subHours(3),
        'paid_at' => now()->subHours(2),
    ]);

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => null,
        'item_name' => 'Mie Ayam Bakso',
        'quantity' => 1,
        'unit_price' => 85000,
        'line_subtotal' => 85000,
        'notes' => null,
    ]);

    Payment::query()->create([
        'order_id' => $order->id,
        'method' => 'cash',
        'provider' => 'Kasir',
        'status' => 'paid',
        'reference' => 'PAY-REPORT-0002',
        'amount' => 93500,
        'paid_at' => now()->subHours(2),
        'meta' => null,
    ]);

    $this->actingAs($owner)
        ->get(route('reports.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('reports/index')
            ->where('filters.branch_id', $branch->id)
            ->where('summary.total_orders', 1)
            ->where('summary.paid_orders', 1)
            ->where('summary.total_transactions', 1)
            ->where('channelBreakdown.0.label', 'Kasir')
            ->where('orderSourceBreakdown.0.label', 'Gojek')
            ->where('paymentMethods.0.label', 'Tunai')
            ->where('topItems.0.item_name', 'Mie Ayam Bakso')
        );
});

test('branch member without reports permission cannot access reports page', function () {
    Permission::firstOrCreate(['name' => 'view-orders', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    $member->branches()->delete();

    $role = $branch->roles()->create([
        'name' => 'staff',
        'description' => 'Staff without reports access',
    ]);

    $branch->members()->attach($member->id, [
        'branch_role_id' => $role->id,
    ]);

    $this->actingAs($member)
        ->get(route('reports.index', ['branch_id' => $branch->id]))
        ->assertForbidden();
});

test('owner can export owner-ready report workbook', function () {
    Carbon::setTestNow('2026-04-26 10:00:00');
    Permission::firstOrCreate(['name' => 'view-reports', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id, 'name' => 'QRasa Export']);

    /** @var Order $order */
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-REPORT-EXPORT-0001',
        'channel' => 'qr',
        'customer_name' => 'Agus',
        'customer_phone' => '081111111111',
        'notes' => 'Tanpa sambal',
        'status' => OrderStatus::Completed->value,
        'subtotal' => 125000,
        'tax_amount' => 13750,
        'service_amount' => 5000,
        'discount_amount' => 0,
        'total_amount' => 143750,
        'placed_at' => now()->subDay()->setHour(13),
        'paid_at' => now()->subDay()->setHour(14),
    ]);

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => null,
        'item_name' => 'Ayam Bakar Madu',
        'quantity' => 2,
        'unit_price' => 62500,
        'line_subtotal' => 125000,
        'notes' => null,
    ]);

    Payment::query()->create([
        'order_id' => $order->id,
        'method' => 'qris',
        'provider' => 'Manual',
        'status' => 'paid',
        'reference' => 'PAY-EXPORT-0001',
        'amount' => 143750,
        'paid_at' => now()->subDay()->setHour(14),
        'meta' => null,
    ]);

    $response = $this->actingAs($owner)
        ->get(route('reports.export', [
            'branch_id' => $branch->id,
            'date_from' => now()->subDays(2)->toDateString(),
            'date_to' => now()->toDateString(),
        ]));

    $response->assertOk();
    $response->assertDownload('laporan-owner-qrasa-export-2026-04-24-sampai-2026-04-26.xlsx');

    $binaryResponse = $response->baseResponse;
    expect($binaryResponse)->toBeInstanceOf(BinaryFileResponse::class);

    /** @var BinaryFileResponse $binaryResponse */
    $spreadsheet = IOFactory::load($binaryResponse->getFile()->getPathname());

    expect($spreadsheet->getSheetNames())
        ->toContain('Ringkasan Owner')
        ->toContain('Tren Harian')
        ->toContain('Sumber Pesanan')
        ->toContain('Detail Pesanan');

    expect($spreadsheet->getSheetByName('Ringkasan Owner')?->getCell('A1')->getValue())
        ->toBe('Laporan Owner QRasa');
    expect($spreadsheet->getSheetByName('Detail Pesanan')?->getCell('A4')->getValue())
        ->toBe('No. Order');
    expect($spreadsheet->getSheetByName('Detail Pesanan')?->getCell('E4')->getValue())
        ->toBe('Sumber Order');
    expect($spreadsheet->getSheetByName('Detail Pesanan')?->getCell('A5')->getValue())
        ->toBe('ORD-REPORT-EXPORT-0001');
    expect($spreadsheet->getSheetByName('Detail Pesanan')?->getCell('E5')->getValue())
        ->toBe('QR Menu');

    Carbon::setTestNow();
});
