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

class OwnerSummarySheet implements FromArray, ShouldAutoSize, WithColumnFormatting, WithEvents, WithTitle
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
            ['Laporan Owner QRasa'],
            ['Ringkasan performa cabang untuk kebutuhan evaluasi owner dan manajemen.'],
            ['Dibuat pada: '.$this->report['generated_at']],
            [''],
            ['Informasi Utama', 'Nilai'],
            ['Cabang', $this->report['selectedBranch']['name']],
            ['Periode', $this->report['period_label']],
            ['Omzet Bruto', (float) $summary['gross_revenue']],
            ['Total Order Aktif', (int) $summary['total_orders']],
            ['Order Lunas', (int) $summary['paid_orders']],
            ['Order Dibatalkan', (int) $summary['cancelled_orders']],
            ['Total Transaksi', (int) $summary['total_transactions']],
            ['Average Order Value', (float) $summary['average_order_value']],
            ['Payment Rate (%)', (float) $summary['payment_rate']],
            ['Pajak Terkumpul', (float) $summary['tax_collected']],
            ['Service Charge Terkumpul', (float) $summary['service_collected']],
            [''],
            ['Insight Cepat', 'Nilai'],
            ['Channel Dominan', $insights['top_channel']['label'] ?? '-'],
            ['Share Channel Dominan (%)', (float) ($insights['top_channel']['share_percent'] ?? 0)],
            ['Sumber Order Dominan', $insights['top_order_source']['label'] ?? '-'],
            ['Share Sumber Order (%)', (float) ($insights['top_order_source']['share_percent'] ?? 0)],
            ['Metode Bayar Dominan', $insights['top_payment_method']['label'] ?? '-'],
            ['Share Metode Bayar (%)', (float) ($insights['top_payment_method']['share_percent'] ?? 0)],
            ['Menu Terlaris', $insights['best_selling_item']['item_name'] ?? '-'],
            ['Porsi Menu Terlaris', (int) ($insights['best_selling_item']['total_quantity'] ?? 0)],
            ['Omzet Menu Terlaris', (float) ($insights['best_selling_item']['total_revenue'] ?? 0)],
            [''],
            ['Pajak & Service Aktif', 'Nilai'],
            ['Pajak', $this->report['taxConfiguration']['tax_label']],
            ['Service Charge', $this->report['taxConfiguration']['service_label']],
        ];
    }

    public function title(): string
    {
        return 'Ringkasan Owner';
    }

    public function columnFormats(): array
    {
        $currencyFormat = SpreadsheetCurrencyFormat::for(data_get($this->report, 'selectedBranch.currency_code'));

        return [
            'B8:B8' => $currencyFormat,
            'B13:B13' => $currencyFormat,
            'B14:B14' => NumberFormat::FORMAT_NUMBER_00,
            'B15:B15' => $currencyFormat,
            'B16:B16' => $currencyFormat,
            'B20:B20' => NumberFormat::FORMAT_NUMBER_00,
            'B22:B22' => NumberFormat::FORMAT_NUMBER_00,
            'B24:B24' => NumberFormat::FORMAT_NUMBER_00,
            'B26:B26' => NumberFormat::FORMAT_NUMBER,
            'B27:B27' => $currencyFormat,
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

                foreach ([5, 18, 29] as $headerRow) {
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

                $sheet->getStyle('A6:B16')->applyFromArray([
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'F2D8DD'],
                        ],
                    ],
                ]);

                $sheet->getStyle('A19:B27')->applyFromArray([
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'F2D8DD'],
                        ],
                    ],
                ]);

                $sheet->getStyle('A30:B31')->applyFromArray([
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'F2D8DD'],
                        ],
                    ],
                ]);

                $sheet->getStyle('A1:B31')->getAlignment()->setVertical(Alignment::VERTICAL_TOP);
                $sheet->getStyle('B6:B31')->getAlignment()->setWrapText(true);
                $sheet->getStyle('B8:B16')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
                $sheet->getStyle('B19:B27')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
                $sheet->getColumnDimension('A')->setWidth(30);
                $sheet->getColumnDimension('B')->setWidth(34);
            },
        ];
    }
}
