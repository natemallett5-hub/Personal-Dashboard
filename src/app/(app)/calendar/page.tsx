"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  parseISO,
  format,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader, Spinner } from "@/components/ui";
import { useTable, useSettings } from "@/lib/useData";
import { upcomingBills } from "@/lib/notifications";
import { fmtCurrency } from "@/lib/format";
import { sum, round2 } from "@/lib/calc";
import type { Sale, Expense, PayrollEntry, Goal } from "@/lib/types";

interface DayEvent {
  kind: "won" | "lost" | "pending" | "pay" | "bill" | "expense" | "goal";
  label: string;
  amount?: number;
}

const KIND_STYLES: Record<DayEvent["kind"], string> = {
  won: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400",
  lost: "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400",
  pending: "bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-400",
  pay: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400",
  bill: "bg-yellow-50 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-400",
  expense: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  goal: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-400",
};

export default function CalendarPage() {
  const { data: sales, loading: l1 } = useTable<Sale>("sales");
  const { data: expenses, loading: l2 } = useTable<Expense>("expenses");
  const { data: payroll, loading: l3 } = useTable<PayrollEntry>("payroll");
  const { data: goals } = useTable<Goal>("goals", "created_at");
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";
  const showPayroll = settings?.show_payroll ?? false;
  const showBudget = settings?.show_budget ?? false;

  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const days = useMemo(() => {
    const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    // Projected bills for the visible month (based on recurring history)
    const bills = upcomingBills(expenses, gridStart, 45);

    return eachDayOfInterval({ start: gridStart, end: gridEnd }).map((day) => {
      const events: DayEvent[] = [];

      sales
        .filter((s) => isSameDay(parseISO(s.date), day))
        .forEach((s) =>
          events.push({
            kind: s.status,
            label: s.client_name,
            amount: s.amount,
          })
        );

      if (showPayroll)
        payroll
          .filter((p) => isSameDay(parseISO(p.date), day))
          .forEach((p) => events.push({ kind: "pay", label: "Pay", amount: p.net_pay }));

      if (showBudget) {
        expenses
          .filter((e) => e.is_recurring && isSameDay(parseISO(e.date), day))
          .forEach((e) => events.push({ kind: "bill", label: e.description, amount: e.amount }));

        // Projected upcoming bills (future occurrences that don't exist as records yet)
        bills
          .filter((b) => isSameDay(b.due, day) && day > new Date())
          .forEach((b) => events.push({ kind: "bill", label: `${b.description} (due)`, amount: b.amount }));
      }

      goals
        .filter((g) => g.deadline && isSameDay(parseISO(g.deadline), day))
        .forEach((g) => events.push({ kind: "goal", label: `⚑ ${g.name}` }));

      return { day, events };
    });
  }, [month, sales, expenses, payroll, goals, showPayroll, showBudget]);

  const monthTotals = useMemo(() => {
    const inMonth = (d: string) => isSameMonth(parseISO(d), month);
    return {
      sales: round2(sum(sales.filter((s) => s.status === "won" && inMonth(s.date)).map((s) => s.amount))),
      pay: round2(sum(payroll.filter((p) => inMonth(p.date)).map((p) => p.net_pay))),
      spent: round2(sum(expenses.filter((e) => inMonth(e.date)).map((e) => e.amount))),
    };
  }, [month, sales, expenses, payroll]);

  if (l1 || l2 || l3) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle={[
          `Sales ${fmtCurrency(monthTotals.sales, currency)}`,
          showPayroll ? `Pay ${fmtCurrency(monthTotals.pay, currency)}` : null,
          showBudget ? `Spent ${fmtCurrency(monthTotals.spent, currency)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        action={
          <div className="flex items-center gap-2">
            <button className="btn-ghost !px-2.5" onClick={() => setMonth(subMonths(month, 1))}>
              <ChevronLeft size={16} />
            </button>
            <button className="btn-ghost" onClick={() => setMonth(startOfMonth(new Date()))}>
              {format(month, "MMMM yyyy")}
            </button>
            <button className="btn-ghost !px-2.5" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight size={16} />
            </button>
          </div>
        }
      />

      <div className="card overflow-x-auto">
        <div className="min-w-[600px]">
        <div className="grid grid-cols-7 border-b border-slate-200 text-center text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map(({ day, events }, i) => (
            <div
              key={i}
              className={`min-h-20 border-b border-r border-slate-100 p-1.5 sm:min-h-24 dark:border-slate-800/60 ${
                isSameMonth(day, month) ? "" : "bg-slate-50/60 opacity-50 dark:bg-slate-900/40"
              }`}
            >
              <div
                className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                  isToday(day) ? "bg-primary font-semibold text-white" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {events.slice(0, 3).map((e, j) => (
                  <div
                    key={j}
                    title={e.amount ? `${e.label} — ${fmtCurrency(e.amount, currency)}` : e.label}
                    className={`truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight ${KIND_STYLES[e.kind]}`}
                  >
                    {e.label}
                    {e.amount ? ` · ${fmtCurrency(e.amount, currency, true)}` : ""}
                  </div>
                ))}
                {events.length > 3 && (
                  <div className="px-1 text-[10px] text-slate-400">+{events.length - 3} more</div>
                )}
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
        <LegendDot className="bg-emerald-400" label="Won" />
        <LegendDot className="bg-red-400" label="Lost" />
        <LegendDot className="bg-orange-400" label="Pending" />
        {showPayroll && <LegendDot className="bg-blue-400" label="Paydays" />}
        {showBudget && <LegendDot className="bg-yellow-400" label="Bills / recurring" />}
        <LegendDot className="bg-violet-400" label="Goal deadlines" />
      </div>
    </div>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${className}`} />
      {label}
    </span>
  );
}
