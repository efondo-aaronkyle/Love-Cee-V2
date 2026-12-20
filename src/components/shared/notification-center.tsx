"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  Clock,
  Package,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Truck,
} from "lucide-react";
import { IconStack } from "@/components/reui/icon-stack";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationCenter } from "@/features/schedules/hooks/use-schedules";
import {
  SCHEDULE_EVENT_TYPE_META,
  formatScheduleDateLabel,
  formatTimeRange,
} from "@/features/schedules/lib/format";
import type { ScheduleEventType } from "@/features/schedules/schemas";
import { formatMoney } from "@/lib/money";
import {
  PERMISSIONS,
  hasAnyPermission,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";

type NotificationTab = "upcoming" | "stock" | "today";

const EVENT_ICONS: Record<ScheduleEventType, typeof Truck> = {
  delivery: Truck,
  booth: Store,
  prep: ChefHat,
  other: BellRing,
};

interface NotificationCenterProps {
  permissions: readonly PermissionKey[];
}

export function NotificationCenter({ permissions }: NotificationCenterProps) {
  const canViewSchedules = hasPermission(
    permissions,
    PERMISSIONS.SCHEDULES_VIEW,
  );
  const canViewStock = hasPermission(permissions, PERMISSIONS.PRODUCTS_VIEW);
  const canViewDigest = hasAnyPermission(permissions, [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.REPORTS_VIEW,
  ]);
  const hasAnySection = canViewSchedules || canViewStock || canViewDigest;

  const defaultTab: NotificationTab = canViewSchedules
    ? "upcoming"
    : canViewStock
      ? "stock"
      : "today";

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NotificationTab>(defaultTab);

  const { data, isLoading, isError } = useNotificationCenter(hasAnySection);

  if (!hasAnySection) {
    return null;
  }

  const upcomingEvents = data?.upcomingEvents ?? [];
  const lowStock = data?.lowStock;
  const dailyDigest = data?.dailyDigest;

  const stockAlertsCount = lowStock?.totalAlerts ?? 0;
  const upcomingCount = upcomingEvents.length;
  const totalBadgeCount = data?.totalBadgeCount ?? 0;
  const hasUrgent =
    (lowStock?.outOfStockCount ?? 0) > 0 ||
    upcomingEvents.some(
      (event) => event.urgency === "overdue" || event.urgency === "today",
    );

  const badgeText = totalBadgeCount > 99 ? "99+" : String(totalBadgeCount);

  const visibleTabs: {
    value: NotificationTab;
    label: string;
    count?: number;
  }[] = [];

  if (canViewSchedules) {
    visibleTabs.push({
      value: "upcoming",
      label: "Upcoming",
      count: upcomingCount,
    });
  }
  if (canViewStock) {
    visibleTabs.push({
      value: "stock",
      label: "Stock",
      count: stockAlertsCount,
    });
  }
  if (canViewDigest) {
    visibleTabs.push({
      value: "today",
      label: "Today",
    });
  }

  const resolvedTab = visibleTabs.some((t) => t.value === activeTab)
    ? activeTab
    : (visibleTabs[0]?.value ?? "upcoming");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            title="Notifications"
            className="relative size-9 rounded-lg text-foreground hover:bg-secondary aria-expanded:bg-secondary"
            aria-label={
              totalBadgeCount > 0
                ? `${totalBadgeCount} notifications`
                : "No urgent notifications"
            }
          />
        }
      >
        <Bell className="size-[18px]" aria-hidden="true" />
        {isLoading ? (
          <Skeleton className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full ring-2 ring-background" />
        ) : totalBadgeCount > 0 ? (
          <span
            className={
              hasUrgent
                ? "absolute -top-1 -right-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-status-out px-1 font-mono text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-background"
                : "absolute -top-1 -right-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-background"
            }
          >
            {badgeText}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-2rem)] p-0">
        <PopoverHeader className="space-y-2.5 p-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <PopoverTitle className="font-heading text-base font-semibold">
                Notifications
              </PopoverTitle>
              <PopoverDescription className="text-xs">
                Upcoming events, stock alerts, and today&apos;s snapshot.
              </PopoverDescription>
            </div>
            {totalBadgeCount > 0 ? (
              <Badge
                className={
                  hasUrgent
                    ? "bg-status-out text-white"
                    : "bg-accent text-accent-foreground"
                }
              >
                {totalBadgeCount} {totalBadgeCount === 1 ? "alert" : "alerts"}
              </Badge>
            ) : null}
          </div>

          {visibleTabs.length > 1 ? (
            <div
              className="grid gap-1 rounded-lg border border-border bg-secondary/50 p-1"
              style={{
                gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))`,
              }}
              role="tablist"
              aria-label="Notification categories"
            >
              {visibleTabs.map((tab) => {
                const active = resolvedTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.value)}
                    className={cn(
                      "inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors",
                      active
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && tab.count > 0 ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none font-semibold tabular-nums",
                          active
                            ? "bg-primary/12 text-primary"
                            : "bg-border/70 text-foreground/80",
                        )}
                      >
                        {tab.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </PopoverHeader>

        <Separator />

        <ScrollArea
          className={
            (resolvedTab === "upcoming" && upcomingCount > 3) ||
            (resolvedTab === "stock" && stockAlertsCount > 4)
              ? "h-76"
              : undefined
          }
        >
          <div className="p-2 pr-3">
            {isError ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                Unable to load notifications right now.
              </p>
            ) : isLoading ? (
              <div aria-busy="true" className="space-y-1.5 p-1.5">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-md px-2 py-2"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </div>
                ))}
              </div>
            ) : resolvedTab === "upcoming" ? (
              upcomingEvents.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <IconStack aria-hidden="true" className="h-16 w-14">
                    <CalendarClock className="size-3.5 text-status-healthy" />
                  </IconStack>
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      No upcoming reminders
                    </p>
                    <p className="max-w-56 text-xs text-muted-foreground">
                      Upcoming deliveries, booths, and prep events will appear
                      here ahead of time.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="space-y-1">
                  {upcomingEvents.map((event) => {
                    const Icon = EVENT_ICONS[event.eventType];
                    const typeMeta = SCHEDULE_EVENT_TYPE_META[event.eventType];
                    return (
                      <li key={event.id}>
                        <Link
                          href="/schedules"
                          onClick={() => setOpen(false)}
                          className="flex items-start gap-2.5 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-secondary/75"
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border",
                              typeMeta.badgeClass,
                            )}
                          >
                            <Icon className="size-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-sm font-medium text-foreground">
                                {event.title}
                              </p>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold",
                                  event.urgency === "overdue"
                                    ? "bg-status-out/12 text-status-out"
                                    : event.urgency === "today"
                                      ? "bg-primary/12 text-primary"
                                      : "bg-status-low/12 text-status-low",
                                )}
                              >
                                {event.urgencyLabel}
                              </span>
                            </div>
                            <p className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                              <Clock className="size-3" aria-hidden="true" />
                              {formatScheduleDateLabel(event.scheduledDate)} ·{" "}
                              {formatTimeRange(event.startTime, event.endTime)}
                            </p>
                            {event.location ? (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {event.location}
                              </p>
                            ) : null}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : resolvedTab === "stock" ? (
              stockAlertsCount === 0 ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <IconStack aria-hidden="true" className="h-16 w-14">
                    <CheckCircle2 className="size-3.5 text-status-healthy" />
                  </IconStack>
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      All items stocked
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Every active item has enough stock.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="space-y-1">
                  {lowStock?.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-md px-2.5 py-2 transition-colors hover:bg-secondary/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {item.sku} · {item.categoryName}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span
                          className={
                            item.status === "out_of_stock"
                              ? "font-mono text-xs font-semibold text-status-out tabular-nums"
                              : "font-mono text-xs font-semibold text-status-low tabular-nums"
                          }
                        >
                          {item.stockQuantity} / {item.lowStockThreshold}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          {item.status === "out_of_stock"
                            ? "Out of stock"
                            : "Low"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              /* Today's Automated Sales Snapshot */
              <div className="space-y-2.5 p-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <TrendingUp
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    Today&apos;s Summary
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {dailyDigest
                      ? formatScheduleDateLabel(dailyDigest.todayDate)
                      : "Today"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-border bg-secondary/35 p-2.5">
                    <p className="text-[11px] text-muted-foreground">
                      Today&apos;s Sales
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                      {formatMoney(dailyDigest?.revenueCents ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/35 p-2.5">
                    <p className="text-[11px] text-muted-foreground">
                      Completed Orders
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                      {dailyDigest?.completedOrders ?? 0}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border border-border bg-background/70 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <ShoppingBag className="size-3.5" aria-hidden="true" />
                      Items Sold Today
                    </span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {dailyDigest?.unitsSold ?? 0} pcs
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      Top Seller
                    </span>
                    <span className="truncate font-medium text-foreground">
                      {dailyDigest?.topProductName
                        ? `${dailyDigest.topProductName} (${dailyDigest.topProductUnits})`
                        : "No sales yet"}
                    </span>
                  </div>

                  {canViewStock ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Package className="size-3.5" aria-hidden="true" />
                        Restock Needed
                      </span>
                      <span
                        className={cn(
                          "font-mono font-semibold tabular-nums",
                          stockAlertsCount > 0
                            ? "text-status-out"
                            : "text-status-healthy",
                        )}
                      >
                        {stockAlertsCount === 0
                          ? "All stocked"
                          : `${stockAlertsCount} ${stockAlertsCount === 1 ? "item" : "items"}`}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
