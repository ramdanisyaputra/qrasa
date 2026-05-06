<?php

namespace App\Exports\Reports;

use App\Exports\Reports\Sheets\OwnerSummarySheet;
use App\Exports\Reports\Sheets\TabularReportSheet;
use App\Support\SpreadsheetCurrencyFormat;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;

class OwnerReportExport implements WithMultipleSheets
{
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
            new OwnerSummarySheet($this->report),
            new TabularReportSheet(
                'Tren Harian',
                $subtitle,
                ['Tanggal', 'Jumlah Order', 'Omzet'],
                array_map(fn (array $point) => [
                    $point['date'],
                    $point['orders_count'],
                    $point['gross_revenue'],
                ], $this->report['trend']),
                [
                    'C' => $currencyFormat,
                ],
            ),
            new TabularReportSheet(
                'Channel Penjualan',
                $subtitle,
                ['Channel', 'Jumlah Order', 'Share (%)', 'Omzet'],
                array_map(fn (array $point) => [
                    $point['label'],
                    $point['orders_count'],
                    $point['share_percent'],
                    $point['gross_revenue'],
                ], $this->report['channelBreakdown']),
                [
                    'C' => NumberFormat::FORMAT_NUMBER_00,
                    'D' => $currencyFormat,
                ],
            ),
            new TabularReportSheet(
                'Sumber Pesanan',
                $subtitle,
                ['Sumber', 'Jumlah Order', 'Share (%)', 'Omzet'],
                array_map(fn (array $point) => [
                    $point['label'],
                    $point['orders_count'],
                    $point['share_percent'],
                    $point['gross_revenue'],
                ], $this->report['orderSourceBreakdown']),
                [
                    'C' => NumberFormat::FORMAT_NUMBER_00,
                    'D' => $currencyFormat,
                ],
            ),
            new TabularReportSheet(
                'Metode Pembayaran',
                $subtitle,
                ['Metode', 'Jumlah Transaksi', 'Share (%)', 'Nominal'],
                array_map(fn (array $point) => [
                    $point['label'],
                    $point['transactions_count'],
                    $point['share_percent'],
                    $point['total_amount'],
                ], $this->report['paymentMethods']),
                [
                    'C' => NumberFormat::FORMAT_NUMBER_00,
                    'D' => $currencyFormat,
                ],
            ),
            new TabularReportSheet(
                'Status Order',
                $subtitle,
                ['Status', 'Jumlah Order', 'Share (%)'],
                array_map(fn (array $point) => [
                    $point['label'],
                    $point['orders_count'],
                    $point['share_percent'],
                ], $this->report['statusBreakdown']),
                [
                    'C' => NumberFormat::FORMAT_NUMBER_00,
                ],
            ),
            new TabularReportSheet(
                'Menu Terlaris',
                $subtitle,
                ['Menu', 'Porsi Terjual', 'Omzet'],
                array_map(fn (array $item) => [
                    $item['item_name'],
                    $item['total_quantity'],
                    $item['total_revenue'],
                ], $this->report['topItems']),
                [
                    'C' => $currencyFormat,
                ],
                [
                    'A' => 34,
                ],
            ),
            new TabularReportSheet(
                'Detail Pesanan',
                $subtitle,
                [
                    'No. Order',
                    'Waktu Order',
                    'Waktu Bayar',
                    'Channel',
                    'Sumber Order',
                    'Status',
                    'Pelanggan',
                    'No. HP',
                    'Meja',
                    'Qty Item',
                    'Ringkasan Item',
                    'Subtotal',
                    'Pajak',
                    'Service',
                    'Diskon',
                    'Promo',
                    'Detail Promo',
                    'Total',
                    'Metode Bayar',
                    'Referensi',
                    'Catatan',
                ],
                array_map(fn (array $order) => [
                    $order['order_number'],
                    $order['placed_at'],
                    $order['paid_at'],
                    $order['channel'],
                    $order['order_source'],
                    $order['status'],
                    $order['customer_name'],
                    $order['customer_phone'],
                    $order['table_code'],
                    $order['items_count'],
                    $order['items_summary'],
                    $order['subtotal'],
                    $order['tax_amount'],
                    $order['service_amount'],
                    $order['discount_amount'],
                    $order['promo_name'],
                    $order['promo_summary'],
                    $order['total_amount'],
                    $order['payment_method'],
                    $order['payment_reference'],
                    $order['notes'],
                ], $this->report['orderDetails']),
                [
                    'L' => $currencyFormat,
                    'M' => $currencyFormat,
                    'N' => $currencyFormat,
                    'O' => $currencyFormat,
                    'R' => $currencyFormat,
                ],
                [
                    'A' => 18,
                    'B' => 18,
                    'C' => 18,
                    'D' => 14,
                    'E' => 18,
                    'F' => 16,
                    'G' => 20,
                    'H' => 16,
                    'I' => 10,
                    'J' => 10,
                    'K' => 42,
                    'R' => 16,
                    'S' => 16,
                    'T' => 20,
                    'U' => 28,
                ],
                ['K', 'Q', 'U'],
            ),
        ];
    }
}
