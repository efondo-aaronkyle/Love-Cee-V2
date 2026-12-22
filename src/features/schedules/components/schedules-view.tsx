"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { format } from "date-fns";
import {
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { NumberTicker } from "@/components/magicui/number-ticker";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionGate } from "@/components/shared/permission-gate";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import { ReceiptDialog } from "@/features/pos/components/receipt-dialog";
import type { ReceiptOrder } from "@/features/pos/types";
import {
  useDeleteSchedule,
  useSchedules,
  useUpdateScheduleStatus,
} from "@/features/schedules/hooks/use-schedules";
import {
  SCHEDULE_EVENT_TYPE_META,
  classifyScheduleUrgency,
  formatScheduleDateLabel,
  formatTimeRange,
} from "@/features/schedules/lib/format";
import type {
  ScheduleEventType,
  ScheduleEventTypeFilter,
  ScheduleStatusFilter,
} from "@/features/schedules/schemas";
import type { ScheduleItem } from "@/features/schedules/types";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { getTodayBusinessDate } from "@/lib/date-range";
import { formatMoney } from "@/lib/money";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { ScheduleFormDialog } from "./schedule-form-dialog";

const EVENT_TYPE_ICONS: Record<ScheduleEventType, typeof Truck> = {
  delivery: Truck,
  booth: Store,
  prep: ChefHat,
  other: BellRing,
};

const TYPE_FILTER_TABS: readonly {
  value: ScheduleEventTypeFilter;
  label: string;
}[] = [
  { value: "all", label: "All Types" },
  { value: "delivery", label: "Deliveries" },
  { value: "booth", label: "Booths" },
  { value: "prep", label: "Bake Prep" },
  { value: "other", label: "Reminders" },
];

const STATUS_FILTER_OPTIONS: readonly {
  value: ScheduleStatusFilter;
  label: string;
}[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All Schedules" },
];

function parseIsoDateLocal(iso: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

const EMPTY_ITEMS: ScheduleItem[] = [];

const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;
let currentClockText = "";

function formatShopClockNow(): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());
}

function subscribeShopClock(listener: () => void) {
  clockListeners.add(listener);
  if (!clockTimer) {
    currentClockText = formatShopClockNow();
    clockTimer = setInterval(() => {
      const next = formatShopClockNow();
      if (next !== currentClockText) {
        currentClockText = next;
        for (const cb of clockListeners) cb();
      }
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

function getShopClockSnapshot(): string {
  if (!currentClockText) {
    currentClockText = formatShopClockNow();
  }
  return currentClockText;
}

function getShopClockServerSnapshot(): string {
  return "--:--:-- --";
}

function ShopLiveClockBadge() {
  const timeText = useSyncExternalStore(
    subscribeShopClock,
    getShopClockSnapshot,
    getShopClockServerSnapshot,
  );

  return (
    <Badge
      variant="secondary"
      aria-label={`Current shop time ${timeText}`}
      className="h-6 gap-1.5 rounded-full border border-border/80 bg-secondary/75 px-2.5 font-mono text-[11px] font-medium text-foreground tabular-nums"
    >
      <span className="relative flex size-1.5 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/70 opacity-75 motion-reduce:hidden" />
        <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
      </span>
      <span>{timeText}</span>
    </Badge>
  );
}

interface SchedulesViewProps {
  permissions: readonly PermissionKey[];
}

export function SchedulesView({ permissions }: SchedulesViewProps) {
  const [initialToday] = useState(() => getTodayBusinessDate());
  const [search, setSearch] = useState("");
  const [eventType, setEventType] = useState<ScheduleEventTypeFilter>("all");
  const [status, setStatus] = useState<ScheduleStatusFilter>("upcoming");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [calendarMonth, setCalendarMonth] = useState<Date>(
    () => parseIsoDateLocal(getTodayBusinessDate()) ?? new Date(),
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleItem | null>(
    null,
  );
  const [togglingSchedule, setTogglingSchedule] =
    useState<ScheduleItem | null>(null);
  const [deletingSchedule, setDeletingSchedule] = useState<ScheduleItem | null>(
    null,
  );
  const [activeReceipt, setActiveReceipt] = useState<ReceiptOrder | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<number | null>(null);

  const canManage = hasPermission(permissions, PERMISSIONS.SCHEDULES_MANAGE);

  const schedulesQuery = useSchedules({
    search,
    eventType,
    status,
    date: selectedDate,
  });
  const statusMutation = useUpdateScheduleStatus();
  const deleteMutation = useDeleteSchedule();

  const items = schedulesQuery.data?.items ?? EMPTY_ITEMS;
  const summary = schedulesQuery.data?.summary;
  const todayDate = summary?.todayDate ?? initialToday;
  const todayDateObj = useMemo(
    () => parseIsoDateLocal(todayDate),
    [todayDate],
  );

  const highlightedDates = useMemo(() => {
    const raw = summary?.scheduledDates ?? [];
    return raw
      .map(parseIsoDateLocal)
      .filter((d): d is Date => d !== undefined);
  }, [summary?.scheduledDates]);

  const selectedDateObj = useMemo(
    () => (selectedDate ? parseIsoDateLocal(selectedDate) : undefined),
    [selectedDate],
  );

  const selectedStatusLabel =
    STATUS_FILTER_OPTIONS.find((opt) => opt.value === status)?.label ??
    "Upcoming";

  function openCreateDialog() {
    setEditingSchedule(null);
    setFormOpen(true);
  }

  function openEditDialog(schedule: ScheduleItem) {
    trackEntityView("schedule", schedule.id);
    setEditingSchedule(schedule);
    setFormOpen(true);
  }

  async function handleViewLinkedReceipt(orderId: number) {
    setLoadingReceiptId(orderId);
    try {
      const data = await apiFetch<{ receipt: ReceiptOrder }>(
        `/api/orders/${orderId}/receipt`,
      );
      setActiveReceipt(data.receipt);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not load receipt",
      );
    } finally {
      setLoadingReceiptId(null);
    }
  }

  async function handleConfirmToggleComplete() {
    if (!togglingSchedule) return;
    const nextStatus =
      togglingSchedule.status === "completed" ? "upcoming" : "completed";
    try {
      const result = await statusMutation.mutateAsync({
        id: togglingSchedule.id,
        status: nextStatus,
      });
      if (result.createdOrderReceipt) {
        toast.success(
          `Delivered & recorded sale ${result.createdOrderReceipt.receiptNumber} (${formatMoney(result.createdOrderReceipt.totalCents)})`,
        );
        setActiveReceipt(result.createdOrderReceipt);
      } else {
        toast.success(
          nextStatus === "completed"
            ? `Marked "${togglingSchedule.title}" as done`
            : `Moved "${togglingSchedule.title}" back to upcoming`,
        );
      }
      setTogglingSchedule(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not update schedule status",
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deletingSchedule) return;
    try {
      await deleteMutation.mutateAsync(deletingSchedule.id);
      toast.success(`Removed "${deletingSchedule.title}"`);
      setDeletingSchedule(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not remove schedule",
      );
    }
  }

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Schedules"
        description="Keep track of deliveries, pop-up booths, and baking days."
        actions={
          <PermissionGate
            granted={permissions}
            permission={PERMISSIONS.SCHEDULES_MANAGE}
          >
            <Button
              type="button"
              onClick={openCreateDialog}
              className="h-11 gap-2 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add Schedule
            </Button>
          </PermissionGate>
        }
      />

      {/* Operational KPI Strip */}
      <section
        aria-label="Schedule summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label="Today"
          value={<NumberTicker value={summary?.todayCount ?? 0} />}
          hint="Events happening today"
          icon={<CalendarClock className="size-4" />}
          isLoading={schedulesQuery.isLoading}
        />
        <StatCard
          label="This Week"
          value={<NumberTicker value={summary?.next7DaysCount ?? 0} />}
          hint="Events in the next 7 days"
          icon={<CalendarDays className="size-4" />}
          isLoading={schedulesQuery.isLoading}
        />
        <StatCard
          label="Deliveries"
          value={<NumberTicker value={summary?.deliveriesCount ?? 0} />}
          hint="Orders to deliver or pick up"
          icon={<Truck className="size-4" />}
          isLoading={schedulesQuery.isLoading}
        />
        <StatCard
          label="Booths & Pop-Ups"
          value={<NumberTicker value={summary?.boothsCount ?? 0} />}
          hint="Upcoming market & stall days"
          icon={<Store className="size-4" />}
          isLoading={schedulesQuery.isLoading}
        />
      </section>

      {/* Main Workspace: Calendar + Schedule Agenda */}
      <div className="grid items-start gap-6 lg:grid-cols-[316px_minmax(0,1fr)]">
        {/* Left: Interactive Calendar */}
        <aside
          aria-label="Schedule calendar"
          className="rounded-xl border border-border bg-card p-3.5"
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Calendar
            </h2>
            <ShopLiveClockBadge />
          </div>

          <Calendar
            mode="single"
            today={todayDateObj}
            month={calendarMonth}
            onMonthChange={setCalendarMonth}
            selected={selectedDateObj}
            onSelect={(date) => {
              if (!date) {
                setSelectedDate("");
                return;
              }
              const nextIso = format(date, "yyyy-MM-dd");
              setSelectedDate((prev) => (prev === nextIso ? "" : nextIso));
            }}
            modifiers={{ hasEvent: highlightedDates }}
            modifiersClassNames={{
              hasEvent:
                "relative after:absolute after:bottom-0.5 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-primary",
            }}
            className="w-full p-0 [--cell-size:--spacing(9)]"
          />

          <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block size-2 rounded-full bg-primary"
              />
              Dates with upcoming events
            </span>
            {selectedDate ? (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="font-medium text-primary hover:underline"
              >
                Show all
              </button>
            ) : null}
          </div>
        </aside>

        {/* Right: Filters & Schedule List */}
        <section aria-label="Scheduled events" className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search event, place, or customer..."
                aria-label="Search schedules"
                className="h-11 bg-card pl-9"
              />
            </div>

            <Select
              value={status}
              onValueChange={(value) => {
                if (value) setStatus(value as ScheduleStatusFilter);
              }}
            >
              <SelectTrigger
                aria-label="Filter schedules by status"
                className="h-11 min-w-40 bg-card"
              >
                <SelectValue>{selectedStatusLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Type Filter Pills + Active Date Chip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Schedule type filter"
            >
              {TYPE_FILTER_TABS.map((tab) => {
                const active = eventType === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEventType(tab.value)}
                    className={cn(
                      "min-h-9 rounded-full border px-3.5 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {selectedDate ? (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/15"
              >
                <span>{formatScheduleDateLabel(selectedDate)}</span>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Schedule Agenda List */}
          {schedulesQuery.isError ? (
            <ErrorState
              message={
                schedulesQuery.error instanceof Error
                  ? schedulesQuery.error.message
                  : "Unable to load schedules."
              }
              onRetry={() => schedulesQuery.refetch()}
            />
          ) : schedulesQuery.isLoading ? (
            <div aria-busy="true" className="space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Skeleton className="size-10 rounded-lg" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-56" />
                        <Skeleton className="h-3.5 w-40" />
                        <Skeleton className="h-3.5 w-72" />
                      </div>
                    </div>
                    <Skeleton className="h-9 w-24 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-border bg-card">
              <EmptyState
                title={
                  selectedDate
                    ? `No schedules on ${formatScheduleDateLabel(selectedDate)}`
                    : "No schedules match your filters"
                }
                description="Add a delivery slot, pop-up booth, or baking prep event so the team gets automatic reminders."
                icon={<CalendarDays className="size-4" />}
                action={
                  canManage ? (
                    <Button
                      type="button"
                      onClick={openCreateDialog}
                      className="bg-primary text-primary-foreground hover:bg-primary-hover"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Add Schedule
                    </Button>
                  ) : null
                }
              />
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((schedule) => {
                const Icon = EVENT_TYPE_ICONS[schedule.eventType];
                const typeMeta = SCHEDULE_EVENT_TYPE_META[schedule.eventType];
                const urgencyInfo =
                  schedule.status === "upcoming"
                    ? classifyScheduleUrgency(schedule.scheduledDate, todayDate)
                    : null;

                return (
                  <li
                    key={schedule.id}
                    className={cn(
                      "rounded-xl border border-border bg-card p-4 transition-colors",
                      schedule.status === "completed" && "opacity-75",
                    )}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <span
                          className={cn(
                            "flex size-10 shrink-0 items-center justify-center rounded-lg border",
                            typeMeta.badgeClass,
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>

                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-heading text-sm font-semibold text-foreground sm:text-base">
                              {schedule.title}
                            </h3>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                typeMeta.badgeClass,
                              )}
                            >
                              {typeMeta.label}
                            </span>

                            {schedule.eventType === "delivery" &&
                            schedule.linkedOrderId &&
                            schedule.linkedOrderReceiptNumber ? (
                              <button
                                type="button"
                                disabled={
                                  loadingReceiptId === schedule.linkedOrderId
                                }
                                onClick={() =>
                                  handleViewLinkedReceipt(
                                    schedule.linkedOrderId!,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-status-healthy/30 bg-status-healthy/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-status-healthy transition-colors hover:bg-status-healthy/15"
                              >
                                <ReceiptText className="size-3" />
                                {schedule.linkedOrderReceiptNumber}
                                {schedule.linkedOrderTotalCents !== null
                                  ? ` · ${formatMoney(schedule.linkedOrderTotalCents)}`
                                  : ""}
                              </button>
                            ) : schedule.eventType === "delivery" &&
                              schedule.orderPayload ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-accent/60 bg-accent/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
                                <ShoppingBag className="size-3 text-primary" />
                                {formatMoney(
                                  schedule.orderPayload.estimatedTotalCents,
                                )}{" "}
                                ·{" "}
                                {schedule.orderPayload.paymentMethod === "gcash"
                                  ? "GCash"
                                  : "Cash"}
                              </span>
                            ) : null}

                            {schedule.status === "completed" ? (
                              <StatusBadge status="completed" />
                            ) : schedule.status === "cancelled" ? (
                              <StatusBadge status="voided" label="Cancelled" />
                            ) : urgencyInfo &&
                              (urgencyInfo.urgency === "overdue" ||
                                urgencyInfo.urgency === "today" ||
                                urgencyInfo.urgency === "tomorrow") ? (
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold",
                                  urgencyInfo.urgency === "overdue"
                                    ? "bg-status-out/12 text-status-out"
                                    : urgencyInfo.urgency === "today"
                                      ? "bg-primary/12 text-primary"
                                      : "bg-status-low/12 text-status-low",
                                )}
                              >
                                {urgencyInfo.label}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 font-mono font-medium text-foreground/85 tabular-nums">
                              <Clock
                                className="size-3.5 text-muted-foreground"
                                aria-hidden="true"
                              />
                              {formatScheduleDateLabel(schedule.scheduledDate)}{" "}
                              · {formatTimeRange(schedule.startTime, schedule.endTime)}
                            </span>

                            {schedule.location ? (
                              <span className="inline-flex items-center gap-1.5">
                                <MapPin
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {schedule.location}
                                </span>
                              </span>
                            ) : null}

                            {schedule.contactName ? (
                              <span className="inline-flex items-center gap-1.5">
                                <User
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{schedule.contactName}</span>
                              </span>
                            ) : null}
                          </div>

                          {schedule.eventType === "delivery" &&
                          schedule.orderPayload ? (
                            <p className="text-xs font-medium text-foreground/85">
                              {[
                                ...schedule.orderPayload.boxes.map(
                                  (b) => `${b.quantity}× ${b.boxName}`,
                                ),
                                ...schedule.orderPayload.items.map(
                                  (i) => `${i.quantity}× ${i.productName}`,
                                ),
                              ].join(", ")}
                            </p>
                          ) : null}

                          {schedule.notes ? (
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {schedule.notes}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {canManage ? (
                        <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={statusMutation.isPending}
                            onClick={() => setTogglingSchedule(schedule)}
                            aria-label={
                              schedule.status === "completed"
                                ? `Reopen ${schedule.title}`
                                : `Mark ${schedule.title} as done`
                            }
                            title={
                              schedule.status === "completed"
                                ? "Move back to upcoming"
                                : "Mark as done"
                            }
                            className={
                              schedule.status === "completed"
                                ? "text-muted-foreground hover:text-foreground"
                                : "text-muted-foreground hover:bg-status-healthy/10 hover:text-status-healthy"
                            }
                          >
                            {schedule.status === "completed" ? (
                              <RotateCcw
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <CheckCircle2
                                className="size-4"
                                aria-hidden="true"
                              />
                            )}
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditDialog(schedule)}
                            aria-label={`Edit ${schedule.title}`}
                            title="Edit schedule"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeletingSchedule(schedule)}
                            aria-label={`Remove ${schedule.title}`}
                            title="Remove schedule"
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <ScheduleFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        schedule={editingSchedule}
        defaultDate={selectedDate || todayDate}
      />

      <ConfirmDialog
        open={togglingSchedule !== null}
        onOpenChange={(open) => {
          if (!open) setTogglingSchedule(null);
        }}
        title={
          togglingSchedule?.status === "completed"
            ? "Move back to upcoming?"
            : togglingSchedule?.eventType === "delivery" &&
                togglingSchedule.orderPayload &&
                !togglingSchedule.linkedOrderId
              ? "Mark as delivered?"
              : "Mark this schedule as done?"
        }
        description={
          togglingSchedule?.status === "completed"
            ? `"${togglingSchedule?.title ?? "This event"}" will be active again in your upcoming schedule and reminders.${
                togglingSchedule?.linkedOrderReceiptNumber
                  ? ` The recorded sale (${togglingSchedule.linkedOrderReceiptNumber}) stays in Order History.`
                  : ""
              }`
            : togglingSchedule?.eventType === "delivery" &&
                togglingSchedule.orderPayload &&
                !togglingSchedule.linkedOrderId
              ? `"${togglingSchedule.title}" will update your stock and add ${formatMoney(togglingSchedule.orderPayload.estimatedTotalCents)} (${
                  togglingSchedule.orderPayload.paymentMethod === "gcash"
                    ? "GCash"
                    : "Cash"
                }) to your sales.`
              : `"${togglingSchedule?.title ?? "This event"}" will be moved to Completed and cleared from upcoming reminders.`
        }
        confirmLabel={
          togglingSchedule?.status === "completed"
            ? "Reopen"
            : togglingSchedule?.eventType === "delivery" &&
                togglingSchedule.orderPayload &&
                !togglingSchedule.linkedOrderId
              ? "Mark Delivered"
              : "Mark as Done"
        }
        icon={
          togglingSchedule?.status === "completed" ? RotateCcw : CheckCircle2
        }
        isPending={statusMutation.isPending}
        onConfirm={handleConfirmToggleComplete}
      />

      <ReceiptDialog
        receipt={activeReceipt}
        mode="history"
        onClose={() => setActiveReceipt(null)}
      />

      <ConfirmDialog
        open={deletingSchedule !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingSchedule(null);
        }}
        title="Remove this schedule?"
        description={`"${deletingSchedule?.title ?? "This event"}" will be removed from your calendar and upcoming reminders.`}
        confirmLabel="Remove Schedule"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </AnimatedContent>
  );
}
