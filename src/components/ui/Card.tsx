import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "surface" | "glass" | "interactive";
  padding?: "none" | "sm" | "md" | "lg";
}

export function Card({
  variant = "surface",
  padding = "md",
  className = "",
  children,
  ...props
}: CardProps) {
  const variantClasses = {
    surface: "m3-surface",
    glass: "glass-panel rounded-[20px]",
    interactive: "m3-surface m3-surface-interactive",
  }[variant];

  const paddingClasses = {
    none: "",
    sm: "p-4",
    md: "p-5 sm:p-6",
    lg: "p-6 sm:p-8",
  }[padding];

  return (
    <div className={`${variantClasses} ${paddingClasses} ${className}`} {...props}>
      {children}
    </div>
  );
}
