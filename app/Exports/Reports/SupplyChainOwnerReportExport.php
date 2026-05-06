<?php

namespace App\Exports\Reports;

use App\Exports\Reports\Sheets\SupplyChainSummarySheet;
use App\Exports\Reports\Sheets\TabularReportSheet;
use App\Support\SpreadsheetCurrencyFormat;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;

class SupplyChainOwnerReportExport implements WithMultipleSheets
{
    private const QUANTITY_FORMAT = '#,##0.000';

    /**
     * @param  array<string, mixed>  $report
     */
    public function __construct(
        private readonly array $report,
    ) {}

    public function sheets(): array
    {
        $currencyFormat = SpreadsheetCurrencyFormat::for(data_get($this->report, 'selectedBranch.currency_code'));
        $subtitle = sprintf(
            'Cabang %s | Periode %s',
            $this->report['selectedBranch']['name'],
            $this->report['period_label'],
        );

        return [
            new SupplyChainSummarySheet($this->report),
            new TabularReportSheet(
                'Tren Harian',
                $subtitle,
                ['Tanggal', 'Jumlah Mutasi', 'Qty Masuk', 'Qty Keluar', 'Nilai Masuk', 'Nilai Keluar'],
                array_map(fn (array $point) => [
                    $point['date'],
                    $point['transactions_count'],
                    $point['inbound_quantity'],
                    $point['outbound_quantity'],
                    $point['inbound_value'],
                    $point['outbound_value'],
                ], $this->report['trend']),
                [
                    'C' => self::QUANTITY_FORMAT,
                    'D' => self::QUANTITY_FORMAT,
                    'E' => $currencyFormat,
                    'F' => $currencyFormat,
                ],
            ),
            new TabularReportSheet(
                'Tipe Mutasi',
                $subtitle,
                ['Tipe', 'Jumlah Mutasi', 'Share (%)', 'Total Qty', 'Total Nilai'],
                array_map(fn (array $point) => [
                    $point['label'],
                    $point['transactions_count'],
                    $point['share_percent'],
                    $point['total_quantity'],
                    $point['total_value'],
                ], $this->report['movementTypeBreakdown']),
                [
                    'C' => NumberFormat::FORMAT_NUMBER_00,
                    'D' => self::QUANTITY_FORMAT,
                    'E' => $currencyFormat,
                ],
            ),
            new TabularReportSheet(
                'Nilai Stok',
                $subtitle,
                ['Bahan Baku', 'Supplier', 'Stok', 'Unit', 'Biaya/Unit', 'Nilai Stok'],
                array_map(fn (array $item) => [
                    $item['ingredient_name'],
                    $item['supplier_name'] ?? '-',
                    $item['stock_quantity'],
                    $item['unit'],
                    $item['unit_cost'],
                    $item['stock_value'],
                ], $this->report['stockValueByIngredient']),
                [
                    'C' => self::QUANTITY_FORMAT,
                    'E' => $currencyFormat,
                    'F' => $currencyFormat,
                ],
                [
                    'A' => 28,
                    'B' => 24,
                ],
            ),
            new TabularReportSheet(
                'Pemakaian Bahan',
                $subtitle,
                ['Bahan Baku', 'Qty Dipakai', 'Unit', 'Nilai Pemakaian'],
                array_map(fn (array $item) => [
                    $item['ingredient_name'],
                    $item['total_quantity'],
                    $item['unit'],
                    $item['total_cost'],
                ], $this->report['topUsageIngredients']),
                [
                    'B' => self::QUANTITY_FORMAT,
                    'D' => $currencyFormat,
                ],
                [
                    'A' => 28,
                ],
            ),
            new TabularReportSheet(
                'Low Stock',
                $subtitle,
                ['Bahan Baku', 'Supplier', 'Stok Saat Ini', 'Batas Minimum', 'Saran Restock', 'Unit', 'Estimasi Nilai'],
                array_map(fn (array $item) => [
                    $item['ingredient_name'],
                    $item['supplier_name'] ?? '-',
                    $item['stock_quantity'],
                    $item['min_stock_level'],
                    $item['recommended_reorder_quantity'],
                    $item['unit'],
                    $item['estimated_restock_value'],
                ], $this->report['lowStockItems']),
                [
                    'C' => self::QUANTITY_FORMAT,
                    'D' => self::QUANTITY_FORMAT,
                    'E' => self::QUANTITY_FORMAT,
                    'G' => $currencyFormat,
                ],
                [
                    'A' => 28,
                    'B' => 24,
                ],
            ),
            new TabularReportSheet(
                'Supplier',
                $subtitle,
                ['Supplier', 'Status', 'Jumlah Bahan', 'Bahan Aktif', 'Nilai Stok'],
                array_map(fn (array $item) => [
                    $item['supplier_name'],
                    $item['is_active'] ? 'Aktif' : 'Nonaktif',
                    $item['ingredients_count'],
                    $item['active_ingredients_count'],
                    $item['stock_value'],
                ], $this->report['supplierOverview']),
                [
                    'E' => $currencyFormat,
                ],
                [
                    'A' => 26,
                ],
            ),
            new TabularReportSheet(
                'Ledger Stok',
                $subtitle,
                ['Waktu', 'Bahan Baku', 'Tipe', 'Referensi', 'Sebelum', 'Perubahan', 'Sesudah', 'Unit', 'Biaya/Unit', 'Catatan', 'Dibuat Oleh'],
                array_map(fn (array $item) => [
                    $item['created_at'] ?? '-',
                    $item['ingredient_name'],
                    $item['type_label'],
                    $item['reference_label'] ?? '-',
                    $item['quantity_before'],
                    $item['quantity_change'],
                    $item['quantity_after'],
                    $item['ingredient_unit'],
                    $item['unit_cost'],
                    $item['notes'] ?? '-',
                    $item['created_by'] ?? '-',
                ], $this->report['ledgerDetails']),
                [
                    'E' => self::QUANTITY_FORMAT,
                    'F' => self::QUANTITY_FORMAT,
                    'G' => self::QUANTITY_FORMAT,
                    'I' => $currencyFormat,
                ],
                [
                    'A' => 20,
                    'B' => 26,
                    'C' => 20,
                    'D' => 18,
                    'J' => 36,
                    'K' => 20,
                ],
                ['J'],
            ),
        ];
    }
}
