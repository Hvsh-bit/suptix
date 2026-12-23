"use client";

import React, { useId } from "react";

interface BaseFieldProps {
  label: string;
  helperText?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingSlot?: React.ReactNode;
}

export interface TextFieldProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {}

export function TextField({
  label,
  helperText,
  error,
  leadingIcon,
  trailingSlot,
  id,
  className = "",
  required,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = `${inputId}-desc`;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label
        htmlFor={inputId}
        className="text-xs font-medium tracking-wide text-[#D4D4D4] flex items-center gap-1"
      >
        <span>{label}</span>
        {required && (
          <span className="text-[#FF5A00]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative flex items-center">
        {leadingIcon && (
          <span className="absolute left-3.5 text-[#777777] pointer-events-none">
            {leadingIcon}
          </span>
        )}
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error || helperText ? descriptionId : undefined}
          className={`w-full h-11 rounded-[12px] bg-[#121212]/90 border px-3.5 text-sm text-[#F2F2F2] placeholder:text-[#777777] transition-colors duration-150 focus:outline-none ${
            leadingIcon ? "pl-10" : ""
          } ${trailingSlot ? "pr-10" : ""} ${
            error
              ? "border-[#FF3030]/75 focus:border-[#FF3030]"
              : "border-white/12 hover:border-white/22 focus:border-[#FF5A00]"
          } disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
          {...props}
        />
        {trailingSlot && (
          <div className="absolute right-3 flex items-center">
            {trailingSlot}
          </div>
        )}
      </div>
      {(error || helperText) && (
        <p
          id={descriptionId}
          role={error ? "alert" : undefined}
          className={`text-xs ${error ? "text-[#FF7A7A]" : "text-[#8A8A8A]"}`}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
}

export interface SelectFieldProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    Omit<BaseFieldProps, "trailingSlot"> {
  options: ReadonlyArray<{ value: string; label: string }>;
}

export function SelectField({
  label,
  helperText,
  error,
  leadingIcon,
  options,
  id,
  className = "",
  required,
  ...props
}: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const descriptionId = `${selectId}-desc`;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label
        htmlFor={selectId}
        className="text-xs font-medium tracking-wide text-[#D4D4D4] flex items-center gap-1"
      >
        <span>{label}</span>
        {required && (
          <span className="text-[#FF5A00]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative flex items-center">
        {leadingIcon && (
          <span className="absolute left-3.5 text-[#777777] pointer-events-none">
            {leadingIcon}
          </span>
        )}
        <select
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error || helperText ? descriptionId : undefined}
          className={`w-full h-11 rounded-[12px] bg-[#121212] border px-3.5 text-sm text-[#F2F2F2] transition-colors duration-150 focus:outline-none ${
            leadingIcon ? "pl-10" : ""
          } ${
            error
              ? "border-[#FF3030]/75 focus:border-[#FF3030]"
              : "border-white/12 hover:border-white/22 focus:border-[#FF5A00]"
          } disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-[#171717] text-[#F2F2F2]"
            >
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {(error || helperText) && (
        <p
          id={descriptionId}
          role={error ? "alert" : undefined}
          className={`text-xs ${error ? "text-[#FF7A7A]" : "text-[#8A8A8A]"}`}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
}

export interface TextAreaFieldProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    Omit<BaseFieldProps, "leadingIcon" | "trailingSlot"> {}

export function TextAreaField({
  label,
  helperText,
  error,
  id,
  className = "",
  required,
  rows = 4,
  ...props
}: TextAreaFieldProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const descriptionId = `${textareaId}-desc`;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label
        htmlFor={textareaId}
        className="text-xs font-medium tracking-wide text-[#D4D4D4] flex items-center gap-1"
      >
        <span>{label}</span>
        {required && (
          <span className="text-[#FF5A00]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helperText ? descriptionId : undefined}
        className={`w-full rounded-[14px] bg-[#121212]/90 border p-3.5 text-sm text-[#F2F2F2] placeholder:text-[#777777] transition-colors duration-150 focus:outline-none resize-y ${
          error
            ? "border-[#FF3030]/75 focus:border-[#FF3030]"
            : "border-white/12 hover:border-white/22 focus:border-[#FF5A00]"
        } disabled:opacity-50 ${className}`}
        {...props}
      />
      {(error || helperText) && (
        <p
          id={descriptionId}
          role={error ? "alert" : undefined}
          className={`text-xs ${error ? "text-[#FF7A7A]" : "text-[#8A8A8A]"}`}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
}
