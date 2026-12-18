"use client";

import { useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileJson,
  KeyRound,
  Search,
  Store,
} from "lucide-react";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useAuditLogs } from "@/features/audit-logs/hooks/use-audit-logs";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import type { AuditModuleFilter } from "@/features/audit-logs/schemas";
import type { AuditLogItem } from "@/features/audit-logs/types";
import { formatShopDateTime } from "@/lib/format";

const MODULE_OPTIONS: readonly { value: AuditModuleFilter; label: string }[] = [
  { value: "all", label: "All Modules" },
  { value: "auth", label: "Auth" },
  { value: "dashboard", label: "Dashboard" },
  { value: "orders", label: "Orders" },
  { value: "products", label: "Products" },
  { value: "inventory", label: "Inventory" },
  { value: "reports", label: "Reports" },
  { value: "users", label: "Users" },
  { value: "roles", label: "Roles" },
  { value: "audit_logs", label: "Audit Logs" },
];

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
    "All Modules";

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Immutable governance trail of sign-ins, POS orders, stock changes, and staff administration."
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Matching Events"
          value={summary?.totalMatching ?? 0}
          hint="Current filter selection"
          icon={<Activity className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
        <StatCard
          label="Today's Activity"
          value={summary?.todayEvents ?? 0}
          hint="Recorded today (Asia/Manila)"
          icon={<Clock className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
        <StatCard
          label="Auth Sign-Ins / Outs"
          value={summary?.authEvents ?? 0}
          hint="All-time authentication logs"
          icon={<KeyRound className="size-4" />}
          isLoading={logsQuery.isLoading}
        />
        <StatCard
          label="POS & Stock Actions"
          value={summary?.operationalEvents ?? 0}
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
              placeholder="Search summary, staff, action, or ID…"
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
            <SelectTrigger aria-label="Filter by module" className="h-11 w-36 bg-card">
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
              : "Failed to load audit logs."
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
                    Timestamp
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Actor
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Module / Action
                  </TableHead>
                  <TableHead className="h-11 px-4 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Summary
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
                        title="No audit events match your filters"
                        description="Widen your date range or clear your search filter to inspect recorded activity."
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
                        <div className="flex items-center justify-center gap-1.5">
                          <Badge className="bg-accent text-[11px] font-medium text-accent-foreground hover:bg-accent">
                            {log.module}
                          </Badge>
                          <span className="font-mono text-xs text-muted-foreground">
                            {log.action}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md px-4 py-3 text-center text-sm text-foreground">
                        <p className="truncate">{log.summary}</p>
                        {log.entityId ? (
                          <p className="font-mono text-[11px] text-muted-foreground">
                            Entity #{log.entityId}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        {log.metadata ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Inspect audit event #${log.id}`}
                            title="Inspect details"
                            onClick={() => {
                              trackEntityView("audit_log", log.id);
                              setInspecting(log);
                            }}
                            className="size-9"
                          >
                            <FileJson className="size-4" aria-hidden="true" />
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">
              Audit Event #{inspecting?.id}
            </DialogTitle>
            <DialogDescription>{inspecting?.summary}</DialogDescription>
          </DialogHeader>
          {inspecting ? (
            <DialogBody className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-secondary/40 p-3">
                <div>
                  <span className="text-muted-foreground">Actor:</span>{" "}
                  <strong className="font-medium text-foreground">
                    {inspecting.actorName ?? "System"}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">When:</span>{" "}
                  <span className="font-mono tabular-nums">
                    {formatShopDateTime(inspecting.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Module:</span>{" "}
                  <span className="font-mono">{inspecting.module}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Action:</span>{" "}
                  <span className="font-mono">{inspecting.action}</span>
                </div>
              </div>
              <pre className="no-scrollbar max-h-72 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground">
                {JSON.stringify(inspecting.metadata, null, 2)}
              </pre>
            </DialogBody>
          ) : null}
        </DialogContent>
      </Dialog>
    </AnimatedContent>
  );
}
