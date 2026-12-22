import type { LowStockAlertSummary } from "@/features/auth/types";
import type { ScheduleOrderPayload } from "@/server/db/schema/schedules";
import type { ScheduleEventType, ScheduleStatus } from "./schemas";

export type ScheduleUrgency =
  | "overdue"
  | "today"
  | "tomorrow"
  | "soon"
  | "later";

export interface ScheduleItem {
  id: number;
  title: string;
  eventType: ScheduleEventType;
  status: ScheduleStatus;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string | null; // HH:mm
  endTime: string | null; // HH:mm
  location: string | null;
  contactName: string | null;
  notes: string | null;
  remindBeforeHours: number;
  orderPayload: ScheduleOrderPayload | null;
  linkedOrderId: number | null;
  linkedOrderReceiptNumber: string | null;
  linkedOrderTotalCents: number | null;
  createdByName: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleSummary {
  todayDate: string;
  todayCount: number;
  next7DaysCount: number;
  deliveriesCount: number;
  boothsCount: number;
  scheduledDates: string[];
}

export interface ScheduleListResponse {
  items: ScheduleItem[];
  summary: ScheduleSummary;
}

export interface UpcomingScheduleAlert {
  id: number;
  title: string;
  eventType: ScheduleEventType;
  scheduledDate: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  contactName: string | null;
  urgency: ScheduleUrgency;
  urgencyLabel: string;
}

export interface DailySalesDigest {
  todayDate: string;
  revenueCents: number;
  completedOrders: number;
  unitsSold: number;
  topProductName: string | null;
  topProductUnits: number;
}

export interface NotificationCenterResponse {
  permissions: {
    schedules: boolean;
    stock: boolean;
    digest: boolean;
  };
  totalBadgeCount: number;
  upcomingEvents: UpcomingScheduleAlert[];
  lowStock: LowStockAlertSummary | null;
  dailyDigest: DailySalesDigest | null;
}
