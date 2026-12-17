"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { AuthUser } from "@/features/auth/types";
import {
  getAccessibleNavItems,
  type NavIconName,
  type NavItem,
} from "@/lib/navigation";
import { PERMISSIONS, hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { LowStockIndicator } from "./low-stock-indicator";

const NAV_ICONS: Record<NavIconName, typeof Store> = {
  store: Store,
  package: Package,
  "layout-dashboard": LayoutDashboard,
  "receipt-text": ReceiptText,
  users: Users,
  "shield-check": ShieldCheck,
  "clipboard-list": ClipboardList,
};

const GROUP_LABELS: Record<NavItem["group"], string> = {
  operations: "Counter Operations",
  insights: "Insights",
  administration: "Administration",
};

interface AppShellProps {
  user: AuthUser;
  children: ReactNode;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SidebarNav({
  items,
  pathname,
  onNavigate,
}: {
  items: readonly NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  const groups: NavItem["group"][] = [
    "operations",
    "insights",
    "administration",
  ];

  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-5 px-3 py-4">
      {groups.map((groupKey) => {
        const groupItems = items.filter((item) => item.group === groupKey);
        if (groupItems.length === 0) return null;

        return (
          <div key={groupKey} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {GROUP_LABELS[groupKey]}
            </p>
            <ul className="space-y-1">
              {groupItems.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function BrandMark() {
  return (
    <div className="flex items-center gap-3 px-4 py-4">
      <Image
        src="/images/lovecee-logo.png"
        alt="Love Cee logo"
        width={38}
        height={38}
        priority
        className="size-9.5 shrink-0 rounded-full object-contain"
      />
      <div className="min-w-0 leading-tight">
        <p className="font-heading text-lg font-semibold tracking-tight text-foreground">
          Love Cee
        </p>
        <p className="text-[11px] font-medium text-muted-foreground">
          POS &amp; Inventory
        </p>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const navItems = getAccessibleNavItems(user.permissions);
  const canViewStockAlerts = hasPermission(
    user.permissions,
    PERMISSIONS.PRODUCTS_VIEW,
  );

  async function handleLogout() {
    if (isSigningOut) return;
    setIsSigningOut(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Unable to sign out cleanly");
      }

      queryClient.clear();
      toast.success("Signed out of Love Cee");
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Sign out failed. Please try again.");
      setIsSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <BrandMark />
        <div className="mx-3 border-t border-sidebar-border" />
        <SidebarNav items={navItems} pathname={pathname} />
        <div className="border-t border-sidebar-border px-4 py-3">
          <p className="truncate text-xs font-medium text-foreground">
            {user.fullName}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {user.role.displayName}
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            {/* Mobile / Tablet Navigation Drawer */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon-lg"
                    className="h-11 w-11 bg-card lg:hidden"
                    aria-label="Open navigation menu"
                  />
                }
              >
                <Menu className="size-5" aria-hidden="true" />
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-72 bg-sidebar p-0 text-sidebar-foreground"
              >
                <SheetHeader className="border-b border-sidebar-border p-0">
                  <SheetTitle className="sr-only">
                    Love Cee Navigation
                  </SheetTitle>
                  <BrandMark />
                </SheetHeader>
                <SidebarNav
                  items={navItems}
                  pathname={pathname}
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <span className="font-heading text-lg font-semibold text-foreground lg:hidden">
              Love Cee
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LowStockIndicator enabled={canViewStockAlerts} />

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    className="h-11 gap-2.5 border-border bg-card px-2.5 text-foreground hover:bg-secondary"
                    aria-label="Staff account menu"
                  />
                }
              >
                <Avatar className="size-7">
                  <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                    {getInitials(user.fullName)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-36 truncate text-sm font-medium sm:inline">
                  {user.fullName}
                </span>
                <Badge className="hidden bg-accent text-[11px] font-medium text-accent-foreground hover:bg-accent md:inline-flex">
                  {user.role.displayName}
                </Badge>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-0.5 py-0.5">
                      <p className="text-sm font-medium text-foreground">
                        {user.fullName}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        @{user.username}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={isSigningOut}
                  onClick={handleLogout}
                  className="cursor-pointer py-2"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span>{isSigningOut ? "Signing out…" : "Sign out"}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
