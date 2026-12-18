"use client";

import { useState } from "react";
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ReceiptText,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import type { DateRangeValue } from "@/components/shared/date-range-filter";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOrderHistory } from "@/features/dashboard/hooks/use-analytics";
import type { OrderHistoryItem } from "@/features/orders/types";
import { ReceiptDialog } from "@/features/pos/components/receipt-dialog";
import type { ReceiptOrder } from "@/features/pos/types";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { formatShopDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { VoidOrderDialog } from "./void-order-dialog";

interface OrderHistorySectionProps {
  dateRange: DateRangeValue;
  permissions: readonly PermissionKey[];
}

export function OrderHistorySection({
  dateRange,
  permissions,
}: OrderHistorySectionProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "completed" | "voided">("all");
  const [paymentMethod, setPaymentMethod] = useState<"all" | "cash" | "gcash">(
    "all",
  );
  const [page, setPage] = useState(1);

  const [viewingReceipt, setViewingReceipt] = useState<ReceiptOrder | null>(
    null,
  );
  const [loadingReceiptId, setLoadingReceiptId] = useState<number | null>(null);
  const [voidingOrder, setVoidingOrder] = useState<OrderHistoryItem | null>(
    null,
  );

  const canVoid = hasPermission(permissions, PERMISSIONS.ORDERS_VOID);

  const ordersQuery = useOrderHistory({
    search,
    status,
    paymentMethod,
    from: dateRange.from,
    to: dateRange.to,
    page,
    pageSize: 15,
  });

  const items = ordersQuery.data?.items ?? [];
  const pagination = ordersQuery.data?.pagination;

  async function handleViewReceipt(orderId: number) {
    setLoadingReceiptId(orderId);
    try {
      const data = await apiFetch<{ receipt: ReceiptOrder }>(
        `/api/orders/${orderId}/receipt`,
      );
      setViewingReceipt(data.receipt);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to load receipt.",
      );
    } finally {
      setLoadingReceiptId(null);
    }
  }

  return (
    <section aria-labelledby="order-history-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="order-history-heading"
            className="font-heading text-lg font-semibold text-foreground"
          >
            Order History
          </h2>
          <p className="text-xs text-muted-foreground">
            Filterable receipts synced with the selected business-day range.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Receipt # or order type…"
              aria-label="Search orders"
              className="h-10 bg-card pl-9 text-sm"
            />
          </div>

          <Select
            value={status}
            onValueChange={(value) => {
              if (value) {
                setStatus(value as "all" | "completed" | "voided");
                setPage(1);
              }
            }}
          >
            <SelectTrigger aria-label="Order status" className="h-10 w-32 bg-card">
              <SelectValue>
                {status === "all"
                  ? "All Status"
                  : status === "completed"
                    ? "Completed"
                    : "Voided"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="voided">Voided</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={paymentMethod}
            onValueChange={(value) => {
              if (value) {
                setPaymentMethod(value as "all" | "cash" | "gcash");
                setPage(1);
              }
            }}
          >
            <SelectTrigger aria-label="Payment method" className="h-10 w-32 bg-card">
              <SelectValue>
                {paymentMethod === "all"
                  ? "All Payments"
                  : paymentMethod === "gcash"
                    ? "GCash"
                    : "Cash"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="gcash">GCash</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {ordersQuery.isError ? (
        <ErrorState
          message={
            ordersQuery.error instanceof Error
              ? ordersQuery.error.message
              : "Failed to load order history."
          }
          onRetry={() => ordersQuery.refetch()}
        />
      ) : (
        <div
          aria-busy={ordersQuery.isLoading || undefined}
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-secondary/50 hover:bg-secondary/50">
                  <TableHead className="h-11 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Receipt
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Date &amp; Time
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Cashier / Order Type
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Payment
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Total
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Status
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {ordersQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="px-4 py-3">
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-14" />
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <Skeleton className="mx-auto h-3.5 w-28" />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div className="space-y-1.5">
                          <Skeleton className="mx-auto h-3.5 w-28" />
                          <Skeleton className="mx-auto h-3 w-20" />
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <Skeleton className="mx-auto h-5 w-14 rounded-full" />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <Skeleton className="mx-auto h-4 w-20" />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <Skeleton className="mx-auto h-5 w-20 rounded-full" />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div className="flex justify-center gap-1.5">
                          <Skeleton className="size-9 rounded-md" />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : items.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={7} className="p-0">
                      <EmptyState
                        title="No orders found"
                        description="Completed counter orders within this date range will appear here."
                        icon={<ReceiptText className="size-4" />}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((order) => (
                    <TableRow
                      key={order.id}
                      className="border-b border-border/70 transition-colors hover:bg-secondary/35"
                    >
                      <TableCell className="px-4 py-3">
                        <p className="font-mono text-xs font-semibold text-foreground">
                          {order.receiptNumber}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {order.itemCount}{" "}
                          {order.itemCount === 1 ? "unit" : "units"}
                        </p>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center font-mono text-xs text-muted-foreground tabular-nums">
                        {formatShopDateTime(order.createdAt)}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center text-sm">
                        <p className="font-medium text-foreground">
                          {order.cashierName}
                        </p>
                        {order.customerName ? (
                          <p className="text-xs text-muted-foreground">
                            {order.customerName}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center text-xs font-medium capitalize text-foreground">
                        {order.paymentMethod === "gcash"
                          ? "GCash"
                          : order.paymentMethod}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatMoney(order.totalCents)}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={loadingReceiptId === order.id}
                            aria-label={`View receipt ${order.receiptNumber}`}
                            title="View receipt"
                            onClick={() => handleViewReceipt(order.id)}
                            className="size-9"
                          >
                            {loadingReceiptId === order.id ? (
                              <Loader2
                                className="size-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <ReceiptText
                                className="size-4"
                                aria-hidden="true"
                              />
                            )}
                          </Button>
                          {canVoid && order.status === "completed" ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Void order ${order.receiptNumber}`}
                              title="Void order"
                              onClick={() => setVoidingOrder(order)}
                              className="size-9 text-muted-foreground hover:text-destructive"
                            >
                              <Ban className="size-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {pagination && pagination.total > pagination.pageSize ? (
            <div className="flex items-center justify-between gap-4 border-t border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground tabular-nums">
                Page {pagination.page} of {pagination.totalPages} ·{" "}
                {pagination.total} orders
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1 px-3"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1 px-3"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <ReceiptDialog
        receipt={viewingReceipt}
        onClose={() => setViewingReceipt(null)}
      />

      <VoidOrderDialog
        order={voidingOrder}
        onClose={() => setVoidingOrder(null)}
      />
    </section>
  );
}
