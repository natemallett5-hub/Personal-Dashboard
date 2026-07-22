"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, AlertTriangle, CheckCircle2, Info, AlertOctagon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { buildNotifications, type AppNotification } from "@/lib/notifications";
import type { Sale, Expense, BudgetCategory, PayrollEntry, Goal } from "@/lib/types";

const ICONS = {
  danger: <AlertOctagon size={15} className="text-red-500" />,
  warning: <AlertTriangle size={15} className="text-orange-500" />,
  success: <CheckCircle2 size={15} className="text-emerald-500" />,
  info: <Info size={15} className="text-blue-500" />,
};

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const [sales, expenses, categories, payroll, goals, settingsRes] = await Promise.all([
        supabase.from("sales").select("*"),
        supabase.from("expenses").select("*"),
        supabase.from("budget_categories").select("*"),
        supabase.from("payroll").select("*"),
        supabase.from("goals").select("*"),
        supabase.from("settings").select("*").maybeSingle(),
      ]);
      setItems(
        buildNotifications({
          sales: (sales.data as Sale[]) ?? [],
          expenses: (expenses.data as Expense[]) ?? [],
          categories: (categories.data as BudgetCategory[]) ?? [],
          payroll: (payroll.data as PayrollEntry[]) ?? [],
          goals: (goals.data as Goal[]) ?? [],
          now: new Date(),
          includeBudget: settingsRes.data?.show_budget ?? false,
          includePayroll: settingsRes.data?.show_payroll ?? false,
        })
      );
    })();
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const urgent = items.filter((i) => i.level === "danger" || i.level === "warning").length;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        title="Notifications"
      >
        <Bell size={18} />
        {items.length > 0 && (
          <span
            className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white ${
              urgent ? "bg-red-500" : "bg-primary"
            }`}
          >
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute bottom-0 left-full z-50 ml-3 max-h-96 w-80 max-w-[calc(100vw-19rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <p className="px-2 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">Notifications</p>
          {items.length === 0 && <p className="p-4 text-center text-sm text-slate-400">All clear — nothing needs attention.</p>}
          {items.map((n) => (
            <Link
              key={n.id}
              href={n.href}
              onClick={() => setOpen(false)}
              className="flex gap-2.5 rounded-xl p-2.5 transition hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span className="mt-0.5 shrink-0">{ICONS[n.level]}</span>
              <span>
                <span className="block text-sm font-medium leading-snug">{n.title}</span>
                <span className="block text-xs leading-snug text-slate-500 dark:text-slate-400">{n.detail}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
