<?php

namespace App\Http\Controllers\SupplyChain;

use App\Exports\Reports\SupplyChainOwnerReportExport;
use App\Http\Controllers\Controller;
use App\Services\Reports\SupplyChainReportService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SupplyChainReportController extends Controller
{
    /**
     * Display supply chain analytics for branches the user can manage.
     */
    public function index(Request $request, SupplyChainReportService $supplyChainReportService): Response
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $payload = $supplyChainReportService->buildReportPayload(
            $user,
            $request,
            $request->string('date_from')->toString(),
            $request->string('date_to')->toString(),
        );

        return Inertia::render('supply-chain/reports/index', $payload);
    }

    /**
     * Export an owner-ready workbook for supply chain reporting.
     */
    public function export(Request $request, SupplyChainReportService $supplyChainReportService): BinaryFileResponse
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $payload = $supplyChainReportService->buildReportPayload(
            $user,
            $request,
            $request->string('date_from')->toString(),
            $request->string('date_to')->toString(),
            true,
        );

        $filename = sprintf(
            'laporan-supply-chain-%s-%s-sampai-%s.xlsx',
            Str::slug((string) data_get($payload, 'selectedBranch.name', 'branch')),
            data_get($payload, 'filters.date_from', now()->toDateString()),
            data_get($payload, 'filters.date_to', now()->toDateString()),
        );

        return Excel::download(new SupplyChainOwnerReportExport($payload), $filename);
    }
}
