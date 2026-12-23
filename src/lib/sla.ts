import type { TicketPriority, TicketStatus } from "../types/database.types.ts";

export const SLA_HOURS_BY_PRIORITY: Record<TicketPriority, number> = {
  critica: 4,
  alta: 12,
  media: 48,
  baja: 120,
};

export type SlaState =
  | "cumplido"
  | "fuera_de_sla"
  | "en_tiempo"
  | "por_vencer"
  | "vencido";

export interface SlaEvaluation {
  state: SlaState;
  label: string;
  detail: string;
  badgeClass: string;
  dotHex: string;
  isBreached: boolean;
  isAtRisk: boolean;
}

function formatDurationShort(ms: number): string {
  const absMinutes = Math.max(1, Math.round(Math.abs(ms) / 60_000));
  if (absMinutes < 60) {
    return `${absMinutes} min`;
  }
  const hours = Math.floor(absMinutes / 60);
  if (hours < 48) {
    return `${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} d ${remHours} h` : `${days} d`;
}

export function evaluateTicketSla(
  ticket: {
    status: TicketStatus;
    priority: TicketPriority;
    created_at: string;
    sla_due_at?: string | null;
    completed_at?: string | null;
  },
  nowMs: number = Date.now()
): SlaEvaluation {
  const createdMs = new Date(ticket.created_at).getTime();
  const targetHours = SLA_HOURS_BY_PRIORITY[ticket.priority] ?? 48;
  const targetDurationMs = targetHours * 3_600_000;
  const dueMs = ticket.sla_due_at
    ? new Date(ticket.sla_due_at).getTime()
    : createdMs + targetDurationMs;

  if (ticket.status === "completado") {
    const completedMs = ticket.completed_at
      ? new Date(ticket.completed_at).getTime()
      : nowMs;
    if (completedMs <= dueMs) {
      return {
        state: "cumplido",
        label: "SLA cumplido",
        detail: `Resuelto dentro de ${targetHours} h`,
        badgeClass:
          "border-[#B7F000]/30 bg-[#B7F000]/10 text-[#CBFA48]",
        dotHex: "#B7F000",
        isBreached: false,
        isAtRisk: false,
      };
    }
    return {
      state: "fuera_de_sla",
      label: "Fuera de SLA",
      detail: `Excedido por ${formatDurationShort(completedMs - dueMs)}`,
      badgeClass:
        "border-[#FF5A00]/35 bg-[#FF5A00]/12 text-[#FF8C52]",
      dotHex: "#FF5A00",
      isBreached: true,
      isAtRisk: false,
    };
  }

  const remainingMs = dueMs - nowMs;
  if (remainingMs <= 0) {
    return {
      state: "vencido",
      label: "SLA vencido",
      detail: `Vencido hace ${formatDurationShort(remainingMs)}`,
      badgeClass:
        "border-[#FF3030]/40 bg-[#FF3030]/15 text-[#FF7A7A]",
      dotHex: "#FF3030",
      isBreached: true,
      isAtRisk: false,
    };
  }

  const riskThresholdMs = Math.min(targetDurationMs * 0.25, 4 * 3_600_000);
  if (remainingMs <= riskThresholdMs) {
    return {
      state: "por_vencer",
      label: "Por vencer",
      detail: `Vence en ${formatDurationShort(remainingMs)}`,
      badgeClass:
        "border-[#FF5A00]/40 bg-[#FF5A00]/14 text-[#FF8C52]",
      dotHex: "#FF5A00",
      isBreached: false,
      isAtRisk: true,
    };
  }

  return {
    state: "en_tiempo",
    label: "En tiempo",
    detail: `Restan ${formatDurationShort(remainingMs)}`,
    badgeClass: "border-white/12 bg-white/[0.04] text-[#C4C4C4]",
    dotHex: "#B7F000",
    isBreached: false,
    isAtRisk: false,
  };
}

export function expandMacroTemplate(
  body: string,
  vars: { ticketCode: string; requesterName: string }
): string {
  return body
    .replaceAll("{ticket}", vars.ticketCode)
    .replaceAll("{solicitante}", vars.requesterName || "equipo");
}

export interface TrendPoint {
  label: string;
  longLabel: string;
  created: number;
  completed: number;
}

export interface TrendRange {
  value: "7d" | "6w";
  label: string;
  points: TrendPoint[];
}

const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTH_SHORT = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Builds deterministic 7-day and 6-week ticket trend buckets from real PostgreSQL timestamps.
 */
export function buildTicketTrendSeries(
  tickets: ReadonlyArray<{ created_at: string; completed_at: string | null }>,
  now: Date = new Date()
): TrendRange[] {
  const todayStart = startOfUtcDay(now);
  const DAY_MS = 86_400_000;

  // 1. Last 7 days (including today)
  const dayBuckets: TrendPoint[] = Array.from({ length: 7 }, (_, idx) => {
    const offset = 6 - idx;
    const d = new Date(todayStart - offset * DAY_MS);
    const dayNum = d.getUTCDate();
    const monthStr = MONTH_SHORT[d.getUTCMonth()];
    const wdStr = WEEKDAY_SHORT[d.getUTCDay()];
    return {
      label: offset === 0 ? "Hoy" : wdStr,
      longLabel: `${wdStr} ${dayNum} ${monthStr}`,
      created: 0,
      completed: 0,
    };
  });

  // 2. Last 6 rolling 7-day weeks
  const WEEK_MS = 7 * DAY_MS;
  const weekBuckets: TrendPoint[] = Array.from({ length: 6 }, (_, idx) => {
    const weeksAgo = 5 - idx;
    const endDate = new Date(todayStart - weeksAgo * WEEK_MS);
    const startDate = new Date(endDate.getTime() - 6 * DAY_MS);
    return {
      label: weeksAgo === 0 ? "Actual" : `S-${weeksAgo}`,
      longLabel: `${startDate.getUTCDate()} ${MONTH_SHORT[startDate.getUTCMonth()]} – ${endDate.getUTCDate()} ${MONTH_SHORT[endDate.getUTCMonth()]}`,
      created: 0,
      completed: 0,
    };
  });

  for (const t of tickets) {
    const createdDay = startOfUtcDay(new Date(t.created_at));
    const daysDiffCreated = Math.floor((todayStart - createdDay) / DAY_MS);
    if (daysDiffCreated >= 0 && daysDiffCreated < 7) {
      dayBuckets[6 - daysDiffCreated]!.created += 1;
    }
    const weeksDiffCreated = Math.floor(daysDiffCreated / 7);
    if (weeksDiffCreated >= 0 && weeksDiffCreated < 6) {
      weekBuckets[5 - weeksDiffCreated]!.created += 1;
    }

    if (t.completed_at) {
      const completedDay = startOfUtcDay(new Date(t.completed_at));
      const daysDiffCompleted = Math.floor((todayStart - completedDay) / DAY_MS);
      if (daysDiffCompleted >= 0 && daysDiffCompleted < 7) {
        dayBuckets[6 - daysDiffCompleted]!.completed += 1;
      }
      const weeksDiffCompleted = Math.floor(daysDiffCompleted / 7);
      if (weeksDiffCompleted >= 0 && weeksDiffCompleted < 6) {
        weekBuckets[5 - weeksDiffCompleted]!.completed += 1;
      }
    }
  }

  return [
    { value: "7d", label: "7 días", points: dayBuckets },
    { value: "6w", label: "6 semanas", points: weekBuckets },
  ];
}
