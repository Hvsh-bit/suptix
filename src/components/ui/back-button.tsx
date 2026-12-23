import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface BackButtonProps {
  href: string;
  label?: string;
  badge?: string;
  className?: string;
}

/**
 * Animated back navigation button adapted from 21st.dev (@ozantekin/back-button)
 * using SUPTIX's dark card + neon orange (#FF5A00) tokens.
 */
export function BackButton({
  href,
  label = "Volver al listado",
  badge,
  className,
}: BackButtonProps) {
  return (
    <Link
      href={href}
      aria-label={badge ? `${label} (${badge})` : label}
      className={cn(
        "group relative inline-flex h-10 items-center overflow-hidden rounded-[12px] border border-border bg-card pl-12 pr-4 text-sm font-medium text-foreground shadow-sm transition-colors duration-200 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className="inline-flex items-center gap-2 whitespace-nowrap transition-opacity duration-300 group-hover:opacity-0">
        <span>{label}</span>
        {badge && (
          <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
            {badge}
          </span>
        )}
      </span>

      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 z-10 flex w-10 items-center justify-center bg-primary/14 text-primary transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-full group-hover:bg-primary/20 motion-reduce:transition-none"
      >
        <ArrowLeft
          size={16}
          strokeWidth={2.2}
          className="transition-transform duration-300 group-hover:-translate-x-0.5"
        />
      </span>
    </Link>
  );
}
