"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AnimatedSidebarItem {
  id: string;
  href: string;
  label: string;
  icon: React.ReactNode;
  badgeDot?: boolean;
  badgeTitle?: string;
}

interface AnimatedSidebarProps {
  brandHref: string;
  brandIcon: React.ReactNode;
  brandName: string;
  items: AnimatedSidebarItem[];
  activeId: string;
  contentKey: string;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  renderFooter?: (open: boolean) => React.ReactNode;
  children: React.ReactNode;
}

const ROW = 44;

/**
 * Animated collapsible sidebar adapted from 21st.dev (@sarmaasis/animated-sidebar)
 * to SUPTIX's dark obsidian + neon orange (#FF5A00) design tokens.
 */
export function AnimatedSidebar({
  brandHref,
  brandIcon,
  brandName,
  items,
  activeId,
  contentKey,
  headerLeft,
  headerRight,
  renderFooter,
  children,
}: AnimatedSidebarProps) {
  const [open, setOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeIndex = items.findIndex((item) => item.id === activeId);
  const hasActiveMatch = activeIndex >= 0;

  function renderNavBody(isExpanded: boolean, onNavigate?: () => void) {
    return (
      <>
        {/* Brand Row */}
        <div className="flex h-12 items-center justify-between px-2">
          <Link
            href={brandHref}
            onClick={onNavigate}
            aria-label={brandName}
            className="flex items-center gap-3 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[12px]"
          >
            <span className="shrink-0">{brandIcon}</span>
            <span
              className={cn(
                "whitespace-nowrap text-sm font-semibold tracking-wider text-foreground transition-opacity duration-200",
                isExpanded
                  ? "opacity-100 delay-100"
                  : "pointer-events-none opacity-0"
              )}
            >
              {brandName}
            </span>
          </Link>

          {onNavigate && (
            <button
              type="button"
              aria-label="Cerrar menú lateral"
              onClick={onNavigate}
              className="lg:hidden rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation List with Gliding Highlight */}
        <ul className="relative mt-4 flex-1">
          {hasActiveMatch && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 rounded-[12px] bg-primary/16 shadow-[0_0_20px_rgba(255,90,0,0.14)] ring-1 ring-primary/45 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                height: ROW - 4,
                transform: `translateY(${activeIndex * ROW + 2}px)`,
              }}
            />
          )}

          {items.map((item) => {
            const isActive = item.id === activeId;
            return (
              <li key={item.id} style={{ height: ROW }}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  title={isExpanded ? undefined : item.label}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex h-full w-full items-center gap-3 overflow-hidden rounded-[12px] px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "relative flex size-[20px] shrink-0 items-center justify-center transition-colors",
                      isActive ? "text-primary" : "text-muted-foreground"
                    )}
                    aria-hidden="true"
                  >
                    {item.icon}
                    {item.badgeDot && !isExpanded && (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" />
                    )}
                  </span>

                  <span
                    className={cn(
                      "flex flex-1 items-center justify-between gap-2 whitespace-nowrap transition-opacity duration-200",
                      isExpanded
                        ? "opacity-100 delay-100"
                        : "pointer-events-none opacity-0"
                    )}
                  >
                    <span>{item.label}</span>
                    {item.badgeDot && (
                      <span
                        title={item.badgeTitle}
                        className="h-2 w-2 shrink-0 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]"
                      />
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Custom Footer (User Card / Sign Out) */}
        {renderFooter && <div className="mt-3">{renderFooter(isExpanded)}</div>}
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Animated Collapsible Sidebar */}
      <nav
        aria-label="Navegación principal"
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-card/75 p-2.5 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:flex",
          open ? "w-64" : "w-[68px]"
        )}
      >
        {renderNavBody(open)}

        {/* Collapse / Expand Toggle */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? "Colapsar barra lateral" : "Expandir barra lateral"}
          title={open ? "Colapsar barra lateral" : "Expandir barra lateral"}
          className="mt-2 flex h-10 items-center gap-3 overflow-hidden rounded-[12px] px-3 text-sm text-muted-foreground outline-none transition-colors hover:bg-white/[0.05] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <ChevronLeft
            className={cn(
              "size-[18px] shrink-0 transition-transform duration-300",
              !open && "rotate-180"
            )}
            aria-hidden="true"
          />
          <span
            className={cn(
              "whitespace-nowrap transition-opacity duration-200",
              open ? "opacity-100 delay-100" : "pointer-events-none opacity-0"
            )}
          >
            Colapsar
          </span>
        </button>
      </nav>

      {/* Mobile Overlay Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <nav
            aria-label="Navegación móvil"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card p-3"
          >
            {renderNavBody(true, () => setMobileOpen(false))}
          </nav>
        </div>
      )}

      {/* Main Content Area with Soft Slide Swap */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-subtle sticky top-0 z-30 flex h-15 items-center justify-between border-b border-border px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Abrir menú de navegación"
              onClick={() => setMobileOpen(true)}
              className="rounded-[10px] p-2 text-foreground hover:bg-white/8 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            {headerLeft}
          </div>

          {headerRight && (
            <div className="flex items-center gap-2.5">{headerRight}</div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <div
            key={contentKey}
            className="[animation:sbin_320ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:[animation:none]"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
