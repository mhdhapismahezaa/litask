"use client";

import React from "react";
import { cn } from "@/lib/utils";

import { buttonVariants } from "./button-variants";

export { buttonVariants };

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
}) {
  return (
    <button
      type={type}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "w-full h-9 px-3 rounded-md bg-[#0D1117] border border-[#2A3441] text-sm text-[#E6EDF3] placeholder:text-[#6B7785] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F] focus-visible:border-[#36C98F] disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full px-3 py-2 rounded-md bg-[#0D1117] border border-[#2A3441] text-sm text-[#E6EDF3] placeholder:text-[#6B7785] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F] focus-visible:border-[#36C98F] disabled:opacity-50 resize-y",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "block text-xs font-medium text-[#919EAD] mb-1.5",
        className,
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("animate-pulse rounded-md bg-[#1C2530]", className)} />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-12 px-6 rounded-lg border border-dashed border-[#2A3441] bg-[#151B23]/50",
        className,
      )}
    >
      {icon && <div className="mb-3 text-[#6B7785]">{icon}</div>}
      <p className="text-sm font-medium text-[#E6EDF3]">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-[#919EAD] max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ProgressBar({
  value,
  className,
  tone = "accent",
}: {
  value: number;
  className?: string;
  tone?: "accent" | "warning" | "muted";
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  const fill =
    tone === "warning"
      ? "bg-[#E9B44C]"
      : tone === "muted"
        ? "bg-[#919EAD]"
        : "bg-[#36C98F]";
  return (
    <div
      className={cn(
        "h-1.5 w-full rounded-full bg-[#2A3441] overflow-hidden",
        className,
      )}
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-200", fill)}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}

export function StatusLabel({
  status,
}: {
  status: "not_started" | "in_progress" | "completed";
}) {
  if (status === "completed") {
    return (
      <span className="text-xs font-medium text-[#36C98F]">Completed</span>
    );
  }
  if (status === "in_progress") {
    return (
      <span className="text-xs font-medium text-[#E9B44C]">In Progress</span>
    );
  }
  return (
    <span className="text-xs font-medium text-[#919EAD]">Not Started</span>
  );
}

export function ClassificationLabel({
  classification,
}: {
  classification: "must_watch" | "important" | "skip" | "unclassified";
}) {
  const map = {
    must_watch: { label: "Must Watch", color: "text-[#36C98F]" },
    important: { label: "Important", color: "text-[#8CC8FF]" },
    skip: { label: "Skip", color: "text-[#919EAD] line-through" },
    unclassified: { label: "Unclassified", color: "text-[#6B7785]" },
  };
  const cfg = map[classification] ?? map.unclassified;
  return (
    <span className={cn("text-xs font-medium whitespace-nowrap", cfg.color)}>
      {cfg.label}
    </span>
  );
}
