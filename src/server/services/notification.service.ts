import "server-only";
import type {
  DailySalesDigest,
  NotificationCenterResponse,
} from "@/features/schedules/types";
import { formatUtcToShopBusinessDate } from "@/lib/date-range";
import { getServerEnv } from "@/lib/env";
import { PERMISSIONS, hasAnyPermission, hasPermission } from "@/lib/permissions";
import type { AuthActor } from "@/server/auth/session";
import { getDashboardSummary } from "@/server/services/analytics.service";
import { getLowStockSummary } from "@/server/services/inventory-alerts.service";
import { getUpcomingScheduleAlerts } from "@/server/services/schedule.service";

/**
 * Aggregates live notifications for the signed-in staff member,
 * strictly enforcing RBAC per section (schedules, low stock, daily sales digest).
 */
export async function getNotificationsForActor(
  actor: AuthActor,
): Promise<NotificationCenterResponse> {
  const canViewSchedules = hasPermission(
    actor.permissions,
    PERMISSIONS.SCHEDULES_VIEW,
  );
  const canViewStock = hasPermission(
    actor.permissions,
    PERMISSIONS.PRODUCTS_VIEW,
  );
  const canViewDigest = hasAnyPermission(actor.permissions, [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.REPORTS_VIEW,
  ]);

  const { SHOP_TIMEZONE } = getServerEnv();
  const todayDate = formatUtcToShopBusinessDate(new Date(), SHOP_TIMEZONE);

  const [upcomingEvents, lowStock, dashboardToday] = await Promise.all([
    canViewSchedules ? getUpcomingScheduleAlerts() : Promise.resolve([]),
    canViewStock ? getLowStockSummary() : Promise.resolve(null),
    canViewDigest
      ? getDashboardSummary({ from: todayDate, to: todayDate })
      : Promise.resolve(null),
  ]);

  let dailyDigest: DailySalesDigest | null = null;
  if (dashboardToday) {
    const top = dashboardToday.topProducts[0] ?? null;
    dailyDigest = {
      todayDate,
      revenueCents: dashboardToday.kpis.totalRevenueCents,
      completedOrders: dashboardToday.kpis.completedOrders,
      unitsSold: dashboardToday.kpis.totalUnitsSold,
      topProductName: top?.productName ?? null,
      topProductUnits: top?.unitsSold ?? 0,
    };
  }

  const totalBadgeCount =
    upcomingEvents.length + (lowStock?.totalAlerts ?? 0);

  return {
    permissions: {
      schedules: canViewSchedules,
      stock: canViewStock,
      digest: canViewDigest,
    },
    totalBadgeCount,
    upcomingEvents,
    lowStock,
    dailyDigest,
  };
}
