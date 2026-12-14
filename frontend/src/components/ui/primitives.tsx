import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200/80 bg-white shadow-xs",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && (
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function RiskBadge({ tier }: { tier: "High" | "Medium" | "Low" }) {
  const styles =
    tier === "High"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : tier === "Medium"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-teal-50 text-teal-700 border-teal-200";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles
      )}
    >
      {tier} Risk
    </span>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  accent = "teal",
}: {
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: "teal" | "rose" | "amber" | "slate";
}) {
  const iconBg =
    accent === "rose"
      ? "bg-rose-50 text-rose-600"
      : accent === "amber"
      ? "bg-amber-50 text-amber-600"
      : accent === "slate"
      ? "bg-slate-100 text-slate-700"
      : "bg-teal-50 text-teal-600";

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {value}
          </p>
          {subtext && (
            <p className="mt-1 text-xs text-slate-500">{subtext}</p>
          )}
        </div>
        {icon && (
          <div className={cn("rounded-lg p-2.5", iconBg)}>{icon}</div>
        )}
      </div>
    </Card>
  );
}

export function Button({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const vClass =
    variant === "primary"
      ? "bg-teal-600 text-white hover:bg-teal-700 disabled:bg-teal-300"
      : variant === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-700"
      : variant === "ghost"
      ? "bg-transparent text-slate-600 hover:bg-slate-100"
      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50";

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer disabled:cursor-not-allowed",
        vClass,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
