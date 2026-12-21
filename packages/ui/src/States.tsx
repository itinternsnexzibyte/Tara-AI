import React from "react";
import { AlertCircle, Inbox } from "lucide-react";
import { cn } from "./utils.js";
import { Button } from "./Button.js";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[8px] bg-[#DDE8E2]/70", className)}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#D5DDD9] bg-[#F6F7F4]/60 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DDE8E2] text-[#0F4C45]">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[14px] text-[#52635F]">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-5" variant="secondary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-[14px] border border-[#F6C8C3] bg-[#FDECEA]/60 px-6 py-10 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FDECEA] text-[#B23A32]">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[14px] text-[#52635F]">{message}</p>
      {onRetry && (
        <Button className="mt-5" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Table({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full overflow-x-auto rounded-[14px] border border-[#D5DDD9] bg-white">
      <table className={cn("w-full border-collapse text-left text-[14px]", className)}>
        {children}
      </table>
    </div>
  );
}
