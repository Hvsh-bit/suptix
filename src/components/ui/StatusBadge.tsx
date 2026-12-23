import { TICKET_STATUS_META } from "@/lib/constants";
import type { TicketStatus } from "@/types/database.types";

interface StatusBadgeProps {
  status: TicketStatus;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Mandatory dual indicator for ticket status:
 * 1) Circular color dot (#FF3030 / #FF5A00 / #B7F000)
 * 2) Explicit status label ("Pendiente" / "En revisión" / "Completado")
 */
export function StatusBadge({
  status,
  size = "md",
  className = "",
}: StatusBadgeProps) {
  const meta = TICKET_STATUS_META[status];

  const sizeClasses = {
    sm: "px-2.5 py-0.5 text-xs gap-1.5",
    md: "px-3 py-1 text-xs gap-2",
    lg: "px-3.5 py-1.5 text-sm gap-2",
  }[size];

  const dotSizeClasses = {
    sm: "h-2 w-2",
    md: "h-2.5 w-2.5",
    lg: "h-2.5 w-2.5",
  }[size];

  return (
    <span
      role="status"
      aria-label={`Estado: ${meta.label}`}
      className={`inline-flex items-center rounded-full border font-medium tracking-wide select-none ${meta.badgeBgClass} ${meta.badgeBorderClass} ${meta.textColorClass} ${sizeClasses} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`rounded-full shrink-0 ${dotSizeClasses} ${meta.dotColorClass}`}
      />
      <span>{meta.label}</span>
    </span>
  );
}
