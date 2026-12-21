"use client";

import type {
  AuditableEntityType,
  AuditablePage,
  RecordViewEventInput,
} from "@/features/audit-logs/schemas";

const PATH_TO_PAGE: Record<string, AuditablePage> = {
  "/pos": "pos",
  "/inventory": "inventory",
  "/schedules": "schedules",
  "/expenses": "expenses",
  "/dashboard": "dashboard",
  "/reports": "reports",
  "/users": "users",
  "/roles": "roles",
  "/audit-logs": "audit-logs",
};

function sendViewEvent(payload: RecordViewEventInput): void {
  void fetch("/api/audit-logs/views", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Non-blocking audit telemetry must never disrupt counter workflows.
  });
}

export function trackPageViewByPath(pathname: string): void {
  const matchedEntry = Object.entries(PATH_TO_PAGE).find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!matchedEntry) return;
  sendViewEvent({ kind: "page", page: matchedEntry[1] });
}

export function trackEntityView(
  entityType: AuditableEntityType,
  entityId: number,
): void {
  if (!Number.isSafeInteger(entityId) || entityId <= 0) return;
  sendViewEvent({ kind: "entity", entityType, entityId });
}
