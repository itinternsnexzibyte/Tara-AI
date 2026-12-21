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
    "bg-[#0F4C45] text-white border border-transparent hover:bg-[#0A302C] disabled:bg-[#D5DDD9] disabled:text-[#52635F]",
  secondary:
    "bg-white text-[#0F4C45] border border-[#0F4C45] hover:bg-[#DDE8E2]/60 hover:text-[#0A302C] disabled:bg-[#F6F7F4] disabled:text-[#52635F] disabled:border-[#D5DDD9]",
  accent:
    "bg-[#B8863B] text-[#17211F] font-bold border border-transparent hover:bg-[#9C6F2E] hover:text-white disabled:bg-[#D5DDD9] disabled:text-[#52635F]",
  text:
    "bg-transparent text-[#0F4C45] border border-transparent hover:bg-[#DDE8E2]/60 hover:text-[#0A302C] disabled:text-[#52635F] disabled:bg-transparent",
  destructive:
    "bg-[#B23A32] text-white border border-transparent hover:bg-[#8F2C26] disabled:bg-[#D5DDD9] disabled:text-[#52635F]",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 min-w-[44px] px-3.5 text-[14px] leading-5",
  md: "h-11 min-w-[44px] px-5 text-[14px] leading-5",
  lg: "h-[52px] min-w-[44px] px-6 text-[15px] leading-5",
};

/**
 * Tara AI Button — implements all spec requirements:
 * - Heights: 36 (sm), 44 (md), 52 (lg), min touch target 44x44
 * - 150ms hover darken, active scale 0.98, brass #B8863B keyboard focus ring
 * - Loading spinner & double-click block
 */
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
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F7F4]",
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
