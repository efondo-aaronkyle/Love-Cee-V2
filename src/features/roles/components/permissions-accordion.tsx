"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Package,
  ReceiptText,
  Search,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import type { PermissionCatalogItem } from "@/features/roles/types";
import {
  PERMISSION_INFO,
  PERMISSION_MODULE_LABELS,
  PERMISSION_MODULE_ORDER,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";

const MODULE_ICONS: Record<string, typeof Store> = {
  orders: Store,
  products: Package,
  schedules: CalendarDays,
  expenses: Wallet,
  dashboard: LayoutDashboard,
  reports: ReceiptText,
  users: Users,
  roles: ShieldCheck,
  audit_logs: ClipboardList,
};

export function groupPermissionsByModule(
  catalog: readonly PermissionCatalogItem[],
): [string, PermissionCatalogItem[]][] {
  const map = new Map<string, PermissionCatalogItem[]>();
  for (const perm of catalog) {
    const list = map.get(perm.module) ?? [];
    list.push(perm);
    map.set(perm.module, list);
  }
  const orderIndex = (mod: string) => {
    const idx = (PERMISSION_MODULE_ORDER as readonly string[]).indexOf(mod);
    return idx === -1 ? 999 : idx;
  };
  return Array.from(map.entries()).sort(
    ([a], [b]) => orderIndex(a) - orderIndex(b),
  );
}

interface PermissionsAccordionProps {
  groupedPermissions: readonly [string, PermissionCatalogItem[]][];
  selected: ReadonlySet<PermissionKey>;
  onTogglePermission: (key: PermissionKey, checked: boolean) => void;
  onToggleModuleAll: (
    perms: readonly PermissionCatalogItem[],
    checked: boolean,
  ) => void;
  disabled?: boolean;
  canGrantPermission?: (key: PermissionKey) => boolean;
  compact?: boolean;
  scrollAreaClassName?: string;
}

export function PermissionsAccordion({
  groupedPermissions,
  selected,
  onTogglePermission,
  onToggleModuleAll,
  disabled = false,
  canGrantPermission = () => true,
  compact = false,
  scrollAreaClassName,
}: PermissionsAccordionProps) {
  const [search, setSearch] = useState("");
  const [expandedModules, setExpandedModules] = useState<string[]>([]);

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return groupedPermissions;

    return groupedPermissions
      .map(([moduleKey, perms]) => {
        const moduleLabel = (
          PERMISSION_MODULE_LABELS[moduleKey] ?? moduleKey
        ).toLowerCase();
        if (moduleLabel.includes(query)) {
          return [moduleKey, perms] as [string, PermissionCatalogItem[]];
        }
        const matchingPerms = perms.filter((perm) => {
          const info = PERMISSION_INFO[perm.key];
          const label = (info?.label ?? perm.key).toLowerCase();
          const desc = (info?.description ?? perm.description).toLowerCase();
          return (
            label.includes(query) ||
            desc.includes(query) ||
            perm.key.toLowerCase().includes(query)
          );
        });
        return [moduleKey, matchingPerms] as [string, PermissionCatalogItem[]];
      })
      .filter(([, perms]) => perms.length > 0);
  }, [groupedPermissions, search]);

  const isSearching = search.trim().length > 0;
  const effectiveOpenModules = isSearching
    ? filteredGroups.map(([moduleKey]) => moduleKey)
    : expandedModules;

  const allExpanded =
    filteredGroups.length > 0 &&
    filteredGroups.every(([key]) => effectiveOpenModules.includes(key));

  const accordionList =
    filteredGroups.length === 0 ? (
      <div className="rounded-lg border border-border bg-background/60 px-4 py-8 text-center text-sm text-muted-foreground">
        No permissions match &ldquo;{search.trim()}&rdquo;.
      </div>
    ) : (
      <Accordion
        multiple
        value={effectiveOpenModules}
        onValueChange={(nextValue) => {
          if (!isSearching) {
            setExpandedModules(nextValue as string[]);
          }
        }}
        className={compact ? "gap-2" : "gap-2.5"}
      >
        {filteredGroups.map(([moduleKey, perms]) => {
          const Icon = MODULE_ICONS[moduleKey] ?? ShieldCheck;
          const moduleLabel = PERMISSION_MODULE_LABELS[moduleKey] ?? moduleKey;
          const enabledCount = perms.filter((p) => selected.has(p.key)).length;
          const grantablePerms = perms.filter((p) => canGrantPermission(p.key));
          const allEnabled = perms.length > 0 && enabledCount === perms.length;
          const canToggleModule = !disabled && grantablePerms.length > 0;

          return (
            <AccordionItem
              key={moduleKey}
              value={moduleKey}
              className="overflow-hidden rounded-lg border border-border bg-background/70 not-last:border-b"
            >
              <AccordionTrigger
                className={cn(
                  "hover:bg-secondary/35",
                  compact ? "px-3 py-2.5" : "px-3.5 py-3",
                )}
                action={
                  <div
                    className={cn(
                      "flex items-center gap-2",
                      compact ? "pr-3" : "pr-3.5",
                    )}
                  >
                    {!compact ? (
                      <span className="hidden text-xs text-muted-foreground sm:inline">
                        Allow all
                      </span>
                    ) : null}
                    <Switch
                      checked={allEnabled}
                      disabled={!canToggleModule}
                      onCheckedChange={(checked) =>
                        onToggleModuleAll(perms, checked)
                      }
                      aria-label={`Allow all ${moduleLabel} permissions`}
                    />
                  </div>
                }
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center rounded-md bg-secondary text-foreground",
                      compact ? "size-7" : "size-8",
                    )}
                  >
                    <Icon
                      className={compact ? "size-3.5" : "size-4"}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-foreground">
                      {moduleLabel}
                    </span>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "font-mono text-[11px] font-medium tabular-nums",
                        enabledCount === perms.length
                          ? "bg-accent/30 text-foreground"
                          : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {enabledCount} / {perms.length}
                      {compact ? "" : " enabled"}
                    </Badge>
                  </div>
                </div>
              </AccordionTrigger>

              <AccordionContent className="p-0">
                <ul className="divide-y divide-border/60 border-t border-border bg-card/60">
                  {perms.map((perm) => {
                    const isGranted = selected.has(perm.key);
                    const cannotGrant = !canGrantPermission(perm.key);
                    const info = PERMISSION_INFO[perm.key];

                    return (
                      <li
                        key={perm.key}
                        className={cn(
                          "flex items-center justify-between gap-3 py-2.5",
                          compact ? "pr-3 pl-12" : "pr-4 pl-14",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {info?.label ?? perm.key}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {info?.description ?? perm.description}
                          </p>
                        </div>
                        <Switch
                          checked={isGranted}
                          disabled={disabled || cannotGrant}
                          onCheckedChange={(checked) =>
                            onTogglePermission(perm.key, checked)
                          }
                          aria-label={`Toggle ${info?.label ?? perm.key}`}
                        />
                      </li>
                    );
                  })}
                </ul>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          className={cn("relative flex-1", compact ? "w-full" : "sm:max-w-xs")}
        >
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search permissions..."
            aria-label="Search permissions"
            className={cn(
              "bg-background pl-9 text-sm",
              compact ? "h-9" : "h-10",
            )}
          />
        </div>

        {!isSearching && filteredGroups.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setExpandedModules(
                allExpanded ? [] : filteredGroups.map(([key]) => key),
              )
            }
            className="h-9 shrink-0 self-start px-2.5 text-xs text-muted-foreground hover:text-foreground sm:self-auto"
          >
            {allExpanded ? "Collapse all" : "Expand all"}
          </Button>
        ) : null}
      </div>

      {scrollAreaClassName ? (
        <ScrollArea
          className={cn(
            "rounded-lg border border-border bg-card/40",
            scrollAreaClassName,
          )}
        >
          <div className="p-2 pr-3">{accordionList}</div>
        </ScrollArea>
      ) : (
        accordionList
      )}
    </div>
  );
}
