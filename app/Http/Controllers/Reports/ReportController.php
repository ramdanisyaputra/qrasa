<?php

namespace App\Http\Controllers\Reports;

use App\Exports\Reports\OwnerReportExport;
use App\Http\Controllers\Controller;
use App\Services\Reports\BranchReportService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    /**
     * Display branch performance reports for permitted branches.
     */
    public function index(Request $request, BranchReportService $branchReportService): Response
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $payload = $branchReportService->buildReportPayload(
            $user,
            $request->integer('branch_id'),
            $request->string('date_from')->toString(),
            $request->string('date_to')->toString(),
        );

        return Inertia::render('reports/index', $payload);
    }

    /**
     * Export owner-friendly report workbook using the current filters.
     */
    public function export(Request $request, BranchReportService $branchReportService): BinaryFileResponse
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $payload = $branchReportService->buildReportPayload(
            $user,
            $request->integer('branch_id'),
            $request->string('date_from')->toString(),
            $request->string('date_to')->toString(),
            true,
        );

        $filename = sprintf(
            'laporan-owner-%s-%s-sampai-%s.xlsx',
            Str::slug((string) data_get($payload, 'selectedBranch.name', 'branch')),
            data_get($payload, 'filters.date_from', now()->toDateString()),
            data_get($payload, 'filters.date_to', now()->toDateString()),
        );

        return Excel::download(new OwnerReportExport($payload), $filename);
    }
}
