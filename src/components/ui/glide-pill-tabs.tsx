"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface GlidePillOption<T extends string = string> {
  key: T;
  label: string;
  dotColorHex?: string;
  activeAccentHex?: string;
}

interface GlidePillTabsProps<T extends string = string> {
  options: ReadonlyArray<GlidePillOption<T>>;
  value: T;
  onValueChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}

/**
 * Sliding filter pill tabs with gliding active indicator and hover highlight,
 * adapted from 21st.dev (@henriquegpb/microkit-glide-pill-tabs) to SUPTIX tokens.
 */
export function GlidePillTabs<T extends string = string>({
  options,
  value,
  onValueChange,
  ariaLabel,
  className,
}: GlidePillTabsProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const glideRef = useRef<HTMLSpanElement>(null);
  const placedRef = useRef(false);

  const activeOption = options.find((opt) => opt.key === value);
  const activeHex = activeOption?.activeAccentHex ?? "#FF5A00";

  useLayoutEffect(() => {
    const track = trackRef.current;
    const indicator = indicatorRef.current;
    if (!track || !indicator) return;

    const place = (animate: boolean) => {
      const escaped =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(value)
          : value.replace(/["\\]/g, "\\$&");
      const tab = track.querySelector<HTMLElement>(`[data-key="${escaped}"]`);
      if (!tab) return;

      if (!animate) indicator.style.transition = "none";
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
      indicator.style.width = `${tab.offsetWidth}px`;
      indicator.dataset.visible = "";
      if (!animate) {
        void indicator.offsetWidth;
        indicator.style.transition = "";
      }

      const left = tab.offsetLeft - 24;
      const right = tab.offsetLeft + tab.offsetWidth + 24;
      if (left < track.scrollLeft) {
        track.scrollTo({ left, behavior: animate ? "smooth" : "auto" });
      } else if (right > track.scrollLeft + track.clientWidth) {
        track.scrollTo({
          left: right - track.clientWidth,
          behavior: animate ? "smooth" : "auto",
        });
      }
    };

    place(placedRef.current);
    placedRef.current = true;

    let lastWidth = track.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const width = track.getBoundingClientRect().width;
      if (Math.abs(width - lastWidth) < 0.5) return;
      lastWidth = width;
      place(false);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [value, options]);

  useEffect(() => {
    const track = trackRef.current;
    const glide = glideRef.current;
    if (!track || !glide) return;

    const controller = new AbortController();
    const { signal } = controller;
    let shown = false;

    const place = (tab: HTMLElement) => {
      const bounds = track.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      const x = rect.left - bounds.left + track.scrollLeft - track.clientLeft;
      const y = rect.top - bounds.top + track.scrollTop - track.clientTop;
      if (!shown) glide.style.transition = "opacity 180ms ease";
      glide.style.transform = `translate(${x}px, ${y}px)`;
      glide.style.width = `${rect.width}px`;
      glide.style.height = `${rect.height}px`;
      if (!shown) {
        void glide.offsetWidth;
        glide.style.transition = "";
        shown = true;
      }
      glide.dataset.visible = "";
    };

    const hide = () => {
      shown = false;
      delete glide.dataset.visible;
    };

    for (const type of ["pointerover", "focusin"]) {
      track.addEventListener(
        type,
        (event) => {
          const tab =
            event.target instanceof Element
              ? event.target.closest<HTMLElement>("[data-pill-tab]")
              : null;
          if (tab && track.contains(tab)) place(tab);
        },
        { signal }
      );
    }

    track.addEventListener("pointerleave", hide, { signal });
    track.addEventListener(
      "focusout",
      (event) => {
        const inside =
          event.relatedTarget instanceof Node &&
          track.contains(event.relatedTarget);
        if (!inside && !track.matches(":hover")) hide();
      },
      { signal }
    );

    return () => controller.abort();
  }, []);

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border bg-background/90 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      {/* Soft hover glide highlight */}
      <span
        ref={glideRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-0 block size-0 rounded-full bg-white/[0.06] opacity-0 transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(.32,.72,0,1)] data-[visible]:opacity-100 motion-reduce:transition-opacity"
      />

      {/* Sliding active pill indicator */}
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-1 left-0 z-0 block w-0 rounded-full border opacity-0 transition-[transform,width,opacity,background-color,border-color,box-shadow] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)] data-[visible]:opacity-100 motion-reduce:transition-opacity"
        style={{
          backgroundColor: `${activeHex}26`,
          borderColor: `${activeHex}88`,
          boxShadow: `0 0 18px ${activeHex}2B`,
        }}
      />

      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            type="button"
            role="tab"
            data-pill-tab=""
            data-key={option.key}
            data-selected={selected || undefined}
            aria-selected={selected}
            onClick={() => onValueChange(option.key)}
            className={cn(
              "relative z-[1] inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ring",
              selected
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.dotColorHex && (
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: option.dotColorHex,
                  boxShadow: `0 0 7px ${option.dotColorHex}`,
                }}
              />
            )}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
