<?php

namespace App\Exports\Reports\Sheets;

use App\Support\SpreadsheetCurrencyFormat;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithColumnFormatting;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;

class SupplyChainSummarySheet implements FromArray, ShouldAutoSize, WithColumnFormatting, WithEvents, WithTitle
{
    /**
     * @param  array<string, mixed>  $report
     */
    public function __construct(
        private readonly array $report,
    ) {}

    public function array(): array
    {
        $summary = $this->report['summary'];
        $insights = $this->report['insights'];

        return [
            ['Laporan Supply Chain QRasa'],
            ['Ringkasan stok, supplier, resep, dan konsumsi bahan untuk kebutuhan owner dan operasional cabang.'],
            ['Dibuat pada: '.$this->report['generated_at']],
            [''],
            ['Informasi Utama', 'Nilai'],
            ['Cabang', $this->report['selectedBranch']['name']],
            ['Periode', $this->report['period_label']],
            ['Nilai Stok Saat Ini', (float) $summary['stock_value']],
            ['Total Bahan Baku', (int) $summary['total_ingredients']],
            ['Bahan Aktif', (int) $summary['active_ingredients']],
            ['Bahan Low Stock', (int) $summary['low_stock_count']],
            ['Supplier Aktif', (int) $summary['active_suppliers']],
            ['Resep Terpasang', (int) $summary['configured_recipes']],
            ['Cakupan Resep Menu (%)', (float) $summary['menu_recipe_coverage']],
            ['Jumlah Mutasi Periode', (int) $summary['period_transactions']],
            ['Nilai Stok Masuk', (float) $summary['period_inbound_value']],
            ['Nilai Stok Keluar', (float) $summary['period_outbound_value']],
            ['Biaya Pemakaian Order', (float) $summary['period_usage_cost']],
            ['Estimasi Restock Prioritas', (float) $summary['estimated_restock_value']],
            [''],
            ['Insight Cepat', 'Nilai'],
            ['Bahan Nilai Tertinggi', $insights['top_stock_value_ingredient']['ingredient_name'] ?? '-'],
            ['Nilai Bahan Tertinggi', (float) ($insights['top_stock_value_ingredient']['stock_value'] ?? 0)],
            ['Bahan Paling Banyak Dipakai', $insights['top_usage_ingredient']['ingredient_name'] ?? '-'],
            ['Nilai Pemakaian Tertinggi', (float) ($insights['top_usage_ingredient']['total_cost'] ?? 0)],
            ['Aktivitas Dominan', $insights['dominant_movement_type']['label'] ?? '-'],
            ['Share Aktivitas Dominan (%)', (float) ($insights['dominant_movement_type']['share_percent'] ?? 0)],
            ['Coverage Resep Menu (%)', (float) ($insights['recipe_coverage']['coverage_percent'] ?? 0)],
        ];
    }

    public function title(): string
    {
        return 'Ringkasan SC';
    }

    public function columnFormats(): array
    {
        $currencyFormat = SpreadsheetCurrencyFormat::for(data_get($this->report, 'selectedBranch.currency_code'));

        return [
            'B8:B8' => $currencyFormat,
            'B14:B14' => NumberFormat::FORMAT_NUMBER_00,
            'B16:B19' => $currencyFormat,
            'B23:B23' => $currencyFormat,
            'B25:B25' => $currencyFormat,
            'B27:B28' => NumberFormat::FORMAT_NUMBER_00,
        ];
    }

    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event): void {
                $sheet = $event->sheet->getDelegate();

                $sheet->mergeCells('A1:B1');
                $sheet->mergeCells('A2:B2');
                $sheet->mergeCells('A3:B3');

                $sheet->getStyle('A1:B1')->applyFromArray([
                    'font' => [
                        'bold' => true,
                        'size' => 18,
                        'color' => ['rgb' => 'FFFFFF'],
                    ],
                    'fill' => [
                        'fillType' => 'solid',
                        'color' => ['rgb' => 'B11226'],
                    ],
                    'alignment' => [
                        'horizontal' => Alignment::HORIZONTAL_LEFT,
                        'vertical' => Alignment::VERTICAL_CENTER,
                    ],
                ]);

                $sheet->getStyle('A2:B3')->applyFromArray([
                    'font' => [
                        'size' => 10,
                        'color' => ['rgb' => '6B7280'],
                    ],
                ]);

                foreach ([5, 21] as $headerRow) {
                    $sheet->getStyle("A{$headerRow}:B{$headerRow}")->applyFromArray([
                        'font' => [
                            'bold' => true,
                            'color' => ['rgb' => '7D1120'],
                        ],
                        'fill' => [
                            'fillType' => 'solid',
                            'color' => ['rgb' => 'FDEEF1'],
                        ],
                        'borders' => [
                            'allBorders' => [
                                'borderStyle' => Border::BORDER_THIN,
                                'color' => ['rgb' => 'EAC0C8'],
                            ],
                        ],
                    ]);
                }

                $sheet->getStyle('A6:B19')->applyFromArray([
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'F2D8DD'],
                        ],
                    ],
                ]);

                $sheet->getStyle('A22:B28')->applyFromArray([
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'F2D8DD'],
                        ],
                    ],
                ]);

                $sheet->getStyle('A1:B28')->getAlignment()->setVertical(Alignment::VERTICAL_TOP);
                $sheet->getStyle('B6:B28')->getAlignment()->setWrapText(true);
                $sheet->getStyle('B8:B19')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
                $sheet->getStyle('B22:B28')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
                $sheet->getColumnDimension('A')->setWidth(32);
                $sheet->getColumnDimension('B')->setWidth(34);
            },
        ];
    }
}
