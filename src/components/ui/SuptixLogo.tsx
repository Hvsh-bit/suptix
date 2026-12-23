import React from "react";
import { cn } from "@/lib/utils";

interface SuptixLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-11 w-11",
};

export function SuptixLogo({ size = "md", className }: SuptixLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[12px] shadow-[0_0_22px_rgba(255,90,0,0.42)]",
        SIZE_CLASSES[size],
        className
      )}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="suptix-brand-bg"
            x1="6"
            y1="4"
            x2="58"
            y2="60"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FF7424" />
            <stop offset="55%" stopColor="#FF5A00" />
            <stop offset="100%" stopColor="#D94400" />
          </linearGradient>
          <linearGradient
            id="suptix-brand-rim"
            x1="32"
            y1="1"
            x2="32"
            y2="63"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#suptix-brand-bg)" />
        <rect
          x="2.75"
          y="2.75"
          width="58.5"
          height="58.5"
          rx="15.25"
          stroke="url(#suptix-brand-rim)"
          strokeWidth="1.5"
        />
        <path
          fill="#090909"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 19C13.7909 19 12 20.7909 12 23V27.2C14.7614 27.2 17 29.4386 17 32.2C17 34.9614 14.7614 37.2 12 37.2V41C12 43.2091 13.7909 45 16 45H48C50.2091 45 52 43.2091 52 41V37.2C49.2386 37.2 47 34.9614 47 32.2C47 29.4386 49.2386 27.2 52 27.2V23C52 20.7909 50.2091 19 48 19H16ZM35.2 24.5C35.2 23.6716 35.8716 23 36.7 23C37.5284 23 38.2 23.6716 38.2 24.5V27.2C38.2 28.0284 37.5284 28.7 36.7 28.7C35.8716 28.7 35.2 28.0284 35.2 27.2V24.5ZM35.2 30.85C35.2 30.0216 35.8716 29.35 36.7 29.35C37.5284 29.35 38.2 30.0216 38.2 30.85V33.55C38.2 34.3784 37.5284 35.05 36.7 35.05C35.8716 35.05 35.2 34.3784 35.2 33.55V30.85ZM35.2 37.2C35.2 36.3716 35.8716 35.7 36.7 35.7C37.5284 35.7 38.2 36.3716 38.2 37.2V39.5C38.2 40.3284 37.5284 41 36.7 41C35.8716 41 35.2 40.3284 35.2 39.5V37.2Z"
        />
        <path
          d="M22.2 32.3L25.4 35.5L31.4 28.8"
          stroke="#FF5A00"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
