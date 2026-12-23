"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";
import { ROLE_META } from "@/lib/constants";
import { APP_NAME, APP_RELEASE_TAG } from "@/lib/version";
import type { AppRole, NotificationRow } from "@/types/database.types";
import {
  AnimatedSidebar,
  type AnimatedSidebarItem,
} from "@/components/ui/animated-sidebar";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { NotificationBell } from "@/components/ui/notification-bell";
import { SuptixLogo } from "@/components/ui/SuptixLogo";

interface NavigationDrawerProps {
  user: {
    id: string;
    fullName: string;
    email: string;
    role: AppRole;
    teamName: string | null;
    hasVerifiedTotp: boolean;
    shouldEnrollMfa: boolean;
  };
  initialNotifications: NotificationRow[];
  children: React.ReactNode;
}

interface RoleNavItem extends AnimatedSidebarItem {
  roles: readonly AppRole[];
}

export function NavigationDrawer({
  user,
  initialNotifications,
  children,
}: NavigationDrawerProps) {
  const pathname = usePathname();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const roleInfo = ROLE_META[user.role];

  const allItems: RoleNavItem[] = [
    {
      id: "dashboard",
      href: "/dashboard",
      label: "Resumen Operativo",
      icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
      roles: ["cliente", "agente", "supervisor", "administrador"],
    },
    {
      id: "tickets",
      href: "/tickets",
      label: "Listado de Tickets",
      icon: <Ticket className="h-[18px] w-[18px]" />,
      roles: ["cliente", "agente", "supervisor", "administrador"],
    },
    {
      id: "nuevo",
      href: "/tickets/nuevo",
      label: "Nuevo Ticket",
      icon: <PlusCircle className="h-[18px] w-[18px]" />,
      roles: ["cliente", "agente", "supervisor", "administrador"],
    },
    {
      id: "admin",
      href: "/admin",
      label: "Panel Administrativo",
      icon: <Users className="h-[18px] w-[18px]" />,
      roles: ["administrador"],
    },
    {
      id: "seguridad",
      href: "/seguridad",
      label: "Seguridad",
      icon: <ShieldCheck className="h-[18px] w-[18px]" />,
      badgeDot: user.shouldEnrollMfa,
      badgeTitle: "Verificación en dos pasos recomendada",
      roles: ["cliente", "agente", "supervisor", "administrador"],
    },
  ];

  const visibleItems = allItems.filter((item) =>
    item.roles.includes(user.role)
  );

  function resolveActiveId(): string {
    if (pathname === "/tickets/nuevo") return "nuevo";
    if (pathname === "/tickets" || pathname.startsWith("/tickets/")) {
      return "tickets";
    }
    if (pathname.startsWith("/admin")) return "admin";
    if (pathname.startsWith("/seguridad")) return "seguridad";
    return "dashboard";
  }

  const activeId = resolveActiveId();
  const displayName = user.fullName || user.email;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";

  return (
    <>
      <AnimatedSidebar
        brandHref={roleInfo.defaultHome}
        brandName="SUPTIX"
        brandIcon={<SuptixLogo size="sm" />}
        items={visibleItems}
        activeId={activeId}
        contentKey={pathname}
        headerLeft={
          <div className="flex items-center gap-2 text-xs text-[#8A8A8A]">
            <span className="hidden sm:inline">Espacio de trabajo</span>
            <span className="hidden sm:inline text-[#444444]">/</span>
            <span className="font-medium text-[#F2F2F2]">{roleInfo.label}</span>
            {user.hasVerifiedTotp && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#B7F000]/30 bg-[#B7F000]/12 px-2 py-0.5 text-[10px] font-medium text-[#CBFA48]">
                2FA activo
              </span>
            )}
          </div>
        }
        headerRight={
          <div className="flex items-center gap-2.5">
            <NotificationBell
              userId={user.id}
              initialNotifications={initialNotifications}
            />
            <Link href="/tickets/nuevo">
              <Button
                variant="filled"
                size="sm"
                leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
              >
                Nuevo Ticket
              </Button>
            </Link>
          </div>
        }
        renderFooter={(isExpanded) => (
          <div className="space-y-2.5 border-t border-border pt-3">
            {isExpanded && user.shouldEnrollMfa && (
              <Link
                href="/seguridad"
                className="block rounded-[14px] border border-[#FF5A00]/35 bg-[#FF5A00]/10 p-3 text-xs transition-colors hover:bg-[#FF5A00]/15"
              >
                <div className="flex items-center gap-2 font-semibold text-[#FF8C52]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Activar verificación 2FA</span>
                </div>
                <p className="mt-1 text-[11px] text-[#C4C4C4]">
                  Recomendado para cuentas de {roleInfo.label}.
                </p>
              </Link>
            )}

            {isExpanded ? (
              <div className="rounded-[14px] border border-white/8 bg-[#141414] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-[#F2F2F2]">
                    {displayName}
                  </p>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${roleInfo.badgeClass}`}
                  >
                    {roleInfo.label}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#777777]">
                  {user.email}
                </p>
                {user.teamName && (
                  <p className="mt-1 truncate text-[11px] text-[#A3A3A3]">
                    Equipo: {user.teamName}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmSignOut(true)}
                  className="mt-3 flex h-8 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-white/10 text-xs font-medium text-[#A3A3A3] transition-colors hover:border-white/25 hover:bg-white/5 hover:text-[#F2F2F2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span
                  title={`${displayName} (${roleInfo.label})`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#171717] text-[11px] font-semibold text-[#F2F2F2]"
                >
                  {initials}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(true)}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-[#8A8A8A] transition-colors hover:bg-white/6 hover:text-[#F2F2F2]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-center pt-0.5 text-[10px] font-mono text-[#666666]">
              {isExpanded ? `${APP_NAME} ${APP_RELEASE_TAG}` : APP_RELEASE_TAG}
            </div>
          </div>
        )}
      >
        {children}
      </AnimatedSidebar>

      <Dialog
        open={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
        title="¿Cerrar sesión actual?"
        description="Se cerrará tu sesión activa en este navegador."
      >
        <form
          action="/auth/signout"
          method="post"
          className="mt-2 flex justify-end"
        >
          <Button type="submit" variant="danger">
            Confirmar cierre de sesión
          </Button>
        </form>
      </Dialog>
    </>
  );
}
