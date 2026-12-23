import React from "react";
import { cn } from "./utils.js";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const autoId = React.useId();
    const inputId = id ?? (label ? autoId : undefined);
    const errorId = error && inputId ? `${inputId}-error` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[14px] font-medium leading-5 text-ink"
          >
            {label}
            {props.required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            "h-11 w-full rounded-control border bg-white px-3.5 text-[15px] text-ink placeholder:text-muted/70",
            "transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:border-burgundy",
            "disabled:bg-ivory disabled:text-muted disabled:cursor-not-allowed",
            error ? "border-danger focus-visible:ring-danger" : "border-line",
            className
          )}
          {...props}
        />
        {error ? (
          <p id={errorId} role="alert" className="text-[13px] font-medium text-danger">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[13px] text-muted">{hint}</p>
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
    const autoId = React.useId();
    const selectId = id ?? (label ? autoId : undefined);
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-[14px] font-medium leading-5 text-ink">
            {label}
            {props.required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          className={cn(
            "h-11 w-full rounded-control border bg-white px-3.5 text-[15px] text-ink",
            "transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:border-burgundy",
            "disabled:bg-ivory disabled:text-muted",
            error ? "border-danger" : "border-line",
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p role="alert" className="text-[13px] font-medium text-danger">{error}</p>}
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
    const autoId = React.useId();
    const taId = id ?? (label ? autoId : undefined);
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={taId} className="block text-[14px] font-medium leading-5 text-ink">
            {label}
            {props.required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={taId}
          aria-invalid={error ? true : undefined}
          className={cn(
            "min-h-[96px] w-full rounded-control border bg-white p-3.5 text-[15px] text-ink placeholder:text-muted/70",
            "transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:border-burgundy",
            error ? "border-danger" : "border-line",
            className
          )}
          {...props}
        />
        {error && <p role="alert" className="text-[13px] font-medium text-danger">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
