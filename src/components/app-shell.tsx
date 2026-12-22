"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  LayoutDashboard,
  Library,
  CalendarDays,
  Clock,
  Folder,
  Tv,
  Tag,
  BarChart3,
  Settings,
  User,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
} from "lucide-react";
import { useAuth } from "./auth-provider";
import { logOut, authFetch } from "@/src/lib/supabase";
import { useLitaskStore } from "@/src/lib/store";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/library", label: "My Library", icon: Library },
  { href: "/schedule", label: "Learning Schedule", icon: CalendarDays },
  { href: "/watch-later", label: "Watch Later", icon: Clock },
  { href: "/categories", label: "Categories", icon: Folder },
  { href: "/channels", label: "Channels", icon: Tv },
  { href: "/tags", label: "Tags", icon: Tag },
  { href: "/statistics", label: "Statistics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const sidebarCollapsed = useLitaskStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useLitaskStore((s) => s.setSidebarCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const toggleSidebar = async () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      await authFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({ sidebarCollapsed: next }),
      });
    } catch {
      // Preference already updated locally in Zustand
    }
  };

  const handleSignOut = async () => {
    await logOut();
    router.replace("/login");
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#0D1117] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#919EAD]">
          <div className="h-4 w-4 rounded-full border-2 border-[#36C98F] border-t-transparent animate-spin" />
          <span>Loading Litask...</span>
        </div>
      </div>
    );
  }

  const isRouteActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavLink = (
    item: {
      href: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    },
    collapsed: boolean,
    onSelect?: () => void,
  ) => {
    const Icon = item.icon;
    const active = isRouteActive(item.href);
    const linkEl = (
      <Link
        key={item.href}
        href={item.href}
        onClick={onSelect}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-md text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]",
          collapsed ? "h-10 w-10 justify-center mx-auto" : "h-9 px-3",
          active
            ? "bg-[#1C2530] text-[#E6EDF3] font-medium"
            : "text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#151B23]",
        )}
      >
        <Icon className={cn("h-4 w-4 shrink-0", active && "text-[#36C98F]")} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );

    if (collapsed) {
      return (
        <Tooltip.Root key={item.href} delayDuration={150}>
          <Tooltip.Trigger asChild>{linkEl}</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="right"
              sideOffset={10}
              className="z-50 rounded-md border border-[#2A3441] bg-[#1C2530] px-2.5 py-1 text-xs font-medium text-[#E6EDF3]"
            >
              {item.label}
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      );
    }

    return linkEl;
  };

  return (
    <Tooltip.Provider>
      <div className="min-h-screen bg-[#0D1117] text-[#E6EDF3] flex flex-col lg:flex-row">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={cn(
            "hidden lg:flex flex-col border-r border-[#2A3441] bg-[#0D1117] shrink-0 sticky top-0 h-screen transition-[width] duration-200",
            sidebarCollapsed ? "w-[68px]" : "w-[248px]",
          )}
        >
          <div
            className={cn(
              "h-14 flex items-center border-b border-[#2A3441] shrink-0",
              sidebarCollapsed ? "justify-center px-2" : "justify-between px-4",
            )}
          >
            {!sidebarCollapsed && (
              <Link
                href="/dashboard"
                className="flex items-center gap-2 text-[#E6EDF3] font-display font-semibold tracking-tight text-base whitespace-nowrap shrink-0"
              >
                <span className="h-6 w-6 rounded bg-[#36C98F]/15 text-[#36C98F] flex items-center justify-center">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>
                Litask
              </Link>
            )}
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              className="h-8 w-8 rounded-md flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav
            aria-label="Main navigation"
            className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1"
          >
            {NAV_ITEMS.map((item) => renderNavLink(item, sidebarCollapsed))}
          </nav>

          <div className="border-t border-[#2A3441] p-2.5 space-y-1 shrink-0">
            {renderNavLink(
              { href: "/profile", label: "Profile", icon: User },
              sidebarCollapsed,
            )}
            {sidebarCollapsed ? (
              <Tooltip.Root delayDuration={150}>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    aria-label="Log out"
                    className="h-10 w-10 mx-auto flex items-center justify-center rounded-md text-[#919EAD] hover:text-[#F06C75] hover:bg-[#F06C75]/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    side="right"
                    sideOffset={10}
                    className="z-50 rounded-md border border-[#2A3441] bg-[#1C2530] px-2.5 py-1 text-xs font-medium text-[#E6EDF3]"
                  >
                    Log out
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full h-9 px-3 flex items-center gap-3 rounded-md text-sm text-[#919EAD] hover:text-[#F06C75] hover:bg-[#F06C75]/10 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Log out</span>
              </button>
            )}
          </div>
        </aside>

        {/* Tablet & Mobile Top Bar (<= 56px, well within 15% cap) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between px-4 border-b border-[#2A3441] bg-[#0D1117]/95 backdrop-blur">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-[#E6EDF3] font-display font-semibold tracking-tight text-base whitespace-nowrap shrink-0"
          >
            <span className="h-6 w-6 rounded bg-[#36C98F]/15 text-[#36C98F] flex items-center justify-center">
              <Play className="h-3.5 w-3.5 fill-current" />
            </span>
            Litask
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="h-10 w-10 rounded-md flex items-center justify-center text-[#E6EDF3] hover:bg-[#1C2530] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Mobile/Tablet Navigation Drawer (Preserves underlying page state & playback!) */}
        <div
          aria-hidden={!drawerOpen}
          className={cn(
            "lg:hidden fixed inset-0 z-50 transition-opacity duration-200",
            drawerOpen
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none",
          )}
        >
          <div
            className="absolute inset-0 bg-black/65"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation drawer"
            className={cn(
              "absolute left-0 top-0 bottom-0 w-[264px] max-w-[82vw] bg-[#0D1117] border-r border-[#2A3441] flex flex-col transition-transform duration-200",
              drawerOpen ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <div className="h-14 flex items-center justify-between px-4 border-b border-[#2A3441] shrink-0">
              <span className="flex items-center gap-2 font-display font-semibold text-base text-[#E6EDF3]">
                <span className="h-6 w-6 rounded bg-[#36C98F]/15 text-[#36C98F] flex items-center justify-center">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>
                Litask
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="h-9 w-9 rounded-md flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav
              aria-label="Mobile navigation"
              className="flex-1 overflow-y-auto py-3 px-3 space-y-1"
            >
              {NAV_ITEMS.map((item) =>
                renderNavLink(item, false, () => setDrawerOpen(false)),
              )}
            </nav>
            <div className="border-t border-[#2A3441] p-3 space-y-1 shrink-0">
              {renderNavLink(
                { href: "/profile", label: "Profile", icon: User },
                false,
                () => setDrawerOpen(false),
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full h-10 px-3 flex items-center gap-3 rounded-md text-sm text-[#919EAD] hover:text-[#F06C75] hover:bg-[#F06C75]/10 cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Log out</span>
              </button>
            </div>
          </aside>
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 bg-[#0D1117]">
          <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {children}
          </div>
        </main>
      </div>
    </Tooltip.Provider>
  );
}
