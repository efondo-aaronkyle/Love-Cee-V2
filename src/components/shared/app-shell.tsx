"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronsUpDown,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptText,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { trackPageViewByPath } from "@/features/audit-logs/lib/track-view";
import type { AuthUser } from "@/features/auth/types";
import {
  getAccessibleNavItems,
  getDefaultRouteForPermissions,
  type NavIconName,
  type NavItem,
} from "@/lib/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { NotificationCenter } from "./notification-center";

const NAV_ICONS: Record<NavIconName, typeof Store> = {
  store: Store,
  package: Package,
  "calendar-days": CalendarDays,
  "layout-dashboard": LayoutDashboard,
  wallet: Wallet,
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

const GROUP_ORDER: readonly NavItem["group"][] = [
  "insights",
  "operations",
  "administration",
];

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

function SidebarBrandHeader({ homeHref }: { homeHref: string }) {
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          tooltip="Love Cee — POS & Inventory"
          render={
            <Link
              href={homeHref}
              onClick={() => {
                if (isMobile) setOpenMobile(false);
              }}
            />
          }
          className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <Image
            src="/images/lovecee-logo.png"
            alt="Love Cee logo"
            width={32}
            height={32}
            priority
            className="size-8 shrink-0 rounded-full bg-sidebar-primary object-contain ring-1 ring-sidebar-foreground/20"
          />
          <span className="grid min-w-0 flex-1 text-left leading-tight">
            <span className="truncate font-heading text-base font-semibold tracking-tight text-sidebar-foreground">
              Love Cee
            </span>
            <span className="truncate text-[11px] font-medium text-sidebar-foreground/75">
              POS &amp; Inventory
            </span>
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function SidebarNavigation({
  items,
  pathname,
}: {
  items: readonly NavItem[];
  pathname: string;
}) {
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarContent
      role="navigation"
      aria-label="Main navigation"
      className="gap-1 py-1 group-data-[collapsible=icon]:gap-0.5"
    >
      {GROUP_ORDER.map((groupKey) => {
        const groupItems = items.filter((item) => item.group === groupKey);
        if (groupItems.length === 0) return null;

        return (
          <SidebarGroup
            key={groupKey}
            className="py-1.5 group-data-[collapsible=icon]:py-0.5"
          >
            <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-sidebar-foreground/70 uppercase">
              {GROUP_LABELS[groupKey]}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {groupItems.map((item) => {
                  const Icon = NAV_ICONS[item.icon];
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={item.title}
                        render={
                          <Link
                            href={item.href}
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => {
                              if (isMobile) setOpenMobile(false);
                            }}
                          />
                        }
                        className="h-10 gap-2.5 rounded-lg px-2.5 text-sm font-medium text-sidebar-foreground/90 transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:shadow-xs data-active:hover:bg-sidebar-primary/95 data-active:hover:text-sidebar-primary-foreground"
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        );
      })}
    </SidebarContent>
  );
}

function SidebarAccountMenu({
  user,
  isSigningOut,
  onLogout,
}: {
  user: AuthUser;
  isSigningOut: boolean;
  onLogout: () => void;
}) {
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                aria-label="Staff account menu"
                title={`${user.fullName} · ${user.role.displayName}`}
                className="aria-expanded:bg-sidebar-accent aria-expanded:text-sidebar-accent-foreground"
              />
            }
          >
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                {getInitials(user.fullName)}
              </AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate text-sm font-medium text-sidebar-foreground">
                {user.fullName}
              </span>
              <span className="truncate text-xs text-sidebar-foreground/75">
                {user.role.displayName}
              </span>
            </span>
            <ChevronsUpDown
              className="ml-auto size-4 shrink-0 text-sidebar-foreground/75"
              aria-hidden="true"
            />
          </DropdownMenuTrigger>

          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align="end"
            sideOffset={8}
            className="w-60"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex items-center gap-2.5 py-0.5">
                  <Avatar className="size-8 shrink-0">
                    <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                      {getInitials(user.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {user.fullName}
                    </p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      @{user.username}
                    </p>
                  </div>
                </div>
                <div className="mt-2">
                  <Badge className="bg-accent text-[11px] font-medium text-accent-foreground hover:bg-accent">
                    {user.role.displayName}
                  </Badge>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              render={<Link href="/account" />}
              className="cursor-pointer py-2"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              <span>Account &amp; Security</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={isSigningOut}
              onClick={onLogout}
              className="cursor-pointer py-2"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>{isSigningOut ? "Signing out…" : "Sign out"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const navItems = getAccessibleNavItems(user.permissions);
  const homeHref = getDefaultRouteForPermissions(user.permissions);
  const activeNavItem = navItems.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  useEffect(() => {
    trackPageViewByPath(pathname);
    const viewport = scrollAreaRef.current?.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    );
    if (viewport) {
      viewport.scrollTo({ top: 0 });
    }
  }, [pathname]);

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
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="icon">
        <SidebarHeader>
          <SidebarBrandHeader homeHref={homeHref} />
        </SidebarHeader>

        <SidebarNavigation items={navItems} pathname={pathname} />

        <SidebarFooter>
          <SidebarAccountMenu
            user={user}
            isSigningOut={isSigningOut}
            onLogout={handleLogout}
          />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="no-print z-30 flex h-14 shrink-0 items-center justify-between gap-3 rounded-t-xl border-b border-border bg-background/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ml-1 size-9 text-foreground hover:bg-secondary" />
            <Separator
              orientation="vertical"
              className="mr-1 data-vertical:h-4 data-vertical:self-center"
            />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate font-heading text-sm font-semibold text-foreground">
                    {activeNavItem?.title ??
                      (pathname === "/account"
                        ? "Account & Security"
                        : "Workspace")}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationCenter permissions={user.permissions} />
          </div>
        </header>

        <ScrollArea ref={scrollAreaRef} className="min-h-0 flex-1">
          <div className="flex w-full flex-1 flex-col px-4 py-6 sm:px-6">
            {children}
          </div>
        </ScrollArea>
      </SidebarInset>
    </SidebarProvider>
  );
}
