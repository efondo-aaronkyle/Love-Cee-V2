"use client";

import { useState } from "react";
import {
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  KeyRound,
  Search,
  Store,
} from "lucide-react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import {
  DateRangeFilter,
  type DateRangeValue,
} from "@/components/shared/date-range-filter";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { useAuditLogs } from "@/features/audit-logs/hooks/use-audit-logs";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import type { AuditModuleFilter } from "@/features/audit-logs/schemas";
import type { AuditLogItem } from "@/features/audit-logs/types";
import { formatShopDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";

const MODULE_OPTIONS: readonly { value: AuditModuleFilter; label: string }[] = [
  { value: "all", label: "All Areas" },
  { value: "auth", label: "Sign-In" },
  { value: "dashboard", label: "Dashboard" },
  { value: "orders", label: "Orders" },
  { value: "products", label: "Products" },
  { value: "inventory", label: "Inventory" },
  { value: "schedules", label: "Schedules" },
  { value: "expenses", label: "Expenses" },
  { value: "reports", label: "Reports" },
  { value: "users", label: "Staff Users" },
  { value: "roles", label: "Roles" },
  { value: "audit_logs", label: "Audit Logs" },
];

const MODULE_LABELS: Record<string, string> = {
  auth: "Sign-In",
  dashboard: "Dashboard",
  orders: "Orders",
  products: "Products",
  inventory: "Inventory",
  schedules: "Schedules",
  expenses: "Expenses",
  reports: "Reports",
  users: "Staff Users",
  roles: "Roles",
  audit_logs: "Audit Logs",
};

const ACTION_LABELS: Record<string, string> = {
  page_view: "Visited Page",
  view: "Viewed",
  login: "Signed In",
  logout: "Signed Out",
  create: "Added",
  update: "Updated",
  delete: "Removed",
  archive: "Archived",
  deactivate: "Deactivated",
  stock_adjust: "Adjusted Stock",
  void: "Voided",
  checkout: "Completed Sale",
  complete: "Marked Completed",
  "category.create": "Added Category",
  "category.update": "Updated Category",
  "category.delete": "Removed Category",
};

const PAGE_PATH_LABELS: Record<string, string> = {
  "/pos": "Point of Sale",
  "/inventory": "Inventory",
  "/schedules": "Schedules",
  "/expenses": "Expenses",
  "/dashboard": "Sales Dashboard",
  "/reports": "Reports",
  "/users": "Staff Users",
  "/roles": "Roles & Permissions",
  "/audit-logs": "Audit Logs",
};

const METADATA_KEY_LABELS: Record<string, string> = {
  page: "Page",
  path: "Page",
  receiptNumber: "Receipt Number",
  orderType: "Order Type",
  paymentMethod: "Payment Method",
  totalCents: "Total Amount",
  amountCents: "Expense Amount",
  expenseDate: "Expense Date",
  vendor: "Supplier / Store",
  subtotalCents: "Subtotal",
  discountCents: "Discount",
  boxCount: "Cookie Boxes",
  looseItemCount: "Loose Items",
  totalPiecesSold: "Total Pieces",
  itemCount: "Items",
  sku: "SKU",
  skuPrefix: "SKU Code",
  productName: "Product",
  stockBefore: "Previous Stock",
  stockAfter: "New Stock",
  quantityDelta: "Stock Change",
  mode: "Adjustment Type",
  note: "Note",
  reason: "Reason",
  roleName: "Role",
  displayName: "Role Name",
  permissionCount: "Permissions Enabled",
  isActive: "Active",
  target: "Record Type",
  username: "Username",
};

function formatModuleLabel(mod: string): string {
  return MODULE_LABELS[mod] ?? mod.replace(/_/g, " ");
}

function formatActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/_/g, " ");
}

function formatMetadataKey(key: string): string {
  if (METADATA_KEY_LABELS[key]) return METADATA_KEY_LABELS[key];
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatMetadataValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (key.endsWith("Cents")) return formatMoney(value);
    if (key === "quantityDelta" && value > 0) return `+${value}`;
    return value.toLocaleString("en-PH");
  }
  if (typeof value === "string") {
    if ((key === "page" || key === "path") && PAGE_PATH_LABELS[value]) {
      return PAGE_PATH_LABELS[value];
    }
    if (key === "paymentMethod") {
      if (value === "gcash") return "GCash";
      if (value === "cash") return "Cash";
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).join(", ") || "—";
  }
  return JSON.stringify(value);
}

export function AuditLogsView() {
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState<AuditModuleFilter>("all");
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    from: "",
    to: "",
  });
  const [page, setPage] = useState(1);
  const [inspecting, setInspecting] = useState<AuditLogItem | null>(null);

  const logsQuery = useAuditLogs({
    search,
    module: moduleFilter,
    from: dateRange.from,
    to: dateRange.to,
    page,
    pageSize: 15,
  });

  const items = logsQuery.data?.items ?? [];
  const summary = logsQuery.data?.summary;
  const pagination = logsQuery.data?.pagination;

  const selectedModuleLabel =
    MODULE_OPTIONS.find((opt) => opt.value === moduleFilter)?.label ??
    "All Areas";

  const metadataEntries = inspecting?.metadata
    ? Object.entries(inspecting.metadata)
    : [];

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Activity history of sign-ins, orders, stock changes, and staff updates."
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Events"
          value={<NumberTicker value={summary?.totalMatching ?? 0} />}
          hint="Matching your filters"
          icon={<Activity className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
        <StatCard
          label="Today's Activity"
          value={<NumberTicker value={summary?.todayEvents ?? 0} />}
          hint="Events recorded today"
          icon={<Clock className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
        <StatCard
          label="Sign-Ins & Sign-Outs"
          value={<NumberTicker value={summary?.authEvents ?? 0} />}
          hint="All login and logout activity"
          icon={<KeyRound className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
        <StatCard
          label="POS & Stock Actions"
          value={<NumberTicker value={summary?.operationalEvents ?? 0} />}
          hint="Orders, products & stock"
          icon={<Store className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search activity..."
              aria-label="Search audit logs"
              className="h-11 bg-card pl-9"
            />
          </div>

          <Select
            value={moduleFilter}
            onValueChange={(value) => {
              if (value) {
                setModuleFilter(value as AuditModuleFilter);
                setPage(1);
              }
            }}
          >
            <SelectTrigger aria-label="Filter by area" className="h-11 w-36 bg-card">
              <SelectValue>{selectedModuleLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MODULE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DateRangeFilter
          value={dateRange}
          onChange={(next) => {
            setDateRange(next);
            setPage(1);
          }}
        />
      </div>

      {logsQuery.isError ? (
        <ErrorState
          message={
            logsQuery.error instanceof Error
              ? logsQuery.error.message
              : "Failed to load activity history."
          }
          onRetry={() => logsQuery.refetch()}
        />
      ) : (
        <div
          aria-busy={logsQuery.isLoading || undefined}
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-secondary/50 hover:bg-secondary/50">
                  <TableHead className="h-11 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Date &amp; Time
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Staff
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Area / Action
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Activity
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Details
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {logsQuery.isLoading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="px-4 py-3">
                        <Skeleton className="h-3.5 w-28" />
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-28" />
                          <Skeleton className="h-3 w-16" />
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Skeleton className="h-5 w-16 rounded-full" />
                          <Skeleton className="h-3.5 w-24" />
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <Skeleton className="mx-auto h-3.5 w-52" />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div className="flex justify-center">
                          <Skeleton className="size-9 rounded-md" />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : items.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="p-0">
                      <EmptyState
                        title="No activity found"
                        description="No activity found for these dates. Try widening the date range or clearing your search."
                        icon={<Activity className="size-4" />}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((log) => (
                    <TableRow
                      key={log.id}
                      className="border-b border-border/70 transition-colors hover:bg-secondary/35"
                    >
                      <TableCell className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                        {formatShopDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-sm">
                        <p className="font-medium text-foreground">
                          {log.actorName ?? "System"}
                        </p>
                        {log.actorUsername ? (
                          <p className="font-mono text-xs text-muted-foreground">
                            @{log.actorUsername}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Badge className="bg-accent text-[11px] font-medium text-accent-foreground hover:bg-accent">
                            {formatModuleLabel(log.module)}
                          </Badge>
                          <span className="text-xs font-medium text-muted-foreground">
                            {formatActionLabel(log.action)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md px-4 py-3 text-center text-sm text-foreground">
                        <p className="truncate">{log.summary}</p>
                        {log.entityId ? (
                          <p className="font-mono text-[11px] text-muted-foreground">
                            Record #{log.entityId}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        {log.metadata ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`View details for event #${log.id}`}
                            title="View details"
                            onClick={() => {
                              trackEntityView("audit_log", log.id);
                              setInspecting(log);
                            }}
                            className="size-9"
                          >
                            <Eye className="size-4" aria-hidden="true" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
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
                {pagination.total} events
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

      <Dialog
        open={inspecting !== null}
        onOpenChange={(open) => {
          if (!open) setInspecting(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              Activity Details
            </DialogTitle>
            <DialogDescription>{inspecting?.summary}</DialogDescription>
          </DialogHeader>
          {inspecting ? (
            <>
              <DialogBody className="space-y-3 py-0.5 text-sm">
                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-secondary/40 p-3.5 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Staff</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {inspecting.actorName ?? "System"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Date &amp; Time</dt>
                    <dd className="mt-0.5 font-mono text-foreground tabular-nums">
                      {formatShopDateTime(inspecting.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Area</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {formatModuleLabel(inspecting.module)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Action</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {formatActionLabel(inspecting.action)}
                    </dd>
                  </div>
                </dl>

                {metadataEntries.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Additional Details
                    </p>
                    <ScrollArea
                      className={
                        metadataEntries.length > 5
                          ? "h-48 rounded-lg border border-border bg-background"
                          : "rounded-lg border border-border bg-background"
                      }
                    >
                      <dl className="divide-y divide-border/60 px-3.5 py-1 text-xs">
                        {metadataEntries.map(([key, value]) => (
                          <div
                            key={key}
                            className="flex items-start justify-between gap-4 py-2.5"
                          >
                            <dt className="shrink-0 text-muted-foreground">
                              {formatMetadataKey(key)}
                            </dt>
                            <dd className="text-right font-medium break-words text-foreground tabular-nums">
                              {formatMetadataValue(key, value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </ScrollArea>
                  </div>
                ) : null}
              </DialogBody>

              <DialogFooter>
                <InteractiveHoverButton
                  type="button"
                  onClick={() => setInspecting(null)}
                  icon={<Check className="size-4" />}
                  className="h-11 w-full px-5"
                >
                  Done
                </InteractiveHoverButton>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </AnimatedContent>
  );
}
