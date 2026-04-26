# Supply Chain Implementation Plan
## Qrasa — Sistem POS Restoran (SaaS)

Version: 1.0
Date: 2026-04-26
Status: Ready for Sprint Planning

---

## 1. Analisis Kondisi Saat Ini

### 1.1 Apa yang Sudah Ada

Qrasa saat ini memiliki **inventory dasar yang melekat pada MenuItem**:

| Field | Keterangan |
|---|---|
| `track_inventory` | Toggle aktif/nonaktif pelacakan stok |
| `stock_quantity` | Jumlah stok saat ini |
| `stock_reset_frequency` | Frekuensi reset stok (daily/weekly/manual) |
| `stock_reset_quantity` | Jumlah reset stok |
| `last_stock_reset_at` | Timestamp reset terakhir |

**Keterbatasan kritikal saat ini:**
- Tidak ada manajemen **bahan baku / raw ingredients**
- Tidak ada **resep (recipe/BOM)** — tidak tahu bahan apa yang terpakai saat menu terjual
- Tidak ada **supplier/vendor** management
- Tidak ada **purchase order** ke supplier
- Tidak ada **goods receipt** (penerimaan barang)
- Tidak ada **COGS (Cost of Goods Sold)** tracking
- Tidak ada **waste/spoilage** recording
- Tidak ada **stock opname** (stock taking)
- Inventory hanya di level menu item, bukan di level bahan baku

### 1.2 Gap vs Kebutuhan Restoran Nyata

Sebagai sistem POS restoran yang lengkap, supply chain yang baik harus menjawab:

1. **Apa bahan baku yang tersisa hari ini?** → Tidak bisa dijawab sekarang
2. **Kapan harus order ke supplier?** → Tidak ada mekanisme
3. **Berapa biaya bahan per menu item?** → Tidak ada
4. **Siapa supplier kita dan berapa harganya?** → Tidak ada
5. **Apakah ada barang yang kadaluarsa/terbuang?** → Tidak ada
6. **Stok akhir bulan vs awal bulan?** → Tidak ada stock opname

---

## 2. Visi Supply Chain Qrasa

> Supply chain Qrasa dirancang untuk restoran skala kecil hingga menengah yang membutuhkan kontrol bahan baku nyata — bukan sekadar toggle "habis/tersedia" di menu item.

**Prinsip desain:**
- **Branch-scoped**: setiap cabang punya stok dan supplier sendiri
- **Tenant-isolated**: data supplier dan stok tidak bocor antar tenant (user)
- **Recipe-driven deduction**: stok bahan baku berkurang otomatis saat order completed
- **Alert-first**: sistem proaktif memberikan peringatan sebelum bahan habis
- **Incremental adoption**: restoran bisa pakai basic inventory dulu, lalu upgrade ke full supply chain

---

## 3. Domain Entities Baru

### 3.1 Supplier
Vendor/pemasok bahan baku per cabang.

```
suppliers
  id
  user_id          (tenant owner)
  branch_id        (cabang)
  name
  contact_person
  phone
  email
  address
  payment_terms    (net_7, net_14, net_30, cod)
  is_active
  notes
  created_at
  updated_at
```

### 3.2 Ingredient (Bahan Baku)
Unit bahan baku yang bisa dibeli dari supplier dan dipakai di resep.

```
ingredients
  id
  user_id
  branch_id
  supplier_id      (nullable, supplier utama)
  name
  sku              (kode bahan internal)
  unit             (kg, gram, liter, ml, pcs, botol, dll)
  unit_cost        (harga per unit terakhir)
  stock_quantity   (stok saat ini, decimal untuk akurasi gram/ml)
  min_stock_level  (batas minimum → trigger alert)
  reorder_quantity (jumlah yang biasa dipesan ulang)
  expiry_tracking  (boolean — apakah lacak kedaluwarsa)
  is_active
  created_at
  updated_at
```

### 3.3 Recipe (Resep / Bill of Materials)
Menghubungkan MenuItem ke Ingredient beserta komposisi per porsi.

```
recipes
  id
  menu_item_id
  branch_id
  yield_quantity   (berapa porsi yang dihasilkan dari 1 batch resep ini)
  notes
  created_at
  updated_at

recipe_ingredients
  id
  recipe_id
  ingredient_id
  quantity         (jumlah bahan per 1 yield/porsi)
  unit             (bisa berbeda dari satuan stok, misal resep pakai gram tapi stok kg)
  waste_factor     (0.00-1.00 — persentase susut/waste bahan)
  created_at
  updated_at
```

### 3.4 Purchase Order (PO)
Order pembelian bahan baku ke supplier.

```
purchase_orders
  id
  user_id
  branch_id
  supplier_id
  po_number        (auto-generate, e.g. PO-2026-04-0001)
  status           (draft, sent, partial, received, cancelled)
  order_date
  expected_date
  received_date    (nullable)
  subtotal
  tax_amount
  total_amount
  notes
  created_at
  updated_at

purchase_order_items
  id
  purchase_order_id
  ingredient_id
  quantity_ordered
  quantity_received (nullable, diisi saat GR)
  unit_cost
  total_cost
  created_at
  updated_at
```

### 3.5 Goods Receipt (Penerimaan Barang)
Pencatatan barang yang diterima dari supplier.

```
goods_receipts
  id
  purchase_order_id (nullable — bisa GR tanpa PO)
  user_id
  branch_id
  supplier_id
  gr_number
  received_at
  received_by       (user_id yang terima)
  notes
  created_at
  updated_at

goods_receipt_items
  id
  goods_receipt_id
  ingredient_id
  quantity_received
  unit_cost
  expiry_date       (nullable)
  batch_number      (nullable)
  notes
  created_at
  updated_at
```

### 3.6 Stock Transaction (Mutasi Stok)
Ledger semua pergerakan stok bahan baku — tidak ada stok yang berubah tanpa log di sini.

```
stock_transactions
  id
  user_id
  branch_id
  ingredient_id
  type             (enum: purchase_in, order_deduction, manual_adjustment, waste, stock_opname, transfer_in, transfer_out)
  reference_type   (morphable: GoodsReceipt, Order, StockOpname, dll)
  reference_id
  quantity_before
  quantity_change  (positif = masuk, negatif = keluar)
  quantity_after
  unit_cost        (snapshot harga saat transaksi)
  notes
  created_by       (user_id)
  created_at
```

### 3.7 Stock Opname (Stock Taking)
Rekonsiliasi stok fisik vs stok sistem.

```
stock_opnames
  id
  user_id
  branch_id
  opname_date
  status           (draft, in_progress, completed, cancelled)
  notes
  completed_by     (user_id)
  completed_at
  created_at
  updated_at

stock_opname_items
  id
  stock_opname_id
  ingredient_id
  system_quantity  (stok menurut sistem saat opname dimulai)
  physical_quantity (stok fisik hasil hitung)
  difference       (physical - system)
  unit_cost
  difference_value (difference × unit_cost)
  notes
  created_at
  updated_at
```

### 3.8 Waste Log (Pencatatan Pemborosan)
Pencatatan bahan terbuang, rusak, atau kadaluwarsa.

```
waste_logs
  id
  user_id
  branch_id
  ingredient_id
  quantity
  reason           (expired, spillage, damaged, over_production, other)
  waste_cost       (quantity × unit_cost)
  notes
  logged_by        (user_id)
  logged_at
  created_at
  updated_at
```

---

## 4. Alur Kerja Supply Chain

### 4.1 Alur Pembelian Bahan Baku

```
[Manager deteksi low stock alert]
       ↓
[Buat Purchase Order ke Supplier]
       ↓
[PO dikirim ke Supplier (status: sent)]
       ↓
[Barang datang → Buat Goods Receipt]
       ↓
[GR items dicatat → stok ingredient naik]
       ↓
[StockTransaction type: purchase_in dicatat]
       ↓
[PO status: received / partial]
```

### 4.2 Alur Deduction Saat Order Selesai

```
[Order status → Completed]
       ↓
[System cek apakah ada Recipe untuk setiap OrderItem]
       ↓
[Untuk setiap RecipeIngredient, hitung kebutuhan:
  qty_needed = recipe_qty × order_item_qty × (1 + waste_factor)]
       ↓
[Kurangi stok Ingredient per branch]
       ↓
[Catat StockTransaction type: order_deduction
  reference: Order]
       ↓
[Cek apakah stok < min_stock_level]
       ↓
[Jika ya → trigger LowStockAlert (Notification)]
```

### 4.3 Alur Stock Opname

```
[Manager buat Stock Opname baru (status: draft)]
       ↓
[Sistem snapshot system_quantity semua ingredient]
       ↓
[Staff hitung fisik, input physical_quantity]
       ↓
[Sistem hitung difference = physical - system]
       ↓
[Manager review & approve (status: completed)]
       ↓
[Sistem buat StockTransaction type: stock_opname
  untuk setiap item yang ada selisih]
       ↓
[Stok ingredient disesuaikan ke physical_quantity]
```

---

## 5. Rencana Implementasi (Sprint Plan)

### Sprint 1 — Fondasi Data (Minggu 1-2)

**Backend:**
- [ ] Migration: `suppliers`, `ingredients`
- [ ] Model + Factory: `Supplier`, `Ingredient`
- [ ] Controller: `SupplierController` (CRUD, branch-scoped)
- [ ] Controller: `IngredientController` (CRUD, branch-scoped)
- [ ] Request validation: `SaveSupplierRequest`, `SaveIngredientRequest`
- [ ] Routes: `GET/POST/PATCH/DELETE suppliers`, `GET/POST/PATCH/DELETE ingredients`
- [ ] Permission: `manage-supply-chain` per branch role

**Frontend:**
- [ ] Page: `resources/js/pages/supply-chain/suppliers/index.tsx`
- [ ] Page: `resources/js/pages/supply-chain/ingredients/index.tsx`
- [ ] Sidebar navigation entry: "Supply Chain" group

**Tests:**
- [ ] `SupplierManagementTest.php`
- [ ] `IngredientManagementTest.php`

---

### Sprint 2 — Resep & BOM (Minggu 2-3)

**Backend:**
- [ ] Migration: `recipes`, `recipe_ingredients`
- [ ] Model + Factory: `Recipe`, `RecipeIngredient`
- [ ] Controller: `RecipeController` (CRUD, scoped ke branch + menu item)
- [ ] Request validation: `SaveRecipeRequest`
- [ ] Service: `RecipeService` → method `calculateIngredientNeed(MenuItem, int $quantity): array`
- [ ] Routes: `GET/POST/PATCH/DELETE menu/items/{menu_item}/recipe`

**Frontend:**
- [ ] Page: `resources/js/pages/supply-chain/recipes/index.tsx`
- [ ] Component: Recipe builder per menu item (ingredient picker + quantity input)

**Tests:**
- [ ] `RecipeManagementTest.php`
- [ ] `RecipeServiceTest.php` (unit test kalkulasi BOM)

---

### Sprint 3 — Purchase Order (Minggu 3-4)

**Backend:**
- [ ] Migration: `purchase_orders`, `purchase_order_items`
- [ ] Model + Factory: `PurchaseOrder`, `PurchaseOrderItem`
- [ ] Controller: `PurchaseOrderController` (index, store, show, update, destroy, updateStatus)
- [ ] Request validation: `SavePurchaseOrderRequest`, `UpdatePurchaseOrderStatusRequest`
- [ ] Service: `PurchaseOrderService` → `generatePONumber(branch_id)`
- [ ] Enum: `PurchaseOrderStatus` (draft, sent, partial, received, cancelled)
- [ ] Routes: RESTful PO routes

**Frontend:**
- [ ] Page: `resources/js/pages/supply-chain/purchase-orders/index.tsx`
- [ ] Page: `resources/js/pages/supply-chain/purchase-orders/create.tsx`
- [ ] Page: `resources/js/pages/supply-chain/purchase-orders/show.tsx`

**Tests:**
- [ ] `PurchaseOrderTest.php`

---

### Sprint 4 — Goods Receipt & Stock Ledger (Minggu 4-5)

**Backend:**
- [ ] Migration: `goods_receipts`, `goods_receipt_items`, `stock_transactions`
- [ ] Model + Factory: `GoodsReceipt`, `GoodsReceiptItem`, `StockTransaction`
- [ ] Enum: `StockTransactionType`
- [ ] Controller: `GoodsReceiptController` (index, store, show)
- [ ] Service: `InventoryLedgerService`
  - `recordPurchaseIn(GoodsReceipt): void`
  - `recordOrderDeduction(Order): void`
  - `recordManualAdjustment(Ingredient, float $qty, string $notes): void`
  - `recordWaste(WasteLog): void`
  - `recordStockOpname(StockOpname): void`
- [ ] Listener: `DeductInventoryOnOrderCompleted` (listen `OrderStatusUpdated` event)
- [ ] Event: `LowStockDetected` → Notification ke owner/manager
- [ ] Notification: `LowStockAlert` (database + optional email)

**Frontend:**
- [ ] Page: `resources/js/pages/supply-chain/goods-receipts/index.tsx`
- [ ] Page: `resources/js/pages/supply-chain/goods-receipts/create.tsx`
- [ ] Page: `resources/js/pages/supply-chain/stock-transactions/index.tsx`

**Tests:**
- [ ] `GoodsReceiptTest.php`
- [ ] `InventoryLedgerServiceTest.php`
- [ ] `OrderDeductionTest.php` (order completed → stok berkurang sesuai resep)

---

### Sprint 5 — Waste Log & Stock Opname (Minggu 5-6)

**Backend:**
- [ ] Migration: `waste_logs`, `stock_opnames`, `stock_opname_items`
- [ ] Model + Factory: `WasteLog`, `StockOpname`, `StockOpnameItem`
- [ ] Enum: `WasteReason`, `StockOpnameStatus`
- [ ] Controller: `WasteLogController` (index, store)
- [ ] Controller: `StockOpnameController` (index, store, show, update, complete)
- [ ] Service: `StockOpnameService`
  - `initiate(branch_id): StockOpname` — snapshot system qty
  - `complete(StockOpname): void` — apply adjustments via ledger

**Frontend:**
- [ ] Page: `resources/js/pages/supply-chain/waste-logs/index.tsx`
- [ ] Page: `resources/js/pages/supply-chain/stock-opname/index.tsx`
- [ ] Page: `resources/js/pages/supply-chain/stock-opname/show.tsx` (input physical qty per item)

**Tests:**
- [ ] `WasteLogTest.php`
- [ ] `StockOpnameTest.php`

---

### Sprint 6 — Reporting & AI Integration (Minggu 6-7)

**Backend:**
- [ ] Supply chain metrics di `DashboardController`:
  - low stock ingredients count
  - pending PO count
  - total waste cost bulan ini
  - top 5 ingredients usage bulan ini
- [ ] Report: `SupplyChainReportService`
  - `ingredientUsageSummary(branch, date_from, date_to)`
  - `purchaseSummary(branch, date_from, date_to)`
  - `wasteSummary(branch, date_from, date_to)`
  - `cogsByMenuItem(branch, date_from, date_to)` — COGS per menu item
- [ ] Export: `SupplyChainReportExport` (Excel)
- [ ] AI Tools untuk `OwnerAssistant`:
  - `getIngredientStockSummary(branch_id)`
  - `getLowStockIngredients(branch_id)`
  - `getPendingPurchaseOrders(branch_id)`
  - `getWasteSummary(branch_id, period)`
  - `getCogsByMenuItem(branch_id, period)`

**Frontend:**
- [ ] Section supply chain di halaman Reports
- [ ] Dashboard widget: low stock count + pending PO count

**Tests:**
- [ ] `SupplyChainReportServiceTest.php`

---

## 6. Skema Relasi Lengkap

```
User (tenant)
  └── Branch
        ├── Supplier[]
        │     └── PurchaseOrder[]
        │           └── PurchaseOrderItem[] → Ingredient
        ├── Ingredient[]
        │     └── StockTransaction[] (ledger)
        ├── Recipe[]  (via MenuItem)
        │     └── RecipeIngredient[] → Ingredient
        ├── GoodsReceipt[]
        │     └── GoodsReceiptItem[] → Ingredient
        ├── WasteLog[] → Ingredient
        └── StockOpname[]
              └── StockOpnameItem[] → Ingredient

MenuItem → Recipe → RecipeIngredient → Ingredient
Order → OrderItem → MenuItem → Recipe → (auto deduction) → Ingredient
```

---

## 7. Enum Definitions

### StockTransactionType
```php
enum StockTransactionType: string
{
    case PurchaseIn      = 'purchase_in';       // dari GR
    case OrderDeduction  = 'order_deduction';    // saat order completed
    case ManualAdjust    = 'manual_adjustment';  // koreksi manual
    case Waste           = 'waste';              // waste log
    case StockOpname     = 'stock_opname';       // stock taking adjustment
    case TransferIn      = 'transfer_in';        // antar cabang masuk
    case TransferOut     = 'transfer_out';       // antar cabang keluar
}
```

### PurchaseOrderStatus
```php
enum PurchaseOrderStatus: string
{
    case Draft     = 'draft';
    case Sent      = 'sent';
    case Partial   = 'partial';
    case Received  = 'received';
    case Cancelled = 'cancelled';
}
```

### WasteReason
```php
enum WasteReason: string
{
    case Expired        = 'expired';
    case Spillage       = 'spillage';
    case Damaged        = 'damaged';
    case OverProduction = 'over_production';
    case Other          = 'other';
}
```

### StockOpnameStatus
```php
enum StockOpnameStatus: string
{
    case Draft      = 'draft';
    case InProgress = 'in_progress';
    case Completed  = 'completed';
    case Cancelled  = 'cancelled';
}
```

---

## 8. Permission Matrix

| Permission | Owner | Manager | Cashier | Kitchen |
|---|:---:|:---:|:---:|:---:|
| manage-supply-chain | ✅ | ✅ | ❌ | ❌ |
| view-stock | ✅ | ✅ | ❌ | ✅ |
| create-purchase-order | ✅ | ✅ | ❌ | ❌ |
| receive-goods | ✅ | ✅ | ❌ | ❌ |
| log-waste | ✅ | ✅ | ❌ | ✅ |
| run-stock-opname | ✅ | ✅ | ❌ | ❌ |
| view-supply-chain-report | ✅ | ✅ | ❌ | ❌ |

---

## 9. Low Stock Alert Flow

```
InventoryLedgerService::recordOrderDeduction()
  → setelah update stok ingredient
  → cek: ingredient.stock_quantity <= ingredient.min_stock_level
  → jika ya: dispatch LowStockDetected event

LowStockDetected::class
  → LowStockListener::handle()
  → kirim LowStockAlert notification
    ke: branch owner + branch manager role

LowStockAlert
  → simpan di database notifications
  → tampil di dashboard notification bell
  → (optional) kirim email
```

---

## 10. COGS Calculation Logic

Untuk menghitung biaya bahan per menu item:

```
COGS per OrderItem =
  SUM(
    recipe_ingredient.quantity
    × (1 + recipe_ingredient.waste_factor)
    × ingredient.unit_cost   ← snapshot saat order
  )
  ÷ recipe.yield_quantity
  × order_item.quantity
```

COGS per menu item digunakan untuk:
- Margin analysis per produk
- Rekomendasi AI: "Menu X margin-nya tipis, pertimbangkan naikkan harga"
- Laporan profitabilitas per cabang

---

## 11. Integrasi dengan Fitur yang Sudah Ada

### 11.1 MenuController
- Saat item dibuat/diupdate → jika ada recipe, cek ingredient exist di branch
- Tampilkan ingredient cost estimate di form menu item (optional)

### 11.2 QrOrderingController / CashierOrderController
- Saat order dibuat → cek ketersediaan ingredient (pre-check, non-blocking warning)

### 11.3 OrderController (updateStatus)
- Saat status → `Completed` → trigger `InventoryLedgerService::recordOrderDeduction()`

### 11.4 DashboardController
- Tambah supply chain metrics: low_stock_count, pending_po_count, waste_this_month

### 11.5 OwnerAssistantController (AI)
- Tambah supply chain tools untuk context building
- AI bisa jawab: "Bahan apa yang hampir habis?" / "Berapa biaya bahan untuk nasi goreng bulan ini?"

### 11.6 ReportController
- Tambah tab laporan supply chain di halaman reports

---

## 12. Frontend Navigation Structure

```
Sidebar → Supply Chain (group)
  ├── 📦 Bahan Baku           /ingredients
  ├── 🧑‍🍳 Resep               /recipes  (atau via menu items)
  ├── 🏭 Supplier             /suppliers
  ├── 📋 Purchase Order       /purchase-orders
  ├── 📥 Penerimaan Barang    /goods-receipts
  ├── 🗑️  Waste Log            /waste-logs
  └── 📊 Stock Opname         /stock-opname
```

---

## 13. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Restoran tidak punya resep yang terstandar | Recipe tidak diisi, deduction tidak berjalan | Buat recipe opsional; jika tidak ada, deduction di-skip (tidak error) |
| Unit satuan bahan tidak konsisten (kg vs gram) | Kalkulasi salah | Standarkan unit di ingredient, konversi di recipe_ingredient |
| Stok negatif saat order deduction | Data inventory tidak valid | Allow negative stock tapi beri warning; jangan block order |
| Performance saat deduction banyak order serentak | Bottleneck | Queue job `DeductInventoryJob` via Laravel Queue |
| Multi-cabang transfer stok | Kompleksitas tinggi | Phase 2: transfer_in / transfer_out — skip di Phase 1 |
| Owner tidak input GR dengan benar | Stok tidak akurat | Panduan UI yang jelas + validasi wajib (quantity > 0) |

---

## 14. Tech Notes untuk Developer

### Inventory Ledger Pattern
Semua perubahan stok ingredient HARUS melalui `InventoryLedgerService`, tidak boleh update `ingredients.stock_quantity` langsung. Ini memastikan audit trail lengkap di `stock_transactions`.

```php
// BENAR ✅
app(InventoryLedgerService::class)->recordManualAdjustment(
    ingredient: $ingredient,
    quantityChange: 10.5,
    notes: 'Koreksi stok awal'
);

// SALAH ❌ — jangan langsung update
$ingredient->update(['stock_quantity' => $ingredient->stock_quantity + 10.5]);
```

### Recipe Deduction pada Order Completion
Deduction berjalan via event listener, bukan di dalam controller. Ini menjaga `OrderController` tetap thin.

```php
// Event: OrderStatusUpdated
// Listener: DeductInventoryOnOrderCompleted
// Registered di EventServiceProvider

class DeductInventoryOnOrderCompleted
{
    public function handle(OrderStatusUpdated $event): void
    {
        if ($event->newStatus !== OrderStatus::Completed) {
            return;
        }
        app(InventoryLedgerService::class)->recordOrderDeduction($event->order);
    }
}
```

### Unit Konversi
Jika recipe memakai unit berbeda dari stok ingredient (misal stok dalam kg, resep dalam gram):
```php
// Simpan conversion_factor di recipe_ingredients
// gram ke kg = 0.001
// ml ke liter = 0.001
// pcs ke pcs = 1.0
```

### PO Number Generation
Format: `PO-{YYYY}-{MM}-{NNNN}` dengan auto-increment per bulan per branch.

---

## 15. Prioritas Implementasi

Jika resource terbatas, urutan prioritas:

| Prioritas | Sprint | Justifikasi |
|---|---|---|
| 🔴 P0 | Sprint 1 | Ingredient + Supplier — fondasi semua fitur lain |
| 🔴 P0 | Sprint 2 | Recipe / BOM — tanpa ini deduction tidak bisa jalan |
| 🟠 P1 | Sprint 4 | Stock Ledger + Order Deduction — core value supply chain |
| 🟡 P2 | Sprint 3 | Purchase Order — penting tapi bisa dilakukan manual dulu |
| 🟡 P2 | Sprint 5 | Waste Log — penting untuk akurasi stok |
| 🟢 P3 | Sprint 5 | Stock Opname — rekonsiliasi periodik |
| 🟢 P3 | Sprint 6 | Reporting + AI — enhancement after core berjalan |

---

## 16. Acceptance Criteria Supply Chain MVP

1. ✅ Owner dapat tambah Supplier dan assign ke Branch
2. ✅ Owner dapat tambah Ingredient (bahan baku) dengan satuan dan min. stok
3. ✅ Owner dapat buat Resep untuk setiap menu item
4. ✅ Owner dapat buat Purchase Order ke supplier
5. ✅ Staff dapat catat Penerimaan Barang → stok ingredient bertambah
6. ✅ Saat Order selesai (Completed) → stok ingredient berkurang sesuai resep
7. ✅ Notifikasi Low Stock muncul saat stok ingredient < batas minimum
8. ✅ Owner dapat lihat riwayat mutasi stok per ingredient
9. ✅ Owner dapat catat Waste Log
10. ✅ Owner dapat jalankan Stock Opname dan rekonsiliasi stok fisik vs sistem
11. ✅ Dashboard menampilkan ringkasan supply chain (low stock count, pending PO)
12. ✅ AI Assistant dapat menjawab pertanyaan tentang stok dan kebutuhan bahan baku

---

*Dokumen ini dibuat berdasarkan analisis mendalam terhadap codebase Qrasa dan best practice supply chain untuk sistem POS restoran.*
