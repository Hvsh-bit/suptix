"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "filled"
  | "outlined"
  | "tonal"
  | "ghost"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function Button({
  variant = "filled",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const variantClasses: Record<ButtonVariant, string> = {
    filled:
      "bg-[#FF5A00] text-[#090909] font-semibold hover:bg-[#FF6E1F] active:bg-[#E65100] shadow-[0_6px_22px_rgba(255,90,0,0.28)]",
    outlined:
      "bg-transparent text-[#F2F2F2] border border-white/16 hover:border-[#FF5A00]/55 hover:bg-white/[0.04] active:bg-white/[0.08]",
    tonal:
      "bg-[#FF5A00]/14 text-[#FF8C52] border border-[#FF5A00]/30 hover:bg-[#FF5A00]/22 active:bg-[#FF5A00]/28",
    ghost:
      "bg-transparent text-[#A3A3A3] hover:text-[#F2F2F2] hover:bg-white/[0.05] active:bg-white/[0.09]",
    danger:
      "bg-[#FF3030]/14 text-[#FF7A7A] border border-[#FF3030]/35 hover:bg-[#FF3030]/24 active:bg-[#FF3030]/30",
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: "h-8 px-3.5 text-xs rounded-[10px] gap-1.5",
    md: "h-10 px-4 text-sm rounded-[12px] gap-2",
    lg: "h-11 px-5 text-sm rounded-[14px] gap-2.5",
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:pointer-events-none select-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}
