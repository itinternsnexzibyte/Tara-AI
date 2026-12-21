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
    "bg-[#4169E1] text-white border border-transparent hover:bg-[#3157CA] tara-btn-glow disabled:bg-[#D0D1DB] disabled:text-[#3D3D47]",
  secondary:
    "bg-white text-[#101014] border border-[#D0D1DB] hover:bg-[#E6E6E6] hover:border-[#3D3D47] disabled:bg-[#F4F5F7] disabled:text-[#3D3D47]",
  accent:
    "bg-[#4169E1] text-white border border-transparent hover:bg-[#3157CA] tara-btn-glow disabled:bg-[#D0D1DB] disabled:text-[#3D3D47]",
  text:
    "bg-transparent text-[#3D3D47] border border-transparent hover:bg-[#E6E6E6] hover:text-[#101014] disabled:text-[#3D3D47]/50",
  destructive:
    "bg-[#C93B3B] text-white border border-transparent hover:bg-[#A82C2C] disabled:bg-[#D0D1DB] disabled:text-[#3D3D47]",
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
          "inline-flex items-center justify-center gap-2 rounded-[8px] font-bold tracking-[-0.01em] select-none",
          "transition-all duration-150 ease-out",
          "active:scale-[0.98] disabled:active:scale-100",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101014]",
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
