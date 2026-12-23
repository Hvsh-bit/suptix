"use client";

import React, { useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import { TrendingUp } from "lucide-react";
import type { TrendRange } from "@/lib/sla";
import { cn } from "@/lib/utils";

interface TicketTrendChartProps {
  ranges: TrendRange[];
  className?: string;
}

function niceScale(maxValue: number) {
  const safeMax = Math.max(4, maxValue);
  const step = Math.ceil(safeMax / 4);
  const top = step * 4;
  return {
    top,
    ticks: [0, 1, 2, 3, 4].map((i) => step * i),
  };
}

/**
 * Interactive SVG + Bar Analytics Chart adapted from 21st.dev
 * (@hasral/dashral-revenue-chart) to SUPTIX's dark obsidian + neon orange (#FF5A00)
 * + lime (#B7F000) tokens. Keyboard-accessible with live ARIA announcements.
 */
export function TicketTrendChart({ ranges, className }: TicketTrendChartProps) {
  const [selectedRange, setSelectedRange] = useState<string>(
    ranges[0]?.value ?? "7d"
  );
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const currentRange =
    ranges.find((r) => r.value === selectedRange) ?? ranges[0];
  const points = currentRange?.points ?? [];

  const totalCreated = points.reduce((sum, p) => sum + p.created, 0);
  const totalCompleted = points.reduce((sum, p) => sum + p.completed, 0);
  const resolutionRate =
    totalCreated > 0
      ? Math.round((totalCompleted / totalCreated) * 100)
      : totalCompleted > 0
        ? 100
        : 0;

  const maxDataValue = Math.max(
    1,
    ...points.flatMap((p) => [p.created, p.completed])
  );
  const { top, ticks } = niceScale(maxDataValue);

  const completedLinePoints = points
    .map(
      (p, i) =>
        `${((i + 0.5) / Math.max(1, points.length)) * 100},${
          100 - (p.completed / top) * 100
        }`
    )
    .join(" ");

  const shownPoint = activeIndex !== null ? points[activeIndex] ?? null : null;

  function handleKeyDown(e: React.KeyboardEvent) {
    const last = points.length - 1;
    if (last < 0) return;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev === null ? 0 : Math.min(last, prev + 1)
      );
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev === null ? last : Math.max(0, prev - 1)
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(last);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="ticket-trend-chart-title"
        className={cn(
          "m3-surface p-5 sm:p-6 flex flex-col justify-between gap-4",
          className
        )}
      >
        {/* Header & Range Switcher */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp
                className="h-4 w-4 text-[#FF5A00]"
                aria-hidden="true"
              />
              <h2
                id="ticket-trend-chart-title"
                className="text-base font-semibold text-foreground"
              >
                Actividad de Tickets
              </h2>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                {totalCreated}{" "}
                <span className="font-sans text-xs font-normal text-muted-foreground">
                  creados
                </span>
              </span>
              <span className="font-mono text-sm font-semibold text-[#CBFA48] tabular-nums">
                {totalCompleted}{" "}
                <span className="font-sans text-xs font-normal text-muted-foreground">
                  completados ({resolutionRate}%)
                </span>
              </span>
            </div>
          </div>

          <div
            role="group"
            aria-label="Periodo de gráfico"
            className="inline-flex items-center rounded-[12px] border border-white/10 bg-[#0D0D0D] p-1"
          >
            {ranges.map((r) => {
              const isSelected = r.value === selectedRange;
              return (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedRange(r.value);
                    setActiveIndex(null);
                  }}
                  className={cn(
                    "cursor-pointer rounded-[9px] px-3 py-1.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors",
                    isSelected
                      ? "bg-[#FF5A00] text-[#090909]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px] bg-[#FF5A00]"
            />
            <span>Creados</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-4 border-t-2 border-dashed border-[#B7F000]"
            />
            <span>Completados</span>
          </span>
        </div>

        {/* Plot Area */}
        <div className="flex gap-3 pt-1">
          {/* Y-Axis Ticks */}
          <div
            aria-hidden="true"
            className="relative h-52 w-7 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums"
          >
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 translate-y-1/2"
                style={{ bottom: `${(tick / top) * 100}%` }}
              >
                {tick}
              </span>
            ))}
          </div>

          {/* Bars + Dashed Completion Polyline */}
          <div className="min-w-0 flex-1">
            <div
              role="group"
              tabIndex={0}
              aria-label={`Tickets creados y completados en ${currentRange?.label ?? "el período"}. Usa las flechas izquierda y derecha para inspeccionar cada punto.`}
              onKeyDown={handleKeyDown}
              onBlur={() => setActiveIndex(null)}
              onPointerLeave={() => setActiveIndex(null)}
              className="relative h-52 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
            >
              {/* Grid lines */}
              {ticks.map((tick) => (
                <div
                  key={tick}
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-0 border-t",
                    tick === 0
                      ? "border-white/15"
                      : "border-dashed border-white/[0.07]"
                  )}
                  style={{ bottom: `${(tick / top) * 100}%` }}
                />
              ))}

              {/* Bars */}
              <div
                key={selectedRange}
                className="absolute inset-0 flex gap-2 sm:gap-3"
              >
                {points.map((point, idx) => {
                  const pctHeight = (point.created / top) * 100;
                  const isActive = activeIndex === idx;
                  return (
                    <div
                      key={point.longLabel}
                      onPointerEnter={() => setActiveIndex(idx)}
                      className="relative flex h-full flex-1 items-end"
                    >
                      <div
                        aria-hidden="true"
                        className={cn(
                          "absolute inset-0 -mx-1 rounded-lg transition-colors",
                          isActive && "bg-white/[0.05]"
                        )}
                      />
                      <div className="relative flex h-full w-full items-end px-0.5 sm:px-1.5">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${pctHeight}%` }}
                          transition={{
                            type: "spring",
                            stiffness: 260,
                            damping: 26,
                            delay: idx * 0.035,
                          }}
                          className={cn(
                            "w-full rounded-t-[6px] transition-colors",
                            point.created === 0
                              ? "bg-white/[0.05] min-h-[2px]"
                              : activeIndex === null || isActive
                                ? "bg-gradient-to-t from-[#FF5A00]/80 to-[#FF7A2F] shadow-[0_0_14px_rgba(255,90,0,0.28)]"
                                : "bg-[#FF5A00]/35"
                          )}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dashed Completed Polyline */}
              {points.length > 1 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                >
                  <polyline
                    points={completedLinePoints}
                    fill="none"
                    stroke="#B7F000"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}

              {/* Hover / Keyboard Tooltip */}
              {shownPoint && activeIndex !== null && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 z-20 w-44 -translate-x-1/2 rounded-xl border border-white/14 bg-[#121212]/95 p-3 text-xs text-foreground shadow-2xl backdrop-blur-md"
                  style={{
                    left: `clamp(5.5rem, ${
                      ((activeIndex + 0.5) / Math.max(1, points.length)) * 100
                    }%, calc(100% - 5.5rem))`,
                  }}
                >
                  <p className="font-semibold text-foreground">
                    {shownPoint.longLabel}
                  </p>
                  <dl className="mt-2 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="h-2 w-2 rounded-[2px] bg-[#FF5A00]" />
                        <span>Creados</span>
                      </dt>
                      <dd className="font-mono font-semibold tabular-nums">
                        {shownPoint.created}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="w-2.5 border-t-2 border-dashed border-[#B7F000]" />
                        <span>Completados</span>
                      </dt>
                      <dd className="font-mono font-semibold text-[#CBFA48] tabular-nums">
                        {shownPoint.completed}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>

            {/* X-Axis Labels */}
            <div
              aria-hidden="true"
              className="mt-2 flex gap-2 text-[11px] text-muted-foreground sm:gap-3"
            >
              {points.map((p) => (
                <span key={p.longLabel} className="flex-1 text-center truncate">
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p aria-live="polite" className="sr-only">
          {shownPoint
            ? `${shownPoint.longLabel}: ${shownPoint.created} creados, ${shownPoint.completed} completados`
            : ""}
        </p>
      </section>
    </MotionConfig>
  );
}

export default TicketTrendChart;
