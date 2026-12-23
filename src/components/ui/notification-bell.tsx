"use client";

import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  CheckCheck,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Ticket,
  UserCheck,
} from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications.actions";
import { formatDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type {
  NotificationKind,
  NotificationRow,
} from "@/types/database.types";
import { useSnackbar } from "@/components/ui/Snackbar";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const ITEM_SPRING = { type: "spring", duration: 0.35, bounce: 0 } as const;
const SPRING_PANEL = { type: "spring", stiffness: 420, damping: 32 } as const;
const MORPH_CLIP_TRANSITION = { duration: 0.32, ease: EASE_OUT } as const;
const BADGE_IN = { type: "spring", duration: 0.3, bounce: 0.35 } as const;
const BADGE_OUT = { duration: 0.15, ease: EASE_OUT } as const;

const PANEL_RADIUS = 20;
const CLIP_HIDDEN = `inset(0% 0% 92% 92% round ${PANEL_RADIUS}px)`;
const CLIP_SHOWN = `inset(0% 0% 0% 0% round ${PANEL_RADIUS}px)`;

const RING_KEYFRAMES: Keyframe[] = [
  { rotate: "0deg" },
  { rotate: "14deg" },
  { rotate: "-12deg" },
  { rotate: "8deg" },
  { rotate: "-5deg" },
  { rotate: "2deg" },
  { rotate: "0deg" },
];

const MAX_DISPLAYED = 25;

function KindIcon({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case "nuevo_ticket":
      return (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#FF3030]/35 bg-[#FF3030]/12 text-[#FF6B6B]">
          <Ticket className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "cambio_estado":
      return (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#FF5A00]/35 bg-[#FF5A00]/12 text-[#FF8C52]">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "asignacion":
      return (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#FF5A00]/35 bg-[#FF5A00]/12 text-[#FF8C52]">
          <UserCheck className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "cierre":
      return (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#B7F000]/35 bg-[#B7F000]/12 text-[#CBFA48]">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "respuesta":
    default:
      return (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-[#F2F2F2]">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
        </span>
      );
  }
}

interface NotificationBellProps {
  userId: string;
  initialNotifications: NotificationRow[];
  className?: string;
}

/**
 * YouTube-style real-time Notification Bell adapted from 21st.dev
 * (@xevrion/xevrion-notification-bell + @my/popover-morph + @gamma_ui/activity-dropdown)
 * to SUPTIX's dark glassmorphism palette and Supabase Realtime stream.
 */
export function NotificationBell({
  userId,
  initialNotifications,
  className,
}: NotificationBellProps) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"todas" | "no_leidas">("todas");
  const [notifications, setNotifications] =
    useState<NotificationRow[]>(initialNotifications);
  const [isMarkingAll, startMarkAll] = useTransition();

  const rootRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const iconRef = useRef<SVGSVGElement>(null);
  const liveRef = useRef<HTMLSpanElement>(null);
  const showSnackbarRef = useRef(showSnackbar);
  const panelId = useId();

  useEffect(() => {
    showSnackbarRef.current = showSnackbar;
  }, [showSnackbar]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const visibleList = useMemo(
    () =>
      filter === "no_leidas"
        ? notifications.filter((n) => !n.is_read)
        : notifications,
    [notifications, filter]
  );

  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  const ringBell = (announcement?: string) => {
    if (announcement && liveRef.current) {
      liveRef.current.textContent = announcement;
    }
    const icon = iconRef.current;
    if (
      !icon ||
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    icon.animate(RING_KEYFRAMES, { duration: 500, easing: "ease-in-out" });
  };

  // Real-time subscription to user's own notifications
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`suptix-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as NotificationRow;
          if (!incoming?.id) return;

          setNotifications((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, MAX_DISPLAYED);
          });

          ringBell(`Nueva notificación: ${incoming.title}`);
          showSnackbarRef.current(incoming.title, "info");
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as NotificationRow;
          if (!updated?.id) return;
          setNotifications((prev) =>
            prev.map((n) => (n.id === updated.id ? updated : n))
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function handleSelectNotification(item: NotificationRow) {
    setOpen(false);

    if (!item.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      void markNotificationReadAction(item.id);
    }

    if (item.ticket_id) {
      router.push(`/tickets/${item.ticket_id}`);
    }
  }

  function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    startMarkAll(async () => {
      const res = await markAllNotificationsReadAction();
      if (!res.ok && res.error) {
        showSnackbar(res.error, "error");
      }
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={rootRef}
        className={cn("relative inline-flex", className)}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          setOpen(false);
          bellRef.current?.focus();
        }}
      >
        {/* YouTube-style Bell Trigger */}
        <button
          ref={bellRef}
          type="button"
          aria-label={
            unreadCount > 0
              ? `Notificaciones, ${unreadCount} sin leer`
              : "Notificaciones"
          }
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "relative flex h-9 w-9 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-border bg-card text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring transition-[background-color,border-color,transform] duration-150 ease-out select-none hover:border-white/25 hover:bg-white/[0.08] active:scale-[0.95] motion-reduce:transition-none",
            open && "border-primary/50 bg-primary/12 text-[#FF8C52]"
          )}
        >
          <svg
            ref={iconRef}
            viewBox="0 0 16 16"
            className="h-[19px] w-[19px] origin-[50%_12%]"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.55}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 6.75a4 4 0 0 1 8 0c0 3 1.25 4.25 1.25 4.25H2.75S4 9.75 4 6.75Z" />
            <path d="M6.5 13.25a1.5 1.5 0 0 0 3 0" />
          </svg>

          <AnimatePresence initial={false}>
            {unreadCount > 0 && (
              <motion.span
                key="badge"
                aria-hidden="true"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, transition: BADGE_IN }}
                exit={{ scale: 0.6, opacity: 0, transition: BADGE_OUT }}
                className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] overflow-hidden rounded-full bg-[#FF3030] px-1 text-[10px] font-bold leading-5 text-foreground tabular-nums shadow-[0_0_10px_rgba(255,48,48,0.55)] ring-2 ring-background"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={badgeLabel}
                    className="col-start-1 row-start-1 text-center"
                    initial={{ y: "100%", opacity: 0 }}
                    animate={{ y: "0%", opacity: 1 }}
                    exit={{ y: "-100%", opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                  >
                    {badgeLabel}
                  </motion.span>
                </AnimatePresence>
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        {/* Glassmorphism Morph Popover Panel — unfurls from bell corner with spring + clip-path */}
        <AnimatePresence>
          {open && (
            <motion.div
              key="notification-morph-wrapper"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96 }
              }
              transition={
                prefersReducedMotion ? { duration: 0.12 } : SPRING_PANEL
              }
              style={{ transformOrigin: "top right" }}
              className="absolute right-0 top-full z-50 mt-2.5 w-[370px] max-w-[calc(100vw-2rem)] [filter:drop-shadow(0_24px_48px_rgba(0,0,0,0.75))]"
            >
              <motion.div
                id={panelId}
                role="region"
                aria-label="Centro de notificaciones"
                initial={
                  prefersReducedMotion ? undefined : { clipPath: CLIP_HIDDEN }
                }
                animate={
                  prefersReducedMotion ? undefined : { clipPath: CLIP_SHOWN }
                }
                exit={
                  prefersReducedMotion ? undefined : { clipPath: CLIP_HIDDEN }
                }
                transition={
                  prefersReducedMotion ? undefined : MORPH_CLIP_TRANSITION
                }
                style={{ borderRadius: PANEL_RADIUS }}
                className="overflow-hidden border border-white/12 bg-[#141414]/95 backdrop-blur-xl"
              >
                {/* Panel Header */}
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#F2F2F2]">
                      Notificaciones
                    </h3>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-[#FF5A00]/18 px-2 py-0.5 text-[10px] font-semibold text-[#FF8C52] tabular-nums">
                        {unreadCount} nueva{unreadCount === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      disabled={isMarkingAll}
                      onClick={handleMarkAllRead}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#A3A3A3] transition-colors hover:bg-white/[0.06] hover:text-[#F2F2F2] disabled:opacity-50"
                    >
                      <CheckCheck
                        className="h-3.5 w-3.5 text-[#FF5A00]"
                        aria-hidden="true"
                      />
                      <span>Marcar leídas</span>
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 border-b border-white/[0.06] px-3 py-2">
                  {(
                    [
                      { id: "todas", label: "Todas" },
                      { id: "no_leidas", label: "No leídas" },
                    ] as const
                  ).map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={cn(
                          "cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors",
                          active
                            ? "bg-[#FF5A00] text-[#090909]"
                            : "bg-white/[0.04] text-[#A3A3A3] hover:bg-white/[0.08] hover:text-[#F2F2F2]"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Notification Items List with Staggered Reveal */}
                <SmoothHeight>
                  <div className="max-h-[380px] overflow-y-auto p-2 [scrollbar-width:thin]">
                    {visibleList.length === 0 ? (
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, y: 6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: 0.08, ease: EASE_OUT }}
                        className="px-4 py-10 text-center"
                      >
                        <p className="text-xs font-medium text-[#D4D4D4]">
                          {filter === "no_leidas"
                            ? "No tienes notificaciones sin leer"
                            : "Aún no tienes notificaciones"}
                        </p>
                        <p className="mt-1 text-[11px] text-[#777777]">
                          Los cambios de estado, respuestas y asignaciones
                          aparecerán aquí al instante.
                        </p>
                      </motion.div>
                    ) : (
                      <ul className="space-y-1">
                        <AnimatePresence initial={true} mode="popLayout">
                          {visibleList.map((n, index) => (
                            <motion.li
                              key={n.id}
                              layout="position"
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, y: 10 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={{
                                opacity: 0,
                                transition: { duration: 0.14, ease: EASE_OUT },
                              }}
                              transition={{
                                ...ITEM_SPRING,
                                delay: prefersReducedMotion
                                  ? 0
                                  : Math.min(index * 0.045, 0.24),
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectNotification(n)}
                                className={cn(
                                  "flex w-full cursor-pointer items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]",
                                  n.is_read
                                    ? "hover:bg-white/[0.04]"
                                    : "bg-[#FF5A00]/[0.07] hover:bg-[#FF5A00]/[0.12]"
                                )}
                              >
                                <KindIcon kind={n.kind} />

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <p
                                      className={cn(
                                        "text-xs leading-snug",
                                        n.is_read
                                          ? "font-medium text-[#D4D4D4]"
                                          : "font-semibold text-[#F2F2F2]"
                                      )}
                                    >
                                      {!n.is_read && (
                                        <span className="sr-only">
                                          No leída:{" "}
                                        </span>
                                      )}
                                      {n.title}
                                    </p>
                                    {!n.is_read && (
                                      <span
                                        aria-hidden="true"
                                        className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#FF5A00] shadow-[0_0_8px_rgba(255,90,0,0.75)]"
                                      />
                                    )}
                                  </div>

                                  {n.body && (
                                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#8A8A8A]">
                                      {n.body}
                                    </p>
                                  )}

                                  <span className="mt-1 block text-[10px] text-[#6E6E6E]">
                                    {formatDateTime(n.created_at)}
                                  </span>
                                </div>
                              </button>
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>
                    )}
                  </div>
                </SmoothHeight>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <span ref={liveRef} className="sr-only" aria-live="polite" />
      </div>
    </MotionConfig>
  );
}

function SmoothHeight({ children }: { children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.borderBoxSize?.[0]?.blockSize;
      if (typeof next === "number") {
        setHeight(next);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={ITEM_SPRING}
      className="overflow-hidden"
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

export default NotificationBell;
