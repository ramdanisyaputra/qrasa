<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        @php
            $siteName = config('app.name', 'QRasa');
            $siteUrl = rtrim(config('app.url', url('/')), '/');
            $canonicalUrl = url()->current();
            $pageComponent = $page['component'] ?? '';
            $isMarketingPage = $pageComponent === 'welcome';
            $seoTitle = 'QRasa - AI-Powered Restaurant POS, QR Menu, and Cashier System';
            $seoDescription = 'QRasa is an AI-powered restaurant operations platform for QR menus, cashier orders, kitchen display, payments, promos, ingredient stock, branch reports, and owner AI insights in one system.';
            $seoKeywords = 'qrasa, ai restaurant pos, restaurant berbasis ai, ai restaurant app indonesia, restaurant qr menu, restaurant pos app indonesia, kitchen display system, restaurant cashier system, digital table ordering, restaurant reports, restaurant ingredient stock, owner ai assistant';
            $ogImage = asset('img/logo.png');
            $robots = $isMarketingPage ? 'index, follow, max-image-preview:large' : 'noindex, nofollow, noarchive';
            $inLanguage = app()->getLocale() === 'id' ? 'id-ID' : 'en-US';
            $organizationJsonLd = [
                '@context' => 'https://schema.org',
                '@type' => 'Organization',
                'name' => $siteName,
                'url' => $siteUrl,
                'logo' => $ogImage,
                'contactPoint' => [[
                    '@type' => 'ContactPoint',
                    'contactType' => 'sales',
                    'email' => 'sales@qrasa.app',
                    'areaServed' => 'ID',
                    'availableLanguage' => ['en', 'id'],
                ]],
            ];
            $websiteJsonLd = [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                'name' => $siteName,
                'url' => $siteUrl,
                'inLanguage' => $inLanguage,
                'description' => $seoDescription,
            ];
            $softwareJsonLd = [
                '@context' => 'https://schema.org',
                '@type' => 'SoftwareApplication',
                'name' => $siteName,
                'url' => $siteUrl,
                'applicationCategory' => 'BusinessApplication',
                'operatingSystem' => 'Web',
                'inLanguage' => $inLanguage,
                'description' => $seoDescription,
                'featureList' => [
                    'QR menu ordering',
                    'Restaurant point of sale',
                    'AI-powered restaurant insights',
                    'Owner AI assistant',
                    'Kitchen display',
                    'Inventory and recipe tracking',
                    'Branch reporting',
                    'Promos and cashier automation',
                ],
            ];
        @endphp

        {{-- Keep initial paint consistent with the app's forced light appearance --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }
        </style>

        <link rel="icon" href="/favicon.ico?v=qrasa" sizes="any">
        <link rel="icon" href="/favicon.svg?v=qrasa" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=qrasa">
        <link rel="manifest" href="/manifest.webmanifest">
        <meta name="theme-color" content="#b11226">
        <meta name="application-name" content="QRasa">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="default">
        <meta name="apple-mobile-web-app-title" content="QRasa">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="format-detection" content="telephone=no">

        {{-- Primary Meta Tags --}}
        <meta name="title" content="{{ $seoTitle }}">
        <meta name="description" content="{{ $seoDescription }}">
        <meta name="keywords" content="{{ $seoKeywords }}">
        <meta name="author" content="QRasa">
        <meta name="robots" content="{{ $robots }}">
        <link rel="canonical" href="{{ $canonicalUrl }}">
        <link rel="alternate" hreflang="id-ID" href="{{ $canonicalUrl }}">

        {{-- Open Graph / Facebook --}}
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="{{ $siteName }}">
        <meta property="og:locale" content="id_ID">
        <meta property="og:url" content="{{ $canonicalUrl }}">
        <meta property="og:title" content="{{ $seoTitle }}">
        <meta property="og:description" content="{{ $seoDescription }}">
        <meta property="og:image" content="{{ $ogImage }}">
        <meta property="og:image:type" content="image/png">
        <meta property="og:image:width" content="1350">
        <meta property="og:image:height" content="1080">
        <meta property="og:image:alt" content="Logo QRasa">

        {{-- Twitter --}}
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:url" content="{{ $canonicalUrl }}">
        <meta name="twitter:title" content="{{ $seoTitle }}">
        <meta name="twitter:description" content="{{ $seoDescription }}">
        <meta name="twitter:image" content="{{ $ogImage }}">
        <meta name="twitter:image:alt" content="Logo QRasa">

        <script type="application/ld+json">@json($organizationJsonLd, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)</script>
        <script type="application/ld+json">@json($websiteJsonLd, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)</script>
        <script type="application/ld+json">@json($softwareJsonLd, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)</script>

        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ $seoTitle }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
