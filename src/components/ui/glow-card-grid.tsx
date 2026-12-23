"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface GlowCardGridProps
  extends React.ComponentPropsWithoutRef<"div"> {
  children: React.ReactNode;
}

/**
 * Pointer-tracked glowing card grid adapted from 21st.dev (@ncdai/glow-card-grid)
 * to SUPTIX's dark surface + neon accent tokens.
 */
export function GlowCardGrid({
  className,
  children,
  ...props
}: GlowCardGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!gridRef.current) return;
      const cards = gridRef.current.querySelectorAll<HTMLElement>(
        "[data-slot='glow-card']"
      );

      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        card.style.setProperty("--pointer-x", `${x.toFixed(1)}px`);
        card.style.setProperty("--pointer-y", `${y.toFixed(1)}px`);
      });
    };

    document.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    return () =>
      document.removeEventListener("pointermove", handlePointerMove);
  }, []);

  return (
    <div
      ref={gridRef}
      className={cn(
        "grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface GlowCardSurfaceProps {
  accentHex?: string;
  className?: string;
  children: React.ReactNode;
}

export function GlowCardSurface({
  accentHex = "#FF5A00",
  className,
  children,
}: GlowCardSurfaceProps) {
  return (
    <article
      data-slot="glow-card"
      className={cn(
        "group/card relative flex min-h-[216px] flex-col justify-between rounded-[20px] border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary/40 hover:shadow-[0_14px_36px_rgba(0,0,0,0.45)]",
        className
      )}
    >
      {/* Clipped ambient pointer glow layer (keeps dropdown menus unclipped) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]"
      >
        <div
          className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100 motion-reduce:hidden"
          style={{
            background: `radial-gradient(240px circle at var(--pointer-x, -200px) var(--pointer-y, -200px), ${accentHex}22, transparent 70%)`,
          }}
        />
        <span
          className="absolute inset-x-5 top-0 h-[2px] rounded-b-full opacity-80"
          style={{ backgroundColor: accentHex }}
        />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-between p-5">
        {children}
      </div>
    </article>
  );
}
