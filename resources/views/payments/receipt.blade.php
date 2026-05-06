<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Receipt {{ $order->order_number }}</title>
    <link rel="icon" href="/favicon.ico?v=qrasa" sizes="any">
    <link rel="icon" href="/favicon.svg?v=qrasa" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=qrasa">
    <style>
        :root {
            --ink: #111111;
            --muted: #575757;
            --brand: #111111;
            --paper-width: 58mm;
        }

        * {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            background: #f3f4f6;
            color: var(--ink);
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        }

        .wrapper {
            min-height: 100dvh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
        }

        .receipt {
            width: var(--paper-width);
            max-width: 100%;
            background: #ffffff;
            border: 1px solid #e5e7eb;
            border-radius: 10px;
            padding: 12px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
            page: receipt58;
        }

        body.paper-80 {
            --paper-width: 80mm;
        }

        body.paper-80 .receipt {
            page: receipt80;
        }

        .center {
            text-align: center;
        }

        .logo {
            width: 48px;
            height: 48px;
            object-fit: contain;
            display: block;
            margin: 0 auto 6px;
        }

        .title {
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.04em;
            color: var(--brand);
        }

        .subtitle {
            margin-top: 2px;
            font-size: 11px;
            color: var(--muted);
        }

        .line {
            border-top: 1px dashed var(--ink);
            margin: 8px 0;
        }

        .row {
            display: flex;
            justify-content: space-between;
            gap: 8px;
            font-size: 11px;
            line-height: 1.45;
        }

        .row strong {
            font-weight: 700;
        }

        .item {
            font-size: 11px;
            margin: 5px 0;
        }

        .item-head {
            display: flex;
            justify-content: space-between;
            gap: 8px;
        }

        .item-note {
            color: var(--muted);
            margin-top: 2px;
            white-space: pre-wrap;
        }

        .totals .row {
            margin: 2px 0;
        }

        .totals .grand {
            font-size: 12px;
            font-weight: 700;
        }

        .actions {
            margin-top: 12px;
            display: flex;
            gap: 8px;
        }

        .paper-size-controls {
            margin-top: 12px;
            display: flex;
            gap: 6px;
        }

        .size-button {
            border: 1px solid #d1d5db;
            color: #111111;
            background: #ffffff;
            font-size: 11px;
            padding: 5px 8px;
            border-radius: 6px;
            cursor: pointer;
        }

        .size-button.active {
            border-color: var(--brand);
            color: var(--brand);
            font-weight: 700;
        }

        .hint {
            margin-top: 8px;
            font-size: 10px;
            color: var(--muted);
            line-height: 1.4;
        }

        .button {
            flex: 1;
            border: 1px solid var(--brand);
            color: var(--brand);
            text-decoration: none;
            font-size: 11px;
            padding: 7px 8px;
            border-radius: 6px;
            text-align: center;
            background: #ffffff;
        }

        @page receipt80 {
            size: 80mm auto;
            margin: 4mm;
        }

        @page receipt58 {
            size: 58mm auto;
            margin: 3mm;
        }

        @media print {
            body {
                background: #ffffff;
            }

            .wrapper {
                display: block;
                padding: 0;
            }

            .receipt {
                width: 100%;
                border: 0;
                border-radius: 0;
                box-shadow: none;
                padding: 0;
            }

            .actions {
                display: none;
            }

            .paper-size-controls,
            .hint {
                display: none;
            }
        }
    </style>
</head>
<body>
    @php
        $printedAt = $payment->paid_at ?? $payment->created_at;
        $cashierName = auth()->user()?->name ?? 'Cashier';
        $currencyCode = $order->branch?->currency_code ?? \App\Support\CurrencyOptions::DEFAULT_CODE;
        $formatCurrency = static fn (float|int|string $amount): string => \App\Support\CurrencyFormatter::format($amount, $currencyCode);
        $branding = \App\Support\BranchBranding::forBranch($order->branch);
    @endphp

    <main class="wrapper">
        <section class="receipt" style="--brand: {{ $branding['primary_color'] }};">
            <header class="center">
                <img src="{{ $branding['receipt_logo_url'] }}" alt="{{ $order->branch?->name ?? config('app.name') }}" class="logo" />
                <div class="title">{{ $order->branch?->name ?? config('app.name') }}</div>
                <div class="subtitle">CASHIER RECEIPT</div>
            </header>

            <div class="line"></div>

            <div class="row"><span>Order</span><strong>{{ $order->order_number }}</strong></div>
            <div class="row"><span>Status</span><span>{{ strtoupper($payment->status) }}</span></div>
            <div class="row"><span>Table</span><span>{{ $order->diningTable?->code ?? '-' }}</span></div>
            <div class="row"><span>Method</span><span>{{ strtoupper($payment->method) }}</span></div>
            <div class="row"><span>Reference</span><span>{{ $payment->reference ?: '-' }}</span></div>
            <div class="row"><span>Provider</span><span>{{ $payment->provider ?: '-' }}</span></div>
            <div class="row"><span>Cashier</span><span>{{ $cashierName }}</span></div>
            <div class="row"><span>Time</span><span>{{ $printedAt?->format('d M Y H:i:s') ?? '-' }}</span></div>

            <div class="line"></div>

            @forelse ($items as $item)
                <article class="item">
                    <div class="item-head">
                        <span>{{ $item->quantity }}x {{ $item->item_name }}</span>
                        <span>{{ $formatCurrency($item->line_subtotal) }}</span>
                    </div>
                    @if (!empty($item->notes))
                        <div class="item-note">{{ $item->notes }}</div>
                    @endif
                </article>
            @empty
                <div class="item">No order item data.</div>
            @endforelse

            <div class="line"></div>

            <section class="totals">
                <div class="row"><span>Subtotal</span><span>{{ $formatCurrency($order->subtotal) }}</span></div>
                <div class="row"><span>Tax</span><span>{{ $formatCurrency($order->tax_amount) }}</span></div>
                <div class="row"><span>Service</span><span>{{ $formatCurrency($order->service_amount) }}</span></div>
                <div class="row"><span>Discount</span><span>-{{ $formatCurrency($order->discount_amount) }}</span></div>
                @if (!empty($order->applied_promo_name))
                    <div class="row"><span>Promo</span><span>{{ $order->applied_promo_name }}</span></div>
                @endif
                @if (!empty($order->applied_promo_summary))
                    <div class="row"><span>Promo Details</span><span>{{ $order->applied_promo_summary }}</span></div>
                @endif
                <div class="line"></div>
                <div class="row grand"><span>Total Order</span><span>{{ $formatCurrency($order->total_amount) }}</span></div>
                <div class="row grand"><span>Paid Amount</span><span>{{ $formatCurrency($payment->amount) }}</span></div>
            </section>

            <div class="line"></div>
            <p class="subtitle center">Thank you for your order.</p>

            <div class="paper-size-controls">
                <button type="button" class="size-button active" data-paper="58">58mm</button>
                <button type="button" class="size-button" data-paper="80">80mm</button>
            </div>
            <p class="hint">
                This page defaults to 58mm and remembers your choice. Browsers cannot change the paper size dropdown automatically.
                For consistent thermal receipts, click "Print using system dialog" and save a 58mm/80mm printer preset once.
            </p>

            <div class="actions">
                <a href="{{ route('payments.index') }}" class="button">Back</a>
                <button type="button" class="button" onclick="window.print()">Print</button>
            </div>
        </section>
    </main>

    <script>
        var paperStorageKey = 'receipt-paper-size';

        var getInitialPaperSize = function () {
            var queryPaper = new URLSearchParams(window.location.search).get('paper');
            if (queryPaper === '58' || queryPaper === '80') {
                return queryPaper;
            }

            var storedPaper = window.localStorage.getItem(paperStorageKey);
            if (storedPaper === '58' || storedPaper === '80') {
                return storedPaper;
            }

            return '58';
        };

        var applyPaper = function (paperSize) {
            var is80 = paperSize === '80';
            document.body.classList.toggle('paper-80', is80);
            window.localStorage.setItem(paperStorageKey, paperSize);

            document.querySelectorAll('[data-paper]').forEach(function (button) {
                var selected = button.getAttribute('data-paper') === paperSize;
                button.classList.toggle('active', selected);
            });
        };

        applyPaper(getInitialPaperSize());

        document.querySelectorAll('[data-paper]').forEach(function (button) {
            button.addEventListener('click', function () {
                var selectedSize = button.getAttribute('data-paper') || '80';
                applyPaper(selectedSize);
            });
        });

        window.addEventListener('load', function () {
            window.setTimeout(function () {
                window.print();
            }, 180);
        });
    </script>
</body>
</html>
