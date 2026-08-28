<?php

namespace Database\Seeders;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Enums\PromoCampaignType;
use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Models\Payment;
use App\Models\PromoVoucher;
use App\Models\Recipe;
use App\Models\RecipeIngredient;
use App\Models\StockTransaction;
use App\Models\Supplier;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\User;
use App\Support\CustomerPhoneNormalizer;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoRestaurantSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $user = User::query()->where('email', 'test@example.com')->first() ?? User::query()->find(1);

        if (! $user) {
            $this->command?->warn('DemoRestaurantSeeder skipped: User 1 (test@example.com) not found.');

            return;
        }

        // Find branch 1 owned by User 1 (either named "Test User's Branch" or already renamed)
        /** @var Branch|null $branch */
        $branch = Branch::query()
            ->where('user_id', $user->id)
            ->where(function ($query): void {
                $query->where('name', "Test User's Branch")
                    ->orWhere('slug', 'warung-nusantara')
                    ->orWhere('id', 1);
            })
            ->first() ?? $user->branches()->first();

        if (! $branch) {
            $this->command?->warn('DemoRestaurantSeeder skipped: Branch 1 not found for user 1.');

            return;
        }

        DB::transaction(function () use ($user, $branch): void {
            // 1. Update Branch 1 to 'Warung Nusantara'
            $branch->update([
                'name' => 'Warung Nusantara',
                'slug' => 'warung-nusantara',
                'phone' => '+6281234567890',
                'address' => 'Jl. Jenderal Sudirman No. 12, Karet Tengsin, Tanah Abang, Jakarta Pusat, DKI Jakarta 10220',
                'currency_code' => 'IDR',
                'guest_language' => 'id',
                'primary_color' => '#15803d',
                'secondary_color' => '#ea580c',
                'is_active' => true,
            ]);

            // Ensure User preferred language is Indonesian
            $user->update([
                'preferred_language' => 'id',
            ]);

            // 12. Idempotency: Clean existing demo operational & catalog data for branch 1
            $this->cleanExistingBranchData($branch);

            // 11. Tax and Service Charge Configuration (PPN 11%, Service 5%, exclusive)
            TaxServiceChargeConfiguration::query()->create([
                'branch_id' => $branch->id,
                'tax_type' => 'percent',
                'tax_rate' => 11.00,
                'service_charge_type' => 'percent',
                'service_charge_rate' => 5.00,
                'is_tax_active' => true,
                'is_service_charge_active' => true,
            ]);

            // 2. Menu Categories
            $categories = $this->seedMenuCategories($branch);

            // 3. Menu Items
            $menuItems = $this->seedMenuItems($branch, $categories);

            // 4. Dining Tables
            $tables = $this->seedDiningTables($branch);

            // 5. Suppliers
            $suppliers = $this->seedSuppliers($user, $branch);

            // 6. Raw Ingredients
            $ingredients = $this->seedIngredients($user, $branch, $suppliers);

            // 7. Recipes (BOM)
            $this->seedRecipes($branch, $menuItems, $ingredients);

            // 10. Promo Vouchers & Campaigns
            $promos = $this->seedPromos($user, $branch, $menuItems);

            // 9. Orders, Order Items, Status Logs, and Payments
            $orders = $this->seedOrders($user, $branch, $tables, $menuItems, $promos);

            // 8. Stock Transactions (Purchase In, Order Deductions, Waste, Stock Opname)
            $this->seedStockTransactions($user, $branch, $ingredients, $orders);
        });

        $this->command?->info('DemoRestaurantSeeder successfully executed for Warung Nusantara!');
    }

    /**
     * Clean existing demo data for this branch to ensure idempotency.
     */
    private function cleanExistingBranchData(Branch $branch): void
    {
        // Delete orders and associated child records
        $orders = Order::query()->where('branch_id', $branch->id)->get();
        foreach ($orders as $order) {
            Payment::query()->where('order_id', $order->id)->delete();
            OrderStatusLog::query()->where('order_id', $order->id)->delete();
            OrderItem::query()->where('order_id', $order->id)->delete();
            $order->delete();
        }

        // Delete stock transactions
        StockTransaction::query()->where('branch_id', $branch->id)->delete();

        // Delete recipe ingredients and recipes
        $recipeIds = Recipe::query()->where('branch_id', $branch->id)->pluck('id');
        RecipeIngredient::query()->whereIn('recipe_id', $recipeIds)->delete();
        Recipe::query()->where('branch_id', $branch->id)->delete();

        // Delete ingredients & suppliers
        Ingredient::query()->where('branch_id', $branch->id)->delete();
        Supplier::query()->where('branch_id', $branch->id)->delete();

        // Delete dining tables
        DiningTable::query()->where('branch_id', $branch->id)->delete();

        // Delete menu items & categories
        MenuItem::query()->where('branch_id', $branch->id)->delete();
        MenuCategory::query()->where('branch_id', $branch->id)->delete();

        // Delete promos
        PromoVoucher::query()->where('branch_id', $branch->id)->delete();

        // Delete tax configuration
        TaxServiceChargeConfiguration::query()->where('branch_id', $branch->id)->delete();
    }

    /**
     * Seed realistic Indonesian Menu Categories.
     *
     * @return array<string, MenuCategory>
     */
    private function seedMenuCategories(Branch $branch): array
    {
        $categoriesData = [
            'makanan' => [
                'name' => 'Makanan Utama',
                'slug' => 'makanan-utama',
                'sort_order' => 1,
                'is_active' => true,
            ],
            'minuman' => [
                'name' => 'Minuman Tradisional & Segar',
                'slug' => 'minuman-tradisional-segar',
                'sort_order' => 2,
                'is_active' => true,
            ],
            'snack' => [
                'name' => 'Snack & Gorengan',
                'slug' => 'snack-gorengan',
                'sort_order' => 3,
                'is_active' => true,
            ],
            'dessert' => [
                'name' => 'Dessert & Hidangan Penutup',
                'slug' => 'dessert-hidangan-penutup',
                'sort_order' => 4,
                'is_active' => true,
            ],
        ];

        $categories = [];
        foreach ($categoriesData as $key => $data) {
            $categories[$key] = MenuCategory::query()->create([
                'branch_id' => $branch->id,
                'name' => $data['name'],
                'slug' => $data['slug'],
                'sort_order' => $data['sort_order'],
                'is_active' => $data['is_active'],
            ]);
        }

        return $categories;
    }

    /**
     * Seed realistic Indonesian Menu Items with accurate IDR prices and customization options.
     *
     * @param  array<string, MenuCategory>  $categories
     * @return array<string, MenuItem>
     */
    private function seedMenuItems(Branch $branch, array $categories): array
    {
        $itemsData = [
            // Makanan Utama
            'nasi_goreng' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Nasi Goreng Spesial',
                'slug' => 'nasi-goreng-spesial',
                'description' => 'Nasi goreng aromatik dengan suwiran ayam gurih, telur mata sapi, sosis sapi, dan kerupuk renyah khas Nusantara.',
                'price' => 28000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => true,
                'stock_quantity' => 45,
                'stock_reset_frequency' => 'daily',
                'stock_reset_quantity' => 50,
                'last_stock_reset_at' => now()->startOfDay(),
                'spice_level_options' => ['Tidak Pedas', 'Sedang', 'Pedas', 'Extra Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Level Pedas',
                        'values' => ['Tidak Pedas', 'Sedang', 'Pedas', 'Extra Pedas'],
                    ],
                    [
                        'label' => 'Pilihan Telur',
                        'values' => ['Mata Sapi Setengah Matang', 'Mata Sapi Matang', 'Telur Dadar'],
                    ],
                ],
            ],
            'sate_ayam' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Sate Ayam Madura',
                'slug' => 'sate-ayam-madura',
                'description' => '10 tusuk sate daging ayam pilihan dibakar dengan bumbu kecap gurih, disajikan dengan saus kacang kental dan lontong.',
                'price' => 25000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => true,
                'stock_quantity' => 30,
                'stock_reset_frequency' => 'daily',
                'stock_reset_quantity' => 35,
                'last_stock_reset_at' => now()->startOfDay(),
                'spice_level_options' => ['Tidak Pedas', 'Sedang', 'Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Pedas Bumbu Kacang',
                        'values' => ['Tidak Pedas', 'Sedang', 'Pedas'],
                    ],
                    [
                        'label' => 'Pilihan Karbohidrat',
                        'values' => ['Lontong', 'Nasi Putih'],
                    ],
                ],
            ],
            'ayam_bakar' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Ayam Bakar Bumbu Rujak',
                'slug' => 'ayam-bakar-bumbu-rujak',
                'description' => 'Potongan ayam empuk dengan bumbu rujak manis pedas gurih yang meresap sempurna, lengkap dengan sambal terasi dan lalapan segar.',
                'price' => 30000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => true,
                'stock_quantity' => 25,
                'stock_reset_frequency' => 'daily',
                'stock_reset_quantity' => 30,
                'last_stock_reset_at' => now()->startOfDay(),
                'spice_level_options' => ['Sedang', 'Pedas', 'Extra Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Level Pedas Sambal',
                        'values' => ['Sedang', 'Pedas', 'Extra Pedas'],
                    ],
                    [
                        'label' => 'Pilihan Potongan',
                        'values' => ['Paha', 'Dada'],
                    ],
                ],
            ],
            'rendang_sapi' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Rendang Sapi Minang',
                'slug' => 'rendang-sapi-minang',
                'description' => 'Daging sapi has luar dimasak perlahan dalam santan kelapa dan rempah otentik Minang hingga hitam kecokelatan dan empuk meresap.',
                'price' => 35000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => ['Sedang', 'Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Tingkat Kepedasan',
                        'values' => ['Sedang', 'Pedas'],
                    ],
                ],
            ],
            'mie_goreng' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Mie Goreng Jawa',
                'slug' => 'mie-goreng-jawa',
                'description' => 'Mie kuning kenyal dimasak gaya Jawa dengan suwiran ayam, kekian kampung, telur, kol, sawi, dan taburan bawang merah goreng.',
                'price' => 22000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => ['Tidak Pedas', 'Sedang', 'Pedas', 'Extra Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Level Pedas',
                        'values' => ['Tidak Pedas', 'Sedang', 'Pedas', 'Extra Pedas'],
                    ],
                ],
            ],
            'gado_gado' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Gado-Gado Betawi',
                'slug' => 'gado-gado-betawi',
                'description' => 'Kombinasi sayuran rebus segar (kangkung, tauge, kacang panjang, labu siam), tahu, tempe, telur rebus, disiram saus kacang gurih legit dan emping.',
                'price' => 18000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => ['Tidak Pedas', 'Sedang', 'Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Level Pedas',
                        'values' => ['Tidak Pedas', 'Sedang', 'Pedas'],
                    ],
                    [
                        'label' => 'Pelengkap',
                        'values' => ['Lontong', 'Nasi Putih', 'Tanpa Karbo'],
                    ],
                ],
            ],
            'soto_ayam' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Soto Ayam Lamongan',
                'slug' => 'soto-ayam-lamongan',
                'description' => 'Soto ayam berkuah kuning bening gurih kaya rempah, disajikan dengan suwiran ayam, soun, tauge, koya gurih renyah, dan perasan jeruk nipis segar.',
                'price' => 20000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => ['Kuah Bening', 'Kuah Koya Gurih'],
                'customization_options' => [
                    [
                        'label' => 'Pilihan Kuah',
                        'values' => ['Kuah Bening', 'Kuah Koya Gurih'],
                    ],
                ],
            ],
            'sop_buntut' => [
                'menu_category_id' => $categories['makanan']->id,
                'name' => 'Sop Buntut Sapi Rempah',
                'slug' => 'sop-buntut-sapi-rempah',
                'description' => 'Buntut sapi lokal pilihan direbus empuk dengan kuah kaldu rempah bening aroma pala dan cengkeh, dilengkapi kentang, wortel, emping melinjo, dan sambal rawit.',
                'price' => 48000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => ['Kuah Bening Rempah', 'Kuah Santan Gurih'],
                'customization_options' => [
                    [
                        'label' => 'Varian Kuah',
                        'values' => ['Kuah Bening Rempah', 'Kuah Santan Gurih'],
                    ],
                ],
            ],

            // Minuman Tradisional & Segar
            'es_teh' => [
                'menu_category_id' => $categories['minuman']->id,
                'name' => 'Es Teh Manis',
                'slug' => 'es-teh-manis',
                'description' => 'Teh melati seduhan daun teh asli berkualitas dengan wangi melati segar dan manis pas disajikan dingin menyegarkan.',
                'price' => 5000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Tingkat Kemanisan',
                        'values' => ['Kurang Manis', 'Normal', 'Extra Manis'],
                    ],
                ],
            ],
            'es_jeruk' => [
                'menu_category_id' => $categories['minuman']->id,
                'name' => 'Es Jeruk Peras Segar',
                'slug' => 'es-jeruk-peras-segar',
                'description' => 'Perasan jeruk segar murni dengan gula tebu asli dan es batu kristal dingin yang kaya vitamin C.',
                'price' => 7000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Tingkat Es',
                        'values' => ['Sedikit Es', 'Normal Es', 'Tanpa Es'],
                    ],
                ],
            ],
            'kopi_susu' => [
                'menu_category_id' => $categories['minuman']->id,
                'name' => 'Kopi Susu Gula Aren',
                'slug' => 'kopi-susu-gula-aren',
                'description' => 'Double shot espresso robusta lokal berpadu susu segar creamy dan manis legit gula aren murni organik.',
                'price' => 15000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Tingkat Manis',
                        'values' => ['Less Sugar', 'Normal Sugar', 'Extra Sweet'],
                    ],
                ],
            ],
            'jus_alpukat' => [
                'menu_category_id' => $categories['minuman']->id,
                'name' => 'Jus Alpukat Kerok',
                'slug' => 'jus-alpukat-kerok',
                'description' => 'Jus dari buah alpukat mentega segar kental dan creamy, disajikan dengan siraman susu kental manis cokelat premium.',
                'price' => 18000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Topping',
                        'values' => ['Original', 'Extra Susu Cokelat'],
                    ],
                ],
            ],
            'es_kelapa' => [
                'menu_category_id' => $categories['minuman']->id,
                'name' => 'Es Kelapa Muda Batok',
                'slug' => 'es-kelapa-muda-batok',
                'description' => 'Air kelapa murni dan kerokan daging kelapa muda segar langsung dari buah kelapa dengan sirup gula aren.',
                'price' => 12000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => null,
            ],

            // Snack & Gorengan
            'tahu_crispy' => [
                'menu_category_id' => $categories['snack']->id,
                'name' => 'Tahu Crispy Cabe Garam',
                'slug' => 'tahu-crispy-cabe-garam',
                'description' => 'Potongan tahu sutra goreng garing renyah dibalut tumisan bawang putih cincang gurih, cabai rawit merah, dan daun bawang segar.',
                'price' => 12000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => ['Sedang', 'Pedas', 'Extra Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Tingkat Pedas Cabe Garam',
                        'values' => ['Sedang', 'Pedas', 'Extra Pedas'],
                    ],
                ],
            ],
            'tempe_mendoan' => [
                'menu_category_id' => $categories['snack']->id,
                'name' => 'Tempe Mendoan Purwokerto',
                'slug' => 'tempe-mendoan-purwokerto',
                'description' => '3 lembar tempe tipis berbalut adonan tepung daun bawang gurih digoreng setengah matang, disajikan hangat dengan cocolan sambal kecap rawit pedas.',
                'price' => 8000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => ['Sedang', 'Pedas'],
                'soup_type_options' => null,
                'customization_options' => [
                    [
                        'label' => 'Pilihan Sambal Cocolan',
                        'values' => ['Sambal Kecap Rawit', 'Cabai Rawit Hijau Utuh'],
                    ],
                ],
            ],
            'pisang_goreng' => [
                'menu_category_id' => $categories['snack']->id,
                'name' => 'Pisang Goreng Madu Karamel',
                'slug' => 'pisang-goreng-madu-karamel',
                'description' => 'Pisang kepok matang pohon berbalut adonan madu legit digoreng hingga garing keemasan dengan karamelisasi manis alami.',
                'price' => 10000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => null,
            ],
            'kentang_goreng' => [
                'menu_category_id' => $categories['snack']->id,
                'name' => 'Kentang Goreng Gurih Bawang',
                'slug' => 'kentang-goreng-gurih-bawang',
                'description' => 'French fries renyah bertabur bumbu sea salt dan garlic powder gurih, disajikan dengan saus sambal pedas manis.',
                'price' => 15000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => null,
            ],

            // Dessert
            'es_campur' => [
                'menu_category_id' => $categories['dessert']->id,
                'name' => 'Es Campur Spesial Nusantara',
                'slug' => 'es-campur-spesial-nusantara',
                'description' => 'Es serut dingin melimpah dengan isian kelapa muda, cincau hitam, potongan nangka manis, alpukat mentega, tapai singkong, sirup cocopandan merah, dan susu kental manis.',
                'price' => 15000.00,
                'image_url' => null,
                'is_available' => true,
                'track_inventory' => false,
                'stock_quantity' => null,
                'stock_reset_frequency' => null,
                'stock_reset_quantity' => null,
                'last_stock_reset_at' => null,
                'spice_level_options' => null,
                'soup_type_options' => null,
                'customization_options' => null,
            ],
        ];

        $items = [];
        foreach ($itemsData as $key => $data) {
            $items[$key] = MenuItem::query()->create([
                'branch_id' => $branch->id,
                ...$data,
            ]);
        }

        return $items;
    }

    /**
     * Seed dining tables (A1-A6, B1-B4, V1-V2).
     *
     * @return array<string, DiningTable>
     */
    private function seedDiningTables(Branch $branch): array
    {
        $tablesData = [
            'A1' => ['code' => 'A1', 'seats' => 4, 'status' => 'occupied'],
            'A2' => ['code' => 'A2', 'seats' => 4, 'status' => 'occupied'],
            'A3' => ['code' => 'A3', 'seats' => 4, 'status' => 'available'],
            'A4' => ['code' => 'A4', 'seats' => 4, 'status' => 'available'],
            'A5' => ['code' => 'A5', 'seats' => 4, 'status' => 'occupied'],
            'A6' => ['code' => 'A6', 'seats' => 4, 'status' => 'available'],
            'B1' => ['code' => 'B1', 'seats' => 2, 'status' => 'occupied'],
            'B2' => ['code' => 'B2', 'seats' => 2, 'status' => 'available'],
            'B3' => ['code' => 'B3', 'seats' => 2, 'status' => 'available'],
            'B4' => ['code' => 'B4', 'seats' => 2, 'status' => 'available'],
            'V1' => ['code' => 'V1 VIP', 'seats' => 6, 'status' => 'available'],
            'V2' => ['code' => 'V2 VIP', 'seats' => 6, 'status' => 'available'],
        ];

        $tables = [];
        foreach ($tablesData as $code => $data) {
            $tables[$code] = DiningTable::query()->create([
                'branch_id' => $branch->id,
                'code' => $data['code'],
                'qr_token' => Str::random(40),
                'seats' => $data['seats'],
                'status' => $data['status'],
            ]);
        }

        return $tables;
    }

    /**
     * Seed realistic Indonesian Suppliers.
     *
     * @return array<string, Supplier>
     */
    private function seedSuppliers(User $user, Branch $branch): array
    {
        $suppliersData = [
            'sumber_pangan' => [
                'name' => 'PT Sumber Pangan Jaya',
                'contact_person' => 'Hendra Setiawan',
                'phone' => '+62811882233',
                'email' => 'order@sumberpanganjaya.co.id',
                'address' => 'Kawasan Industri Jatake Blok B No. 14, Tangerang, Banten',
                'payment_terms' => 'Tempo 14 Hari',
                'is_active' => true,
                'notes' => 'Supplier harian sayuran segar, bumbu dapur basah, dan tahu tempe berkualitas.',
            ],
            'berkah_tani' => [
                'name' => 'CV Berkah Tani Nusantara',
                'contact_person' => 'Haji Ahmad Fauzi',
                'phone' => '+62812993344',
                'email' => 'berkahtani.karawang@gmail.com',
                'address' => 'Jl. Raya Klari No. 88, Karawang Timur, Jawa Barat 41371',
                'payment_terms' => 'Tempo 30 Hari',
                'is_active' => true,
                'notes' => 'Distributor utama beras premium Cianjur/Karawang, minyak goreng, dan sembako restoran.',
            ],
            'segar_laut' => [
                'name' => 'UD Segar Laut Muara Baru',
                'contact_person' => 'Suryadi Pratama',
                'phone' => '+62813115566',
                'email' => 'sales@segarlautmuarabaru.com',
                'address' => 'Kompleks Pelabuhan Perikanan Samudera Muara Baru Blok D No. 5, Penjaringan, Jakarta Utara',
                'payment_terms' => 'Cash on Delivery (COD)',
                'is_active' => true,
                'notes' => 'Pemasok karkas ayam broiler segar bersertifikat halal dan daging sapi has luar pilihan.',
            ],
        ];

        $suppliers = [];
        foreach ($suppliersData as $key => $data) {
            $suppliers[$key] = Supplier::query()->create([
                'user_id' => $user->id,
                'branch_id' => $branch->id,
                ...$data,
            ]);
        }

        return $suppliers;
    }

    /**
     * Seed 12 raw Indonesian ingredients with costs and inventory thresholds.
     *
     * @param  array<string, Supplier>  $suppliers
     * @return array<string, Ingredient>
     */
    private function seedIngredients(User $user, Branch $branch, array $suppliers): array
    {
        $ingredientsData = [
            'beras' => [
                'supplier_id' => $suppliers['berkah_tani']->id,
                'name' => 'Beras Premium Pandan Wangi',
                'sku' => 'ING-BERAS-01',
                'unit' => 'kg',
                'unit_cost' => 15000.00,
                'stock_quantity' => 85.000,
                'min_stock_level' => 25.000,
                'reorder_quantity' => 100.000,
                'expiry_tracking' => false,
                'is_active' => true,
            ],
            'ayam' => [
                'supplier_id' => $suppliers['segar_laut']->id,
                'name' => 'Daging Ayam Broiler Fillet',
                'sku' => 'ING-AYAM-01',
                'unit' => 'kg',
                'unit_cost' => 32000.00,
                'stock_quantity' => 24.500,
                'min_stock_level' => 10.000,
                'reorder_quantity' => 30.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
            'daging_sapi' => [
                'supplier_id' => $suppliers['segar_laut']->id,
                'name' => 'Daging Sapi Has Luar (Sirloin)',
                'sku' => 'ING-SAPI-01',
                'unit' => 'kg',
                'unit_cost' => 135000.00,
                'stock_quantity' => 12.000,
                'min_stock_level' => 5.000,
                'reorder_quantity' => 15.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
            'bawang_merah' => [
                'supplier_id' => $suppliers['sumber_pangan']->id,
                'name' => 'Bawang Merah Brebes',
                'sku' => 'ING-BMRH-01',
                'unit' => 'kg',
                'unit_cost' => 35000.00,
                'stock_quantity' => 15.000,
                'min_stock_level' => 5.000,
                'reorder_quantity' => 20.000,
                'expiry_tracking' => false,
                'is_active' => true,
            ],
            'bawang_putih' => [
                'supplier_id' => $suppliers['sumber_pangan']->id,
                'name' => 'Bawang Putih Kating',
                'sku' => 'ING-BPT-01',
                'unit' => 'kg',
                'unit_cost' => 28000.00,
                'stock_quantity' => 14.000,
                'min_stock_level' => 5.000,
                'reorder_quantity' => 15.000,
                'expiry_tracking' => false,
                'is_active' => true,
            ],
            'cabai_merah' => [
                'supplier_id' => $suppliers['sumber_pangan']->id,
                'name' => 'Cabai Merah Keriting',
                'sku' => 'ING-CBR-01',
                'unit' => 'kg',
                'unit_cost' => 42000.00,
                'stock_quantity' => 8.500,
                'min_stock_level' => 4.000,
                'reorder_quantity' => 10.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
            'minyak_goreng' => [
                'supplier_id' => $suppliers['berkah_tani']->id,
                'name' => 'Minyak Goreng Kelapa Sawit',
                'sku' => 'ING-MYK-01',
                'unit' => 'liter',
                'unit_cost' => 17000.00,
                'stock_quantity' => 40.000,
                'min_stock_level' => 15.000,
                'reorder_quantity' => 50.000,
                'expiry_tracking' => false,
                'is_active' => true,
            ],
            'telur' => [
                'supplier_id' => $suppliers['berkah_tani']->id,
                'name' => 'Telur Ayam Negeri',
                'sku' => 'ING-TLR-01',
                'unit' => 'kg',
                'unit_cost' => 28000.00,
                'stock_quantity' => 18.000,
                'min_stock_level' => 8.000,
                'reorder_quantity' => 25.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
            'kecap_manis' => [
                'supplier_id' => $suppliers['berkah_tani']->id,
                'name' => 'Kecap Manis Tradisional',
                'sku' => 'ING-KCP-01',
                'unit' => 'liter',
                'unit_cost' => 24000.00,
                'stock_quantity' => 20.000,
                'min_stock_level' => 6.000,
                'reorder_quantity' => 20.000,
                'expiry_tracking' => false,
                'is_active' => true,
            ],
            'santan' => [
                'supplier_id' => $suppliers['sumber_pangan']->id,
                'name' => 'Santan Kelapa Murni',
                'sku' => 'ING-SNT-01',
                'unit' => 'liter',
                'unit_cost' => 20000.00,
                'stock_quantity' => 10.000,
                'min_stock_level' => 4.000,
                'reorder_quantity' => 15.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
            'tahu' => [
                'supplier_id' => $suppliers['sumber_pangan']->id,
                'name' => 'Tahu Putih Sutra',
                'sku' => 'ING-THU-01',
                'unit' => 'pcs',
                'unit_cost' => 1500.00,
                'stock_quantity' => 60.000,
                'min_stock_level' => 20.000,
                'reorder_quantity' => 100.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
            'tempe' => [
                'supplier_id' => $suppliers['sumber_pangan']->id,
                'name' => 'Tempe Kedelai Daun',
                'sku' => 'ING-TMP-01',
                'unit' => 'pcs',
                'unit_cost' => 3000.00,
                'stock_quantity' => 45.000,
                'min_stock_level' => 15.000,
                'reorder_quantity' => 50.000,
                'expiry_tracking' => true,
                'is_active' => true,
            ],
        ];

        $ingredients = [];
        foreach ($ingredientsData as $key => $data) {
            $ingredients[$key] = Ingredient::query()->create([
                'user_id' => $user->id,
                'branch_id' => $branch->id,
                ...$data,
            ]);
        }

        return $ingredients;
    }

    /**
     * Seed Recipes and Bill of Materials (BOM).
     *
     * @param  array<string, MenuItem>  $menuItems
     * @param  array<string, Ingredient>  $ingredients
     */
    private function seedRecipes(Branch $branch, array $menuItems, array $ingredients): void
    {
        // 1. Nasi Goreng Spesial Recipe
        $recipeNasgor = Recipe::query()->create([
            'menu_item_id' => $menuItems['nasi_goreng']->id,
            'branch_id' => $branch->id,
            'yield_quantity' => 1.000,
            'notes' => 'Standar resep 1 porsi Nasi Goreng Spesial komplit telur & ayam',
        ]);

        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['beras']->id,
            'quantity' => 0.150,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0500,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['ayam']->id,
            'quantity' => 0.080,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0500,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['telur']->id,
            'quantity' => 0.060,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0200,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['bawang_merah']->id,
            'quantity' => 0.015,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['bawang_putih']->id,
            'quantity' => 0.010,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['minyak_goreng']->id,
            'quantity' => 0.030,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0200,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['kecap_manis']->id,
            'quantity' => 0.020,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0200,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeNasgor->id,
            'ingredient_id' => $ingredients['cabai_merah']->id,
            'quantity' => 0.015,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0500,
        ]);

        // 2. Sate Ayam Madura Recipe
        $recipeSate = Recipe::query()->create([
            'menu_item_id' => $menuItems['sate_ayam']->id,
            'branch_id' => $branch->id,
            'yield_quantity' => 1.000,
            'notes' => 'Porsi 10 tusuk sate ayam fillet dengan saus kacang',
        ]);

        RecipeIngredient::query()->create([
            'recipe_id' => $recipeSate->id,
            'ingredient_id' => $ingredients['ayam']->id,
            'quantity' => 0.200,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0800,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeSate->id,
            'ingredient_id' => $ingredients['bawang_merah']->id,
            'quantity' => 0.020,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeSate->id,
            'ingredient_id' => $ingredients['kecap_manis']->id,
            'quantity' => 0.040,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0200,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeSate->id,
            'ingredient_id' => $ingredients['cabai_merah']->id,
            'quantity' => 0.010,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0500,
        ]);

        // 3. Ayam Bakar Bumbu Rujak Recipe
        $recipeAyamBakar = Recipe::query()->create([
            'menu_item_id' => $menuItems['ayam_bakar']->id,
            'branch_id' => $branch->id,
            'yield_quantity' => 1.000,
            'notes' => '1 potong ayam bakar bumbu rujak legit meresap',
        ]);

        RecipeIngredient::query()->create([
            'recipe_id' => $recipeAyamBakar->id,
            'ingredient_id' => $ingredients['ayam']->id,
            'quantity' => 0.250,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0500,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeAyamBakar->id,
            'ingredient_id' => $ingredients['cabai_merah']->id,
            'quantity' => 0.030,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0500,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeAyamBakar->id,
            'ingredient_id' => $ingredients['bawang_merah']->id,
            'quantity' => 0.020,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeAyamBakar->id,
            'ingredient_id' => $ingredients['bawang_putih']->id,
            'quantity' => 0.015,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeAyamBakar->id,
            'ingredient_id' => $ingredients['santan']->id,
            'quantity' => 0.050,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0300,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeAyamBakar->id,
            'ingredient_id' => $ingredients['kecap_manis']->id,
            'quantity' => 0.025,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0200,
        ]);

        // 4. Tempe Mendoan Purwokerto Recipe
        $recipeTempe = Recipe::query()->create([
            'menu_item_id' => $menuItems['tempe_mendoan']->id,
            'branch_id' => $branch->id,
            'yield_quantity' => 1.000,
            'notes' => '1 porsi isi 3 lembar tempe mendoan hangat & sambal kecap',
        ]);

        RecipeIngredient::query()->create([
            'recipe_id' => $recipeTempe->id,
            'ingredient_id' => $ingredients['tempe']->id,
            'quantity' => 3.000,
            'unit' => 'pcs',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeTempe->id,
            'ingredient_id' => $ingredients['minyak_goreng']->id,
            'quantity' => 0.050,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeTempe->id,
            'ingredient_id' => $ingredients['bawang_putih']->id,
            'quantity' => 0.010,
            'unit' => 'kg',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.1000,
        ]);
        RecipeIngredient::query()->create([
            'recipe_id' => $recipeTempe->id,
            'ingredient_id' => $ingredients['kecap_manis']->id,
            'quantity' => 0.020,
            'unit' => 'liter',
            'conversion_factor' => 1.000000,
            'waste_factor' => 0.0200,
        ]);
    }

    /**
     * Seed realistic Promos covering various campaign types.
     *
     * @param  array<string, MenuItem>  $menuItems
     * @return array<string, PromoVoucher>
     */
    private function seedPromos(User $user, Branch $branch, array $menuItems): array
    {
        $promosData = [
            'voucher' => [
                'code' => 'HEMAT10',
                'name' => 'Diskon 10% Spesial Nusantara',
                'description' => 'Potongan 10% untuk seluruh menu favorit dengan minimum transaksi Rp 50.000.',
                'campaign_type' => PromoCampaignType::Voucher,
                'type' => 'percent',
                'discount_value' => 10.00,
                'max_discount_amount' => 20000.00,
                'min_order_amount' => 50000.00,
                'usage_limit' => 100,
                'usage_count' => 5,
                'per_customer_limit' => 1,
                'valid_from' => now()->subDays(10),
                'valid_until' => now()->addDays(60),
                'channel_scopes' => ['qr_menu', 'manual', 'takeaway'],
                'trigger_config' => null,
                'reward_config' => null,
                'priority' => 10,
                'is_active' => true,
            ],
            'buy_x_get_y' => [
                'code' => 'BELI2GRATIS1',
                'name' => 'Beli 2 Es Teh Manis Gratis 1',
                'description' => 'Setiap pembelian 2 gelas Es Teh Manis otomatis gratis 1 gelas tambahan.',
                'campaign_type' => PromoCampaignType::BuyXGetY,
                'type' => 'percent',
                'discount_value' => 100.00,
                'max_discount_amount' => null,
                'min_order_amount' => 0.00,
                'usage_limit' => null,
                'usage_count' => 12,
                'per_customer_limit' => 3,
                'valid_from' => now()->subDays(15),
                'valid_until' => now()->addDays(45),
                'channel_scopes' => ['qr_menu', 'manual', 'takeaway'],
                'trigger_config' => [
                    'required_items' => [
                        [
                            'menu_item_id' => $menuItems['es_teh']->id,
                            'quantity' => 2,
                        ],
                    ],
                ],
                'reward_config' => [
                    'reward_menu_item_id' => $menuItems['es_teh']->id,
                    'reward_quantity' => 1,
                    'discount_percent' => 100,
                ],
                'priority' => 20,
                'is_active' => true,
            ],
            'bundle' => [
                'code' => 'PAKETHEMAT',
                'name' => 'Paket Kenyang (Nasgor + Es Teh)',
                'description' => 'Paket komplit 1 Nasi Goreng Spesial dan 1 Es Teh Manis hanya Rp 30.000.',
                'campaign_type' => PromoCampaignType::BundlePrice,
                'type' => 'nominal',
                'discount_value' => 0,
                'max_discount_amount' => null,
                'min_order_amount' => 0.00,
                'usage_limit' => null,
                'usage_count' => 8,
                'per_customer_limit' => 5,
                'valid_from' => now()->subDays(20),
                'valid_until' => now()->addDays(60),
                'channel_scopes' => ['qr_menu', 'manual', 'takeaway'],
                'trigger_config' => [
                    'required_items' => [
                        [
                            'menu_item_id' => $menuItems['nasi_goreng']->id,
                            'quantity' => 1,
                        ],
                        [
                            'menu_item_id' => $menuItems['es_teh']->id,
                            'quantity' => 1,
                        ],
                    ],
                ],
                'reward_config' => [
                    'bundle_price' => 30000.00,
                ],
                'priority' => 15,
                'is_active' => true,
            ],
            'repeat_visit' => [
                'code' => 'MEMBER5',
                'name' => 'Reward Loyalitas (Kunjungan ke-3+)',
                'description' => 'Potongan Rp 15.000 bagi pelanggan setia setelah minimal 2 transaksi sukses.',
                'campaign_type' => PromoCampaignType::RepeatVisit,
                'type' => 'nominal',
                'discount_value' => 15000.00,
                'max_discount_amount' => null,
                'min_order_amount' => 40000.00,
                'usage_limit' => null,
                'usage_count' => 3,
                'per_customer_limit' => 2,
                'valid_from' => now()->subDays(30),
                'valid_until' => now()->addDays(90),
                'channel_scopes' => ['qr_menu', 'manual', 'takeaway'],
                'trigger_config' => [
                    'required_completed_orders' => 2,
                    'lookback_days' => 60,
                ],
                'reward_config' => null,
                'priority' => 30,
                'is_active' => true,
            ],
        ];

        $promos = [];
        foreach ($promosData as $key => $data) {
            $promos[$key] = PromoVoucher::query()->create([
                'user_id' => $user->id,
                'branch_id' => $branch->id,
                ...$data,
            ]);
        }

        return $promos;
    }

    /**
     * Seed 8 realistic Indonesian restaurant orders with items, status transitions, and payments.
     *
     * @param  array<string, DiningTable>  $tables
     * @param  array<string, MenuItem>  $menuItems
     * @param  array<string, PromoVoucher>  $promos
     * @return array<int, Order>
     */
    private function seedOrders(
        User $user,
        Branch $branch,
        array $tables,
        array $menuItems,
        array $promos,
    ): array {
        $orders = [];
        $dateStamp = now()->format('Ymd');

        // Order 1: Completed Cashier Dine-in (Paid via QRIS Gopay)
        $order1Items = [
            ['item' => $menuItems['nasi_goreng'], 'qty' => 2, 'notes' => '1 pedas sedang, 1 extra pedas'],
            ['item' => $menuItems['es_teh'], 'qty' => 2, 'notes' => 'Kurang manis (less sugar)'],
            ['item' => $menuItems['tempe_mendoan'], 'qty' => 1, 'notes' => 'Cabai rawit dipotong banyak'],
        ];
        $order1 = $this->createOrderWithItems(
            branch: $branch,
            table: $tables['A1'],
            orderNumber: sprintf('POS-%s-001', $dateStamp),
            channel: 'cashier',
            orderSource: OrderSource::Manual,
            customerName: 'Budi Santoso',
            customerPhone: '081234567001',
            notes: 'Makan di tempat (Dine-in). Meja A1 dekat jendela.',
            status: OrderStatus::Completed,
            items: $order1Items,
            placedAt: now()->subHours(4),
            paidAt: now()->subHours(4)->addMinutes(35),
            inventoryDeductedAt: now()->subHours(4)->addMinutes(35),
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subHours(4), 'userId' => $user->id],
                ['status' => OrderStatus::Confirmed, 'time' => now()->subHours(4)->addMinutes(1), 'userId' => $user->id],
                ['status' => OrderStatus::Preparing, 'time' => now()->subHours(4)->addMinutes(3), 'userId' => $user->id],
                ['status' => OrderStatus::Ready, 'time' => now()->subHours(4)->addMinutes(15), 'userId' => $user->id],
                ['status' => OrderStatus::Served, 'time' => now()->subHours(4)->addMinutes(18), 'userId' => $user->id],
                ['status' => OrderStatus::Completed, 'time' => now()->subHours(4)->addMinutes(35), 'userId' => $user->id],
            ],
            paymentData: [
                'method' => 'qris',
                'provider' => 'gopay',
                'reference' => 'QRIS-GOPAY-'.strtoupper(Str::random(10)),
                'meta' => ['source' => 'cashier_direct_checkout', 'acquirer' => 'GoPay / QRIS Nasional'],
            ],
        );
        $orders[] = $order1;

        // Order 2: Completed QR Order (Paid Cash with Promo HEMAT10)
        $order2Items = [
            ['item' => $menuItems['sate_ayam'], 'qty' => 2, 'notes' => 'Bumbu kacang dipisah'],
            ['item' => $menuItems['soto_ayam'], 'qty' => 1, 'notes' => 'Koya melimpah & jeruk nipis dobel'],
            ['item' => $menuItems['es_jeruk'], 'qty' => 2, 'notes' => 'Dingin segar'],
        ];
        $order2 = $this->createOrderWithItems(
            branch: $branch,
            table: $tables['B1'],
            orderNumber: sprintf('QR-%s-002', $dateStamp),
            channel: 'qr',
            orderSource: OrderSource::QrMenu,
            customerName: 'Siti Rahayu',
            customerPhone: '081398765002',
            notes: 'Pesan langsung dari Meja B1 via QR code.',
            status: OrderStatus::Completed,
            items: $order2Items,
            placedAt: now()->subHours(3),
            paidAt: now()->subHours(3)->addMinutes(40),
            inventoryDeductedAt: now()->subHours(3)->addMinutes(40),
            promo: $promos['voucher'],
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subHours(3), 'userId' => null],
                ['status' => OrderStatus::Confirmed, 'time' => now()->subHours(3)->addMinutes(1), 'userId' => $user->id],
                ['status' => OrderStatus::Preparing, 'time' => now()->subHours(3)->addMinutes(5), 'userId' => $user->id],
                ['status' => OrderStatus::Ready, 'time' => now()->subHours(3)->addMinutes(20), 'userId' => $user->id],
                ['status' => OrderStatus::Served, 'time' => now()->subHours(3)->addMinutes(22), 'userId' => $user->id],
                ['status' => OrderStatus::Completed, 'time' => now()->subHours(3)->addMinutes(40), 'userId' => $user->id],
            ],
            paymentData: [
                'method' => 'cash',
                'provider' => null,
                'reference' => 'CASH-TRX-'.strtoupper(Str::random(8)),
                'meta' => ['source' => 'cashier_counter_payment', 'received_amount' => 100000],
            ],
        );
        $orders[] = $order2;

        // Order 3: Active Dine-in Order (Served status, awaiting payment)
        $order3Items = [
            ['item' => $menuItems['rendang_sapi'], 'qty' => 1, 'notes' => 'Bumbu rendang ekstra'],
            ['item' => $menuItems['ayam_bakar'], 'qty' => 1, 'notes' => 'Sambal pedas mantap'],
            ['item' => $menuItems['kopi_susu'], 'qty' => 2, 'notes' => 'Less sugar'],
            ['item' => $menuItems['tahu_crispy'], 'qty' => 1, 'notes' => 'Pedas sedang'],
        ];
        $order3 = $this->createOrderWithItems(
            branch: $branch,
            table: $tables['A1'],
            orderNumber: sprintf('QR-%s-003', $dateStamp),
            channel: 'qr',
            orderSource: OrderSource::QrMenu,
            customerName: 'Agus Wijaya',
            customerPhone: '081512345003',
            notes: 'Makan di tempat. Makanan sudah disajikan lengkap.',
            status: OrderStatus::Served,
            items: $order3Items,
            placedAt: now()->subMinutes(45),
            paidAt: null,
            inventoryDeductedAt: null,
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subMinutes(45), 'userId' => null],
                ['status' => OrderStatus::Confirmed, 'time' => now()->subMinutes(44), 'userId' => $user->id],
                ['status' => OrderStatus::Preparing, 'time' => now()->subMinutes(40), 'userId' => $user->id],
                ['status' => OrderStatus::Ready, 'time' => now()->subMinutes(25), 'userId' => $user->id],
                ['status' => OrderStatus::Served, 'time' => now()->subMinutes(20), 'userId' => $user->id],
            ],
            paymentData: null,
        );
        $orders[] = $order3;

        // Order 4: Takeaway Order (Ready for pickup, paid via ShopeePay)
        $order4Items = [
            ['item' => $menuItems['nasi_goreng'], 'qty' => 1, 'notes' => 'Bungkus kotak ramah lingkungan'],
            ['item' => $menuItems['mie_goreng'], 'qty' => 1, 'notes' => 'Pedas sedang'],
            ['item' => $menuItems['es_campur'], 'qty' => 2, 'notes' => 'Es batu dan sirup dipisah plastik'],
        ];
        $order4 = $this->createOrderWithItems(
            branch: $branch,
            table: null,
            orderNumber: sprintf('POS-%s-004', $dateStamp),
            channel: 'cashier',
            orderSource: OrderSource::TakeAway,
            customerName: 'Dewi Lestari',
            customerPhone: '081787654004',
            notes: 'Bawa pulang (Takeaway). Sudah bayar lunas di kasir.',
            status: OrderStatus::Ready,
            items: $order4Items,
            placedAt: now()->subMinutes(25),
            paidAt: now()->subMinutes(24),
            inventoryDeductedAt: null,
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subMinutes(25), 'userId' => $user->id],
                ['status' => OrderStatus::Confirmed, 'time' => now()->subMinutes(24), 'userId' => $user->id],
                ['status' => OrderStatus::Preparing, 'time' => now()->subMinutes(20), 'userId' => $user->id],
                ['status' => OrderStatus::Ready, 'time' => now()->subMinutes(5), 'userId' => $user->id],
            ],
            paymentData: [
                'method' => 'ewallet',
                'provider' => 'shopeepay',
                'reference' => 'SPAY-'.strtoupper(Str::random(10)),
                'meta' => ['source' => 'cashier_qr_terminal'],
            ],
        );
        $orders[] = $order4;

        // Order 5: Dine-in Order Currently Preparing in Kitchen
        $order5Items = [
            ['item' => $menuItems['sop_buntut'], 'qty' => 1, 'notes' => 'Kuah panas mendidih, emping banyak'],
            ['item' => $menuItems['gado_gado'], 'qty' => 1, 'notes' => 'Bumbu kacang pedas sedang'],
            ['item' => $menuItems['jus_alpukat'], 'qty' => 1, 'notes' => 'Extra susu kental manis cokelat'],
            ['item' => $menuItems['pisang_goreng'], 'qty' => 1, 'notes' => 'Baru goreng garing'],
        ];
        $order5 = $this->createOrderWithItems(
            branch: $branch,
            table: $tables['A2'],
            orderNumber: sprintf('POS-%s-005', $dateStamp),
            channel: 'cashier',
            orderSource: OrderSource::Manual,
            customerName: 'Rudi Hartono',
            customerPhone: '081822334005',
            notes: 'Tamu VIP Meja A2, sedang dimasak di dapur.',
            status: OrderStatus::Preparing,
            items: $order5Items,
            placedAt: now()->subMinutes(15),
            paidAt: null,
            inventoryDeductedAt: null,
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subMinutes(15), 'userId' => $user->id],
                ['status' => OrderStatus::Confirmed, 'time' => now()->subMinutes(14), 'userId' => $user->id],
                ['status' => OrderStatus::Preparing, 'time' => now()->subMinutes(10), 'userId' => $user->id],
            ],
            paymentData: null,
        );
        $orders[] = $order5;

        // Order 6: Online Delivery Order (Gojek / GoFood, paid via BCA Transfer)
        $order6Items = [
            ['item' => $menuItems['nasi_goreng'], 'qty' => 2, 'notes' => '1 tidak pedas untuk anak, 1 pedas'],
            ['item' => $menuItems['sate_ayam'], 'qty' => 1, 'notes' => 'Lontong dipotong rapi'],
            ['item' => $menuItems['kentang_goreng'], 'qty' => 1, 'notes' => 'Ekstra saus sambal sachet'],
        ];
        $order6 = $this->createOrderWithItems(
            branch: $branch,
            table: null,
            orderNumber: sprintf('POS-%s-006', $dateStamp),
            channel: 'cashier',
            orderSource: OrderSource::Gojek,
            customerName: 'Maya Sari',
            customerPhone: '081933445006',
            notes: 'Driver Gojek: Pak Joko (B 3482 UZX)',
            status: OrderStatus::Confirmed,
            items: $order6Items,
            placedAt: now()->subMinutes(8),
            paidAt: now()->subMinutes(8),
            inventoryDeductedAt: null,
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subMinutes(8), 'userId' => $user->id],
                ['status' => OrderStatus::Confirmed, 'time' => now()->subMinutes(7), 'userId' => $user->id],
            ],
            paymentData: [
                'method' => 'manual_transfer',
                'provider' => 'bca',
                'reference' => 'TRF-BCA-'.strtoupper(Str::random(8)),
                'meta' => ['source' => 'online_channel_settlement'],
            ],
        );
        $orders[] = $order6;

        // Order 7: Brand New QR Order just submitted by guest at Table A5
        $order7Items = [
            ['item' => $menuItems['ayam_bakar'], 'qty' => 1, 'notes' => 'Tingkat pedas: Extra Pedas'],
            ['item' => $menuItems['soto_ayam'], 'qty' => 1, 'notes' => 'Kuah koya gurih panas'],
            ['item' => $menuItems['es_teh'], 'qty' => 2, 'notes' => 'Manis normal es segar'],
        ];
        $order7 = $this->createOrderWithItems(
            branch: $branch,
            table: $tables['A5'],
            orderNumber: sprintf('QR-%s-007', $dateStamp),
            channel: 'qr',
            orderSource: OrderSource::QrMenu,
            customerName: 'Hendra Pratama',
            customerPhone: '081255667007',
            notes: 'Pesanan baru masuk dari meja A5 via QR Ordering.',
            status: OrderStatus::New,
            items: $order7Items,
            placedAt: now()->subMinutes(2),
            paidAt: null,
            inventoryDeductedAt: null,
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subMinutes(2), 'userId' => null],
            ],
            paymentData: null,
        );
        $orders[] = $order7;

        // Order 8: Cancelled Order (Guest changed mind / duplicate table selection)
        $order8Items = [
            ['item' => $menuItems['mie_goreng'], 'qty' => 1, 'notes' => 'Pedas sedang'],
            ['item' => $menuItems['es_jeruk'], 'qty' => 1, 'notes' => 'Kurang manis'],
        ];
        $order8 = $this->createOrderWithItems(
            branch: $branch,
            table: $tables['B1'],
            orderNumber: sprintf('QR-%s-008', $dateStamp),
            channel: 'qr',
            orderSource: OrderSource::QrMenu,
            customerName: 'Rian Saputra',
            customerPhone: '081377889008',
            notes: 'Dibatalkan oleh pelanggan: salah pilih nomor meja.',
            status: OrderStatus::Cancelled,
            items: $order8Items,
            placedAt: now()->subHours(2),
            paidAt: null,
            inventoryDeductedAt: null,
            promo: null,
            statusHistory: [
                ['status' => OrderStatus::New, 'time' => now()->subHours(2), 'userId' => null],
                ['status' => OrderStatus::Cancelled, 'time' => now()->subHours(2)->addMinutes(3), 'userId' => $user->id],
            ],
            paymentData: null,
        );
        $orders[] = $order8;

        return $orders;
    }

    /**
     * Helper to create an order, its order items, status logs, taxes, and payment record.
     *
     * @param  array<int, array{item: MenuItem, qty: int, notes: string|null}>  $items
     * @param  array<int, array{status: OrderStatus, time: CarbonInterface, userId: int|null}>  $statusHistory
     * @param  array{method: string, provider: string|null, reference: string, meta: array<string, mixed>}|null  $paymentData
     */
    private function createOrderWithItems(
        Branch $branch,
        ?DiningTable $table,
        string $orderNumber,
        string $channel,
        OrderSource $orderSource,
        string $customerName,
        string $customerPhone,
        ?string $notes,
        OrderStatus $status,
        array $items,
        CarbonInterface $placedAt,
        ?CarbonInterface $paidAt,
        ?CarbonInterface $inventoryDeductedAt,
        ?PromoVoucher $promo,
        array $statusHistory,
        ?array $paymentData,
    ): Order {
        // Calculate subtotal
        $subtotal = 0.0;
        foreach ($items as $line) {
            $subtotal += round((float) $line['item']->price * (int) $line['qty'], 2);
        }

        // Calculate discount if promo is applied
        $discountAmount = 0.0;
        $appliedPromoCode = null;
        $appliedPromoName = null;
        $appliedPromoCampaignType = null;
        $appliedPromoSummary = null;
        $appliedPromoSnapshot = null;

        if ($promo instanceof PromoVoucher) {
            $discountAmount = round($promo->calculateDiscount($subtotal), 2);
            $appliedPromoCode = $promo->code;
            $appliedPromoName = $promo->name;
            $appliedPromoCampaignType = $promo->campaign_type instanceof PromoCampaignType
                ? $promo->campaign_type->value
                : (string) $promo->campaign_type;
            $appliedPromoSummary = 'Voucher '.$promo->code;
            $appliedPromoSnapshot = [
                'discount_amount' => $discountAmount,
                'summary' => $appliedPromoSummary,
                'bonus_items' => [],
            ];
        }

        // Calculate 11% PPN Tax & 5% Service Charge on taxable amount
        $taxableAmount = max($subtotal - $discountAmount, 0);
        $taxAmount = round($taxableAmount * 0.11, 2);
        $serviceAmount = round($taxableAmount * 0.05, 2);
        $totalAmount = round($taxableAmount + $taxAmount + $serviceAmount, 2);

        $order = Order::query()->create([
            'branch_id' => $branch->id,
            'dining_table_id' => $table?->id,
            'order_number' => $orderNumber,
            'public_token' => Str::lower(Str::random(40)),
            'channel' => $channel,
            'order_source' => $orderSource,
            'customer_name' => $customerName,
            'customer_phone' => $customerPhone,
            'customer_phone_normalized' => CustomerPhoneNormalizer::normalize($customerPhone),
            'notes' => $notes,
            'status' => $status->value,
            'subtotal' => $subtotal,
            'tax_amount' => $taxAmount,
            'service_amount' => $serviceAmount,
            'discount_amount' => $discountAmount,
            'promo_voucher_id' => $promo?->id,
            'applied_promo_code' => $appliedPromoCode,
            'applied_promo_name' => $appliedPromoName,
            'applied_promo_campaign_type' => $appliedPromoCampaignType,
            'applied_promo_summary' => $appliedPromoSummary,
            'applied_promo_snapshot' => $appliedPromoSnapshot,
            'total_amount' => $totalAmount,
            'placed_at' => $placedAt,
            'paid_at' => $paidAt,
            'ingredient_inventory_deducted_at' => $inventoryDeductedAt,
            'created_at' => $placedAt,
            'updated_at' => $paidAt ?? $placedAt,
        ]);

        // Insert Order Items
        foreach ($items as $line) {
            $unitPrice = round((float) $line['item']->price, 2);
            $lineSubtotal = round($unitPrice * (int) $line['qty'], 2);

            OrderItem::query()->create([
                'order_id' => $order->id,
                'menu_item_id' => $line['item']->id,
                'item_name' => $line['item']->name,
                'quantity' => $line['qty'],
                'unit_price' => $unitPrice,
                'line_subtotal' => $lineSubtotal,
                'notes' => $line['notes'] ?? null,
                'created_at' => $placedAt,
                'updated_at' => $placedAt,
            ]);
        }

        // Insert Status Logs
        $previousStatus = null;
        foreach ($statusHistory as $entry) {
            OrderStatusLog::query()->create([
                'order_id' => $order->id,
                'from_status' => $previousStatus ? $previousStatus->value : null,
                'to_status' => $entry['status']->value,
                'changed_by_user_id' => $entry['userId'],
                'changed_at' => $entry['time'],
                'created_at' => $entry['time'],
                'updated_at' => $entry['time'],
            ]);
            $previousStatus = $entry['status'];
        }

        // Insert Payment record if paid
        if ($paidAt !== null && $paymentData !== null) {
            Payment::query()->create([
                'order_id' => $order->id,
                'method' => $paymentData['method'],
                'provider' => $paymentData['provider'],
                'status' => 'paid',
                'reference' => $paymentData['reference'],
                'amount' => $totalAmount,
                'paid_at' => $paidAt,
                'meta' => $paymentData['meta'],
                'created_at' => $paidAt,
                'updated_at' => $paidAt,
            ]);
        }

        return $order;
    }

    /**
     * Seed realistic Stock Ledger Transactions (purchase_in, order_deduction, waste, stock_opname).
     *
     * @param  array<string, Ingredient>  $ingredients
     * @param  array<int, Order>  $orders
     */
    private function seedStockTransactions(
        User $user,
        Branch $branch,
        array $ingredients,
        array $orders,
    ): void {
        $now = now();

        // 1. Initial purchase_in for all 12 raw ingredients (3 days ago)
        $initialPurchases = [
            'beras' => ['qty' => 100.000, 'cost' => 15000.00, 'notes' => 'Pembelian stok awal Beras Pandan Wangi (5 karung @ 20kg)'],
            'ayam' => ['qty' => 30.000, 'cost' => 32000.00, 'notes' => 'Penerimaan karkas ayam segar harian dari UD Segar Laut'],
            'daging_sapi' => ['qty' => 15.000, 'cost' => 135000.00, 'notes' => 'Pembelian daging sapi has luar grade A untuk rendang & sop buntut'],
            'bawang_merah' => ['qty' => 20.000, 'cost' => 35000.00, 'notes' => 'Pengiriman bawang merah Brebes segar'],
            'bawang_putih' => ['qty' => 18.000, 'cost' => 28000.00, 'notes' => 'Pengiriman bawang putih kating super'],
            'cabai_merah' => ['qty' => 12.000, 'cost' => 42000.00, 'notes' => 'Penerimaan cabai merah keriting dari pasar induk'],
            'minyak_goreng' => ['qty' => 50.000, 'cost' => 17000.00, 'notes' => 'Stok minyak goreng jeriken 25L x 2 dari CV Berkah Tani'],
            'telur' => ['qty' => 20.000, 'cost' => 28000.00, 'notes' => 'Penerimaan 1 peti telur ayam negeri segar'],
            'kecap_manis' => ['qty' => 25.000, 'cost' => 24000.00, 'notes' => 'Pembelian kecap manis jeriken 5L x 5'],
            'santan' => ['qty' => 15.000, 'cost' => 20000.00, 'notes' => 'Santan kelapa murni perasan kental harian'],
            'tahu' => ['qty' => 80.000, 'cost' => 1500.00, 'notes' => 'Penerimaan tahu sutra putih kotak segar'],
            'tempe' => ['qty' => 60.000, 'cost' => 3000.00, 'notes' => 'Penerimaan tempe daun kedelai higienis'],
        ];

        foreach ($initialPurchases as $key => $purchase) {
            StockTransaction::query()->create([
                'user_id' => $user->id,
                'branch_id' => $branch->id,
                'ingredient_id' => $ingredients[$key]->id,
                'type' => StockTransactionType::PurchaseIn->value,
                'reference_type' => null,
                'reference_id' => null,
                'quantity_before' => 0.000,
                'quantity_change' => $purchase['qty'],
                'quantity_after' => $purchase['qty'],
                'unit_cost' => $purchase['cost'],
                'notes' => $purchase['notes'],
                'created_by' => $user->id,
                'created_at' => $now->copy()->subDays(3)->setTime(8, 30),
            ]);
        }

        // 2. Order Deduction for completed Order 1 (2x Nasi Goreng, 1x Tempe Mendoan)
        $order1 = $orders[0];
        StockTransaction::query()->create([
            'user_id' => $user->id,
            'branch_id' => $branch->id,
            'ingredient_id' => $ingredients['beras']->id,
            'type' => StockTransactionType::OrderDeduction->value,
            'reference_type' => $order1->getMorphClass(),
            'reference_id' => $order1->id,
            'quantity_before' => 100.000,
            'quantity_change' => -0.315,
            'quantity_after' => 99.685,
            'unit_cost' => 15000.00,
            'notes' => sprintf('Pengurangan bahan otomatis untuk order %s (2x Nasi Goreng Spesial)', $order1->order_number),
            'created_by' => null,
            'created_at' => $order1->paid_at ?? $now->copy()->subHours(4),
        ]);
        StockTransaction::query()->create([
            'user_id' => $user->id,
            'branch_id' => $branch->id,
            'ingredient_id' => $ingredients['ayam']->id,
            'type' => StockTransactionType::OrderDeduction->value,
            'reference_type' => $order1->getMorphClass(),
            'reference_id' => $order1->id,
            'quantity_before' => 30.000,
            'quantity_change' => -0.168,
            'quantity_after' => 29.832,
            'unit_cost' => 32000.00,
            'notes' => sprintf('Pengurangan bahan otomatis untuk order %s (2x Nasi Goreng Spesial)', $order1->order_number),
            'created_by' => null,
            'created_at' => $order1->paid_at ?? $now->copy()->subHours(4),
        ]);
        StockTransaction::query()->create([
            'user_id' => $user->id,
            'branch_id' => $branch->id,
            'ingredient_id' => $ingredients['tempe']->id,
            'type' => StockTransactionType::OrderDeduction->value,
            'reference_type' => $order1->getMorphClass(),
            'reference_id' => $order1->id,
            'quantity_before' => 60.000,
            'quantity_change' => -3.000,
            'quantity_after' => 57.000,
            'unit_cost' => 3000.00,
            'notes' => sprintf('Pengurangan bahan otomatis untuk order %s (1x Tempe Mendoan)', $order1->order_number),
            'created_by' => null,
            'created_at' => $order1->paid_at ?? $now->copy()->subHours(4),
        ]);

        // 3. Order Deduction for completed Order 2 (2x Sate Ayam)
        $order2 = $orders[1];
        StockTransaction::query()->create([
            'user_id' => $user->id,
            'branch_id' => $branch->id,
            'ingredient_id' => $ingredients['ayam']->id,
            'type' => StockTransactionType::OrderDeduction->value,
            'reference_type' => $order2->getMorphClass(),
            'reference_id' => $order2->id,
            'quantity_before' => 29.832,
            'quantity_change' => -0.432,
            'quantity_after' => 29.400,
            'unit_cost' => 32000.00,
            'notes' => sprintf('Pengurangan bahan otomatis untuk order %s (2x Sate Ayam Madura)', $order2->order_number),
            'created_by' => null,
            'created_at' => $order2->paid_at ?? $now->copy()->subHours(3),
        ]);

        // 4. Waste entry (Cabai merah rusak & layu karena kelembaban)
        StockTransaction::query()->create([
            'user_id' => $user->id,
            'branch_id' => $branch->id,
            'ingredient_id' => $ingredients['cabai_merah']->id,
            'type' => StockTransactionType::Waste->value,
            'reference_type' => null,
            'reference_id' => null,
            'quantity_before' => 10.500,
            'quantity_change' => -2.000,
            'quantity_after' => 8.500,
            'unit_cost' => 42000.00,
            'notes' => 'Pemusnahan bahan rusak: 2.0 kg cabai merah keriting membusuk karena suhu penyimpanan lembab.',
            'created_by' => $user->id,
            'created_at' => $now->copy()->subDays(1)->setTime(17, 15),
        ]);

        // 5. Stock Opname entry (Penyesuaian stok telur saat audit fisik)
        StockTransaction::query()->create([
            'user_id' => $user->id,
            'branch_id' => $branch->id,
            'ingredient_id' => $ingredients['telur']->id,
            'type' => StockTransactionType::StockOpname->value,
            'reference_type' => null,
            'reference_id' => null,
            'quantity_before' => 17.000,
            'quantity_change' => 1.000,
            'quantity_after' => 18.000,
            'unit_cost' => 28000.00,
            'notes' => 'Hasil stock opname mingguan: selisih lebih +1.0 kg telur ayam saat penimbangan fisik.',
            'created_by' => $user->id,
            'created_at' => $now->copy()->subHours(12),
        ]);
    }
}
