"use client";

import React from "react";

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  dotColorHex?: string;
  icon?: React.ReactNode;
}

export function Chip({
  selected = false,
  dotColorHex,
  icon,
  className = "",
  children,
  type = "button",
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`inline-flex items-center gap-2 h-8 px-3.5 rounded-full text-xs font-medium border transition-all duration-150 cursor-pointer select-none ${
        selected
          ? "bg-[#FF5A00]/18 text-[#F2F2F2] border-[#FF5A00]/65 shadow-[0_0_16px_rgba(255,90,0,0.18)]"
          : "bg-[#171717] text-[#A3A3A3] border-white/10 hover:text-[#F2F2F2] hover:border-white/22"
      } ${className}`}
      {...props}
    >
      {dotColorHex && (
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full shrink-0"
          style={{
            backgroundColor: dotColorHex,
            boxShadow: `0 0 6px ${dotColorHex}`,
          }}
        />
      )}
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
