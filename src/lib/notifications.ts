/**
 * Notification generation. Pure function over already-loaded data — unit tested.
 */
import { addMonths, differenceInCalendarDays, parseISO, startOfMonth } from "date-fns";
import { budgetSummary, sum, round2 } from "./calc";
import type { Sale, Expense, BudgetCategory, PayrollEntry, Goal } from "./types";

export type NotificationLevel = "info" | "success" | "warning" | "danger";

export interface AppNotification {
  id: string;
  level: NotificationLevel;
  title: string;
  detail: string;
  href: string;
}

export interface NotificationInput {
  sales: Sale[];
  expenses: Expense[];
  categories: BudgetCategory[];
  payroll: PayrollEntry[];
  goals: Goal[];
  now: Date;
  /** Module visibility — hidden modules produce no notifications. Default true. */
  includeBudget?: boolean;
  includePayroll?: boolean;
}

/** Recurring bills due within the next `windowDays`, based on last occurrence + 1 month. */
export function upcomingBills(expenses: Expense[], now: Date, windowDays = 7): { description: string; due: Date; amount: number }[] {
  const latest = new Map<string, Expense>();
  for (const e of expenses.filter((x) => x.is_recurring)) {
    const key = e.description.toLowerCase().trim();
    const prev = latest.get(key);
    if (!prev || parseISO(e.date) > parseISO(prev.date)) latest.set(key, e);
  }
  const out: { description: string; due: Date; amount: number }[] = [];
  for (const e of latest.values()) {
    let due = addMonths(parseISO(e.date), 1);
    // roll forward if we're already past the next occurrence
    while (differenceInCalendarDays(due, now) < 0) due = addMonths(due, 1);
    const days = differenceInCalendarDays(due, now);
    if (days >= 0 && days <= windowDays) out.push({ description: e.description, due, amount: e.amount });
  }
  return out.sort((a, b) => a.due.getTime() - b.due.getTime());
}

export function buildNotifications({
  sales,
  expenses,
  categories,
  payroll,
  goals,
  now,
  includeBudget = true,
  includePayroll = true,
}: NotificationInput): AppNotification[] {
  const list: AppNotification[] = [];
  const monthStart = startOfMonth(now);
  const monthExpenses = expenses.filter((e) => parseISO(e.date) >= monthStart);

  // Budget exceeded / nearly exceeded
  const budget = budgetSummary(includeBudget ? categories : [], monthExpenses);
  for (const c of budget.perCategory) {
    const cat = categories.find((x) => x.id === c.id);
    if (!cat) continue;
    if (c.over) {
      list.push({
        id: `over-${c.id}`,
        level: "danger",
        title: `${cat.name} over budget`,
        detail: `Spent ${money(c.spent)} of ${money(cat.monthly_budget)} (${c.pctUsed.toFixed(0)}%).`,
        href: "/budget",
      });
    } else if (c.pctUsed >= 85 && cat.monthly_budget > 0) {
      list.push({
        id: `near-${c.id}`,
        level: "warning",
        title: `${cat.name} nearly at budget`,
        detail: `${c.pctUsed.toFixed(0)}% used — ${money(c.remaining)} left this month.`,
        href: "/budget",
      });
    }
  }

  // Upcoming bills (next 7 days)
  for (const b of includeBudget ? upcomingBills(expenses, now) : []) {
    const days = differenceInCalendarDays(b.due, now);
    list.push({
      id: `bill-${b.description}`,
      level: "info",
      title: `${b.description} due ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`,
      detail: `Approximately ${money(b.amount)}, based on last month.`,
      href: "/calendar",
    });
  }

  // Sales / commission targets
  const monthWon = sales.filter((s) => s.status === "won" && parseISO(s.date) >= monthStart);
  const monthSales = round2(sum(monthWon.map((s) => s.amount)));
  const monthCommission = round2(sum(monthWon.map((s) => s.commission_earned)));
  for (const g of goals) {
    if (g.period !== "monthly" || g.target_amount <= 0) continue;
    const current = g.goal_type === "sales" ? monthSales : g.goal_type === "commission" ? monthCommission : null;
    if (current === null) continue;
    if (current >= g.target_amount) {
      list.push({
        id: `goal-hit-${g.id}`,
        level: "success",
        title: `${g.name} reached 🎉`,
        detail: `${money(current)} of ${money(g.target_amount)} this month.`,
        href: "/goals",
      });
    } else {
      const dayOfMonth = now.getDate();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const expected = (g.target_amount * dayOfMonth) / daysInMonth;
      if (current < expected * 0.7 && dayOfMonth >= 7) {
        list.push({
          id: `goal-behind-${g.id}`,
          level: "warning",
          title: `${g.name} behind pace`,
          detail: `${money(current)} so far — on pace for ${money(round2((current / dayOfMonth) * daysInMonth))} of ${money(g.target_amount)}.`,
          href: "/goals",
        });
      }
    }
  }

  // No pay logged recently
  if (includePayroll && payroll.length) {
    const lastPay = payroll
      .map((p) => parseISO(p.date))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    const days = differenceInCalendarDays(now, lastPay);
    if (days >= 14) {
      list.push({
        id: "pay-stale",
        level: "info",
        title: "No pay logged recently",
        detail: `Last payroll entry was ${days} days ago.`,
        href: "/payroll",
      });
    }
  }

  const order: Record<NotificationLevel, number> = { danger: 0, warning: 1, success: 2, info: 3 };
  return list.sort((a, b) => order[a.level] - order[b.level]);
}

function money(n: number): string {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n || 0);
}
