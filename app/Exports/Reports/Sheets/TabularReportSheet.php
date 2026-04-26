<?php

namespace App\Exports\Reports\Sheets;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithColumnFormatting;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;

class TabularReportSheet implements FromArray, ShouldAutoSize, WithColumnFormatting, WithColumnWidths, WithEvents, WithTitle
{
    /**
     * @param  array<int, string>  $headers
     * @param  array<int, array<int, scalar|null>>  $rows
     * @param  array<string, string>  $columnFormats
     * @param  array<string, float|int>  $columnWidths
     * @param  array<int, string>  $wrapTextColumns
     */
    public function __construct(
        private readonly string $sheetTitle,
        private readonly string $subtitle,
        private readonly array $headers,
        private readonly array $rows,
        private readonly array $columnFormats = [],
        private readonly array $columnWidths = [],
        private readonly array $wrapTextColumns = [],
    ) {}

    public function array(): array
    {
        return [
            [$this->sheetTitle],
            [$this->subtitle],
            [''],
            $this->headers,
            ...$this->rows,
        ];
    }

    public function title(): string
    {
        return $this->sheetTitle;
    }

    public function columnFormats(): array
    {
        $startRow = 5;
        $endRow = max($startRow, $startRow + count($this->rows) - 1);

        $formats = [];

        foreach ($this->columnFormats as $column => $format) {
            $formats[sprintf('%s%d:%s%d', $column, $startRow, $column, $endRow)] = $format;
        }

        return $formats;
    }

    public function columnWidths(): array
    {
        return $this->columnWidths;
    }

    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event): void {
                $sheet = $event->sheet->getDelegate();
                $lastColumn = Coordinate::stringFromColumnIndex(count($this->headers));
                $lastRow = max(4, 4 + count($this->rows));

                $sheet->mergeCells("A1:{$lastColumn}1");
                $sheet->mergeCells("A2:{$lastColumn}2");
                $sheet->freezePane('A5');
                $sheet->setAutoFilter("A4:{$lastColumn}4");

                $sheet->getStyle("A1:{$lastColumn}1")->applyFromArray([
                    'font' => [
                        'bold' => true,
                        'size' => 16,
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

                $sheet->getStyle("A2:{$lastColumn}2")->applyFromArray([
                    'font' => [
                        'italic' => true,
                        'size' => 10,
                        'color' => ['rgb' => '6B7280'],
                    ],
                    'alignment' => [
                        'horizontal' => Alignment::HORIZONTAL_LEFT,
                        'vertical' => Alignment::VERTICAL_CENTER,
                    ],
                ]);

                $sheet->getStyle("A4:{$lastColumn}4")->applyFromArray([
                    'font' => [
                        'bold' => true,
                        'color' => ['rgb' => '7D1120'],
                    ],
                    'fill' => [
                        'fillType' => 'solid',
                        'color' => ['rgb' => 'FDEEF1'],
                    ],
                    'alignment' => [
                        'horizontal' => Alignment::HORIZONTAL_CENTER,
                        'vertical' => Alignment::VERTICAL_CENTER,
                    ],
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'EAC0C8'],
                        ],
                    ],
                ]);

                if ($lastRow >= 5) {
                    $sheet->getStyle("A5:{$lastColumn}{$lastRow}")->applyFromArray([
                        'alignment' => [
                            'vertical' => Alignment::VERTICAL_TOP,
                        ],
                        'borders' => [
                            'allBorders' => [
                                'borderStyle' => Border::BORDER_THIN,
                                'color' => ['rgb' => 'F2D8DD'],
                            ],
                        ],
                    ]);
                }

                foreach ($this->wrapTextColumns as $column) {
                    $sheet->getStyle("{$column}5:{$column}{$lastRow}")
                        ->getAlignment()
                        ->setWrapText(true);
                }
            },
        ];
    }
}
