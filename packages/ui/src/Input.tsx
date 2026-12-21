import React from "react";
import { cn } from "./utils.js";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const inputId = id ?? (label ? `tara-input-${label.toLowerCase().replace(/\W+/g, "-")}` : undefined);
    const errorId = error && inputId ? `${inputId}-error` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[14px] font-medium leading-5 text-[#17211F]"
          >
            {label}
            {props.required && <span className="ml-0.5 text-[#B23A32]" aria-hidden="true">*</span>}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            "h-11 w-full rounded-[8px] border bg-white px-3.5 text-[15px] text-[#17211F] placeholder:text-[#52635F]/70",
            "transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B] focus-visible:border-[#0F4C45]",
            "disabled:bg-[#F6F7F4] disabled:text-[#52635F] disabled:cursor-not-allowed",
            error ? "border-[#B23A32] focus-visible:ring-[#B23A32]" : "border-[#D5DDD9]",
            className
          )}
          {...props}
        />
        {error ? (
          <p id={errorId} role="alert" className="text-[13px] font-medium text-[#B23A32]">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[13px] text-[#52635F]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const selectId = id ?? (label ? `tara-select-${label.toLowerCase().replace(/\W+/g, "-")}` : undefined);
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-[14px] font-medium leading-5 text-[#17211F]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          className={cn(
            "h-11 w-full rounded-[8px] border bg-white px-3.5 text-[15px] text-[#17211F]",
            "transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B] focus-visible:border-[#0F4C45]",
            "disabled:bg-[#F6F7F4] disabled:text-[#52635F]",
            error ? "border-[#B23A32]" : "border-[#D5DDD9]",
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p role="alert" className="text-[13px] font-medium text-[#B23A32]">{error}</p>}
      </div>
    );
  }
);
Select.displayName = "Select";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const taId = id ?? (label ? `tara-textarea-${label.toLowerCase().replace(/\W+/g, "-")}` : undefined);
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={taId} className="block text-[14px] font-medium leading-5 text-[#17211F]">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={taId}
          aria-invalid={error ? true : undefined}
          className={cn(
            "min-h-[96px] w-full rounded-[8px] border bg-white p-3.5 text-[15px] text-[#17211F] placeholder:text-[#52635F]/70",
            "transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B] focus-visible:border-[#0F4C45]",
            error ? "border-[#B23A32]" : "border-[#D5DDD9]",
            className
          )}
          {...props}
        />
        {error && <p role="alert" className="text-[13px] font-medium text-[#B23A32]">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
