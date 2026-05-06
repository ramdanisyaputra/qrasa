<?php

namespace App\Http\Controllers\Payments;

use App\Enums\OrderStatus;
use App\Events\OperationsUpdated;
use App\Events\OrderStatusUpdated;
use App\Events\QrOrderUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Payments\StorePaymentRequest;
use App\Models\Branch;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\Payment;
use App\Support\PreferredBranchResolver;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PaymentController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches(): Collection
    {
        $user = Auth::user();

        if ($user === null) {
            return new Collection;
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'currency_code']);
    }

    /**
     * Display payment operations for current tenant.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $branches = $this->getAccessibleBranches();
        $branchIds = $branches->pluck('id')->toArray();
        $showAllBranches = $preferredBranchResolver->wantsAllBranches($request);
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches, allowAll: true);

        $canRecordPayments = $selectedBranchId !== null
            ? ($request->user()?->hasBranchPermission($selectedBranchId, 'manage-payments') ?? false)
            : ($request->user()?->hasAnyBranchPermissionIn($branchIds, 'manage-payments') ?? false);

        $selectedPaymentStatus = $request->string('payment_status')->toString();
        if (! in_array($selectedPaymentStatus, ['pending', 'paid', 'failed', 'refunded'], true)) {
            $selectedPaymentStatus = null;
        }

        $ordersAwaitingPaymentQuery = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->whereNull('paid_at')
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->when($selectedBranchId !== null, fn ($query) => $query->where('branch_id', $selectedBranchId))
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'payments:id,order_id,status,amount',
            ])
            ->latest('id');

        $ordersAwaitingPayment = $ordersAwaitingPaymentQuery
            ->take(80)
            ->get()
            ->map(function (Order $order): array {
                $paidTotal = (float) $order->payments
                    ->where('status', 'paid')
                    ->sum('amount');
                $totalAmount = (float) $order->total_amount;

                return [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'branch_name' => $order->branch?->name,
                    'table_code' => $order->diningTable?->code,
                    'status' => $order->status,
                    'total_amount' => $totalAmount,
                    'paid_total' => $paidTotal,
                    'amount_due' => max(round($totalAmount - $paidTotal, 2), 0),
                    'placed_at' => $order->placed_at?->toIso8601String(),
                ];
            })
            ->values();

        $paymentHistoryQuery = Payment::query()
            ->whereHas('order', fn ($orderQuery) => $orderQuery->whereIn('branch_id', $branchIds))
            ->when($selectedPaymentStatus !== null, fn ($query) => $query->where('status', $selectedPaymentStatus))
            ->when(
                $selectedBranchId !== null,
                fn ($query) => $query->whereHas('order', fn ($orderQuery) => $orderQuery->where('branch_id', $selectedBranchId)),
            )
            ->with([
                'order:id,branch_id,order_number,total_amount',
                'order.branch:id,name',
            ])
            ->latest('id');

        $paymentHistory = $paymentHistoryQuery
            ->take(120)
            ->get()
            ->map(fn (Payment $payment) => [
                'id' => $payment->id,
                'order_id' => $payment->order_id,
                'order_number' => $payment->order?->order_number,
                'branch_name' => $payment->order?->branch?->name,
                'method' => $payment->method,
                'provider' => $payment->provider,
                'status' => $payment->status,
                'reference' => $payment->reference,
                'amount' => (float) $payment->amount,
                'paid_at' => $payment->paid_at?->toIso8601String(),
                'created_at' => $payment->created_at?->toIso8601String(),
            ])
            ->values();

        $today = now()->toDateString();

        return Inertia::render('payments/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                ])
                ->values(),
            'ordersAwaitingPayment' => $ordersAwaitingPayment,
            'paymentHistory' => $paymentHistory,
            'filters' => [
                'branch_id' => $selectedBranchId,
                'show_all_branches' => $showAllBranches,
                'payment_status' => $selectedPaymentStatus,
            ],
            'statusOptions' => [
                ['value' => 'pending', 'label' => 'Pending'],
                ['value' => 'paid', 'label' => 'Paid'],
                ['value' => 'failed', 'label' => 'Failed'],
                ['value' => 'refunded', 'label' => 'Refunded'],
            ],
            'methodOptions' => [
                ['value' => 'cash', 'label' => 'Cash'],
                ['value' => 'manual_transfer', 'label' => 'Manual Transfer'],
                ['value' => 'qris', 'label' => 'QRIS'],
                ['value' => 'card', 'label' => 'Card'],
                ['value' => 'ewallet', 'label' => 'E-Wallet'],
            ],
            'metrics' => [
                'orders_awaiting_payment' => (clone $ordersAwaitingPaymentQuery)->count(),
                'pending_payments' => Payment::query()
                    ->whereHas('order', fn ($orderQuery) => $orderQuery->whereIn('branch_id', $branchIds))
                    ->when(
                        $selectedBranchId !== null,
                        fn ($query) => $query->whereHas('order', fn ($orderQuery) => $orderQuery->where('branch_id', $selectedBranchId)),
                    )
                    ->where('status', 'pending')
                    ->count(),
                'paid_count_today' => Payment::query()
                    ->whereHas('order', fn ($orderQuery) => $orderQuery->whereIn('branch_id', $branchIds))
                    ->when(
                        $selectedBranchId !== null,
                        fn ($query) => $query->whereHas('order', fn ($orderQuery) => $orderQuery->where('branch_id', $selectedBranchId)),
                    )
                    ->where('status', 'paid')
                    ->whereDate('paid_at', $today)
                    ->count(),
                'paid_amount_today' => round((float) Payment::query()
                    ->whereHas('order', fn ($orderQuery) => $orderQuery->whereIn('branch_id', $branchIds))
                    ->when(
                        $selectedBranchId !== null,
                        fn ($query) => $query->whereHas('order', fn ($orderQuery) => $orderQuery->where('branch_id', $selectedBranchId)),
                    )
                    ->where('status', 'paid')
                    ->whereDate('paid_at', $today)
                    ->sum('amount'), 2),
            ],
            'canRecordPayments' => $canRecordPayments,
        ]);
    }

    /**
     * Show printable receipt for a payment transaction.
     */
    public function receipt(Request $request, Payment $payment): View
    {
        $payment->loadMissing([
            'order:id,branch_id,dining_table_id,order_number,channel,customer_name,customer_phone,notes,status,subtotal,tax_amount,service_amount,discount_amount,promo_voucher_id,applied_promo_name,applied_promo_summary,total_amount,placed_at,paid_at',
            'order.branch:id,name,currency_code',
            'order.diningTable:id,code',
            'order.items:id,order_id,item_name,quantity,unit_price,line_subtotal,notes',
        ]);

        /** @var Order|null $order */
        $order = $payment->order;
        abort_if($order === null, 404);

        abort_unless($request->user()?->hasBranchPermission((int) $order->branch_id, 'manage-payments'), 403);

        return view('payments.receipt', [
            'payment' => $payment,
            'order' => $order,
            'items' => $order->items,
        ]);
    }

    /**
     * Store a new payment record and sync order settlement state.
     */
    public function store(StorePaymentRequest $request): HttpResponse
    {
        $payload = $request->validated();
        $branches = $this->getAccessibleBranches();
        $branchIds = $branches->pluck('id')->toArray();

        /** @var Order $order */
        $order = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->with(['payments', 'diningTable'])
            ->findOrFail((int) $payload['order_id']);

        abort_unless($request->user()?->hasBranchPermission((int) $order->branch_id, 'manage-payments'), 403);

        $amount = round((float) $payload['amount'], 2);

        $completedFromStatus = null;

        $payment = DB::transaction(function () use ($request, $payload, $order, $amount, &$completedFromStatus): Payment {
            $paidTotalBefore = round((float) $order->payments
                ->where('status', 'paid')
                ->sum('amount'), 2);

            $orderTotal = round((float) $order->total_amount, 2);
            $amountDueBefore = max($orderTotal - $paidTotalBefore, 0);

            if ($payload['status'] === 'paid') {
                if ($amountDueBefore <= 0) {
                    throw ValidationException::withMessages([
                        'amount' => 'This order is already paid.',
                    ]);
                }

                if ($amount > $amountDueBefore) {
                    throw ValidationException::withMessages([
                        'amount' => 'Amount exceeds the remaining order balance.',
                    ]);
                }
            }

            $payment = Payment::query()->create([
                'order_id' => $order->id,
                'method' => $payload['method'],
                'provider' => $payload['provider'] ?? null,
                'status' => $payload['status'],
                'reference' => $payload['reference'] ?? null,
                'amount' => $amount,
                'paid_at' => $payload['status'] === 'paid' ? now() : null,
                'meta' => $payload['meta'] ?? null,
            ]);

            if ($payment->status !== 'paid') {
                return $payment;
            }

            $paidTotalAfter = round($paidTotalBefore + $amount, 2);
            if ($paidTotalAfter + 0.001 < $orderTotal) {
                return $payment;
            }

            $currentStatus = OrderStatus::tryFrom($order->status);

            $order->update([
                'paid_at' => now(),
                'status' => in_array($order->status, [OrderStatus::Completed->value, OrderStatus::Cancelled->value], true)
                    ? $order->status
                    : OrderStatus::Completed->value,
            ]);

            if (
                $currentStatus !== null &&
                $currentStatus !== OrderStatus::Completed &&
                $currentStatus !== OrderStatus::Cancelled
            ) {
                $completedFromStatus = $currentStatus;

                OrderStatusLog::query()->create([
                    'order_id' => $order->id,
                    'from_status' => $currentStatus->value,
                    'to_status' => OrderStatus::Completed->value,
                    'changed_by_user_id' => $request->user()?->id,
                    'changed_at' => now(),
                ]);
            }

            if ($order->diningTable !== null) {
                $order->diningTable->update(['status' => 'available']);
            }

            return $payment;
        });

        $order->refresh();

        if ($completedFromStatus instanceof OrderStatus) {
            event(new OrderStatusUpdated(
                order: $order,
                previousStatus: $completedFromStatus,
                newStatus: OrderStatus::Completed,
                changedByUserId: $request->user()?->id,
            ));
        }

        broadcast(new OperationsUpdated(
            branchId: (int) $order->branch_id,
            reason: 'payment.recorded',
            orderId: (int) $order->id,
        ));

        if ($order->channel === 'qr') {
            $order->loadMissing('diningTable:id,qr_token');

            if (filled($order->diningTable?->qr_token) && filled($order->public_token)) {
                broadcast(new QrOrderUpdated(
                    orderPublicToken: (string) $order->public_token,
                    tableToken: (string) $order->diningTable?->qr_token,
                    reason: 'payment.recorded',
                ));
            }
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Payment recorded.')]);

        if ($payment->status === 'paid') {
            $receiptUrl = route('payments.receipt', $payment);

            if ($request->header('X-Inertia') !== null) {
                Inertia::flash('receiptUrl', $receiptUrl);

                return back();
            }

            return redirect()->to($receiptUrl);
        }

        return back();
    }
}
