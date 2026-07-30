"use client";

import { ArrowDownRight, ArrowUpRight, Minus, X, type LucideIcon } from "lucide-react";
import { fmtPct } from "@/lib/format";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{action}</div>
    </div>
  );
}

export function KpiCard({
  label,
  value,
  change,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: string;
  change?: number | null;
  icon: LucideIcon;
  tone?: "blue" | "emerald" | "orange" | "red" | "violet";
}) {
  const tones: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400",
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    orange: "bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400",
    red: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400",
    violet: "bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400",
  };
  return (
    <div className="card p-3.5 sm:p-4">
      <div className="flex items-start justify-between">
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${tones[tone]}`}>
          <Icon size={17} />
        </div>
        {change !== undefined && <Trend change={change} />}
      </div>
      <p className="mt-2.5 truncate text-lg font-semibold tabular-nums sm:mt-3 sm:text-xl">{value}</p>
      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

export function Trend({ change }: { change: number | null }) {
  if (change === null)
    return (
      <span className="flex items-center gap-0.5 text-xs text-slate-400">
        <Minus size={12} />
      </span>
    );
  const up = change > 0;
  const flat = change === 0;
  return (
    <span
      className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium ${
        flat
          ? "bg-slate-100 text-slate-500 dark:bg-slate-800"
          : up
            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            : "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400"
      }`}
    >
      {flat ? <Minus size={12} /> : up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {fmtPct(change)}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`card max-h-[90vh] w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-y-auto p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ProgressBar({ pct, over }: { pct: number; over?: boolean }) {
  const clamped = Math.min(pct, 100);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div
        className={`h-full rounded-full transition-all duration-500 ${
          over ? "bg-red-500" : pct > 85 ? "bg-orange-400" : "bg-primary"
        }`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    won: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    lost: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400",
    pending: "bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${styles[status] ?? "bg-slate-100 text-slate-500"}`}>
      {status}
    </span>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="card flex flex-col items-center justify-center p-10 text-center">
      <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center p-16">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-primary" />
    </div>
  );
}
