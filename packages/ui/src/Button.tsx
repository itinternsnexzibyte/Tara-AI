import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./utils.js";

export type ButtonVariant = "primary" | "secondary" | "accent" | "text" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-burgundy text-white border border-transparent hover:bg-burgundy-soft disabled:bg-line disabled:text-muted",
  secondary:
    "bg-white text-ink border border-line hover:bg-beige hover:border-night-line disabled:bg-ivory disabled:text-muted",
  accent:
    "bg-gold text-ink border border-transparent hover:bg-beige disabled:bg-line disabled:text-muted",
  text:
    "bg-transparent text-muted border border-transparent hover:bg-beige hover:text-ink disabled:text-muted/50",
  destructive:
    "bg-danger text-white border border-transparent hover:bg-danger-dark disabled:bg-line disabled:text-muted",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 min-w-[44px] px-3.5 text-[14px] leading-5",
  md: "h-11 min-w-[44px] px-5 text-[14px] leading-5",
  lg: "h-[52px] min-w-[44px] px-6 text-[15px] leading-5",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-control font-semibold select-none",
          "transition-all duration-150 ease-out",
          "",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-white",
          "disabled:cursor-not-allowed",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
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
);
Button.displayName = "Button";
