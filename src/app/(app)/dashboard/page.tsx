"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  DollarSign,
  TrendingUp,
  Calendar,
  Percent,
  Clock,
  Wallet,
  Target,
  Lightbulb,
  BarChart3,
} from "lucide-react";
import {
  format,
  subDays,
  subMonths,
  startOfMonth,
  startOfWeek,
  isSameMonth,
  isSameDay,
  parseISO,
  isAfter,
  isBefore,
} from "date-fns";
import { KpiCard, PageHeader, Spinner } from "@/components/ui";
import { useTable, useSettings } from "@/lib/useData";
import { salesTotals, sum, pctChange, round2, budgetSummary } from "@/lib/calc";
import { fmtCurrency, fmtHours } from "@/lib/format";
import type { Sale, Expense, BudgetCategory, PayrollEntry, Goal } from "@/lib/types";

const PIE_COLORS = ["#2563EB", "#10B981", "#F97316", "#8B5CF6", "#EC4899", "#06B6D4", "#F59E0B", "#22C55E", "#EF4444", "#64748B"];

export default function DashboardPage() {
  const { data: sales, loading: l1 } = useTable<Sale>("sales");
  const { data: expenses, loading: l2 } = useTable<Expense>("expenses");
  const { data: categories, loading: l3 } = useTable<BudgetCategory>("budget_categories", "created_at");
  const { data: payroll, loading: l4 } = useTable<PayrollEntry>("payroll");
  const { data: goals } = useTable<Goal>("goals", "created_at");
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";
  const showPayroll = settings?.show_payroll ?? false;
  const showBudget = settings?.show_budget ?? false;

  const now = new Date();
  const monthStart = startOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });

  const stats = useMemo(() => {
    const won = sales.filter((s) => s.status === "won");
    const inRange = (dateStr: string, from: Date, to?: Date) => {
      const d = parseISO(dateStr);
      return !isBefore(d, from) && (!to || isBefore(d, to));
    };

    const todaySales = sum(won.filter((s) => isSameDay(parseISO(s.date), now)).map((s) => s.amount));
    const weekSales = sum(won.filter((s) => inRange(s.date, weekStart)).map((s) => s.amount));
    const monthWon = won.filter((s) => inRange(s.date, monthStart));
    const lastMonthWon = won.filter((s) => inRange(s.date, lastMonthStart, monthStart));
    const monthSales = sum(monthWon.map((s) => s.amount));
    const lastMonthSales = sum(lastMonthWon.map((s) => s.amount));
    const monthCommission = sum(monthWon.map((s) => s.commission_earned));
    const lastMonthCommission = sum(lastMonthWon.map((s) => s.commission_earned));

    const monthExpenses = expenses.filter((e) => inRange(e.date, monthStart));
    const budget = budgetSummary(categories, monthExpenses);

    const monthPayroll = payroll.filter((p) => inRange(p.date, monthStart));
    const lastMonthPayroll = payroll.filter((p) => inRange(p.date, lastMonthStart, monthStart));
    const monthHours = sum(monthPayroll.map((p) => p.hours_worked));
    const lastMonthHours = sum(lastMonthPayroll.map((p) => p.hours_worked));
    const monthNetPay = sum(monthPayroll.map((p) => p.net_pay));

    const totals = salesTotals(sales.filter((s) => inRange(s.date, monthStart)));
    const monthIncome = round2(monthNetPay + monthCommission);
    const monthSpent = budget.totalSpent;

    return {
      todaySales,
      weekSales,
      monthSales,
      lastMonthSales,
      monthCommission,
      lastMonthCommission,
      monthHours,
      lastMonthHours,
      monthNetPay,
      monthIncome,
      monthSpent,
      budget,
      avgSale: totals.averageSale,
      winRate: totals.winRate,
      profit: round2(monthIncome - monthSpent),
    };
  }, [sales, expenses, categories, payroll]); // eslint-disable-line react-hooks/exhaustive-deps

  const weeklyChart = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const day = subDays(now, 6 - i);
      const daySales = sales.filter((s) => s.status === "won" && isSameDay(parseISO(s.date), day));
      return { name: format(day, "EEE"), sales: round2(sum(daySales.map((s) => s.amount))) };
    });
  }, [sales]); // eslint-disable-line react-hooks/exhaustive-deps

  const monthlyChart = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const month = subMonths(now, 5 - i);
      const revenue = sum(
        sales.filter((s) => s.status === "won" && isSameMonth(parseISO(s.date), month)).map((s) => s.amount)
      );
      const commission = sum(
        sales.filter((s) => s.status === "won" && isSameMonth(parseISO(s.date), month)).map((s) => s.commission_earned)
      );
      const spent = sum(expenses.filter((e) => isSameMonth(parseISO(e.date), month)).map((e) => e.amount));
      const pay = sum(payroll.filter((p) => isSameMonth(parseISO(p.date), month)).map((p) => p.net_pay));
      return {
        name: format(month, "MMM"),
        revenue: round2(revenue),
        commission: round2(commission),
        income: round2(pay + commission),
        expenses: round2(spent),
      };
    });
  }, [sales, expenses, payroll]); // eslint-disable-line react-hooks/exhaustive-deps

  const budgetPie = useMemo(() => {
    const monthExpenses = expenses.filter((e) => isAfter(parseISO(e.date), subDays(monthStart, 1)));
    return categories
      .map((c) => ({
        name: c.name,
        value: round2(sum(monthExpenses.filter((e) => e.category_id === c.id).map((e) => e.amount))),
      }))
      .filter((c) => c.value > 0);
  }, [categories, expenses]); // eslint-disable-line react-hooks/exhaustive-deps

  const insights = useMemo(() => {
    const list: string[] = [];
    const salesChange = pctChange(stats.monthSales, stats.lastMonthSales);
    if (salesChange !== null && salesChange !== 0)
      list.push(`Sales are ${salesChange > 0 ? "up" : "down"} ${Math.abs(salesChange).toFixed(0)}% vs last month.`);
    const commChange = round2(stats.monthCommission - stats.lastMonthCommission);
    if (commChange !== 0)
      list.push(`Commission is ${commChange > 0 ? "up" : "down"} ${fmtCurrency(Math.abs(commChange), currency)} vs last month.`);
    if (showBudget) {
      const over = stats.budget.perCategory.filter((c) => c.over);
      if (over.length) {
        const names = categories.filter((c) => over.some((o) => o.id === c.id)).map((c) => c.name);
        list.push(`Over budget in: ${names.join(", ")}.`);
      } else if (categories.length) {
        list.push("All budget categories are on track this month.");
      }
    }
    if (showPayroll) {
      const hoursDiff = round2(stats.monthHours - stats.lastMonthHours);
      if (hoursDiff !== 0)
        list.push(`You've worked ${Math.abs(hoursDiff).toFixed(0)} ${hoursDiff > 0 ? "more" : "fewer"} hours than last month.`);
    }
    if (showPayroll && showBudget && stats.profit !== 0)
      list.push(
        stats.profit > 0
          ? `You're ${fmtCurrency(stats.profit, currency)} in profit this month — projected ${fmtCurrency(stats.profit * 12, currency)}/year.`
          : `Spending exceeds income by ${fmtCurrency(Math.abs(stats.profit), currency)} this month.`
      );
    // Best sales day
    const dayTotals = new Map<string, number>();
    sales
      .filter((s) => s.status === "won")
      .forEach((s) => {
        const d = format(parseISO(s.date), "EEEE");
        dayTotals.set(d, (dayTotals.get(d) ?? 0) + s.amount);
      });
    const best = [...dayTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) list.push(`Your best sales day is ${best[0]}.`);
    return list.slice(0, 5);
  }, [stats, categories, sales, currency, showBudget, showPayroll]);

  const salesGoal = goals.find((g) => g.goal_type === "sales");

  if (l1 || l2 || l3 || l4) return <Spinner />;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={format(now, "EEEE, d MMMM yyyy")} />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <KpiCard label="Today's Sales" value={fmtCurrency(stats.todaySales, currency)} icon={DollarSign} tone="blue" />
        <KpiCard label="This Week" value={fmtCurrency(stats.weekSales, currency)} icon={Calendar} tone="violet" />
        <KpiCard
          label="This Month"
          value={fmtCurrency(stats.monthSales, currency)}
          change={pctChange(stats.monthSales, stats.lastMonthSales)}
          icon={TrendingUp}
          tone="emerald"
        />
        <KpiCard
          label="Commission (month)"
          value={fmtCurrency(stats.monthCommission, currency)}
          change={pctChange(stats.monthCommission, stats.lastMonthCommission)}
          icon={Percent}
          tone="orange"
        />
        {showPayroll && (
          <KpiCard
            label="Hours Worked (month)"
            value={fmtHours(stats.monthHours)}
            change={pctChange(stats.monthHours, stats.lastMonthHours)}
            icon={Clock}
            tone="blue"
          />
        )}
        <KpiCard label="Average Sale" value={fmtCurrency(stats.avgSale, currency)} icon={BarChart3} tone="violet" />
        <KpiCard label="Win Rate" value={`${stats.winRate.toFixed(0)}%`} icon={Target} tone="emerald" />
        {showBudget && (
          <KpiCard
            label="Budget Remaining"
            value={fmtCurrency(stats.budget.totalRemaining, currency)}
            icon={Wallet}
            tone={stats.budget.totalRemaining < 0 ? "red" : "orange"}
          />
        )}
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <div className="card mt-6 p-5">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb size={16} className="text-orange-500" />
            <h2 className="text-sm font-semibold">Insights</h2>
          </div>
          <ul className="grid gap-2 text-sm text-slate-600 md:grid-cols-2 dark:text-slate-300">
            {insights.map((i, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                {i}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sales goal progress */}
      {salesGoal && (
        <div className="card mt-6 p-5">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold">{salesGoal.name}</span>
            <span className="text-slate-500">
              {fmtCurrency(stats.monthSales, currency)} / {fmtCurrency(salesGoal.target_amount, currency)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-700"
              style={{ width: `${Math.min((stats.monthSales / salesGoal.target_amount) * 100, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {((stats.monthSales / salesGoal.target_amount) * 100).toFixed(0)}% of monthly target
          </p>
        </div>
      )}

      {/* Charts */}
      <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
        <ChartCard title="Sales — last 7 days">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={weeklyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" tickFormatter={(v) => fmtCurrency(v, currency, true)} />
              <Tooltip formatter={(v: number) => fmtCurrency(v, currency)} />
              <Bar dataKey="sales" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Revenue & commission — 6 months">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={monthlyChart}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" tickFormatter={(v) => fmtCurrency(v, currency, true)} />
              <Tooltip formatter={(v: number) => fmtCurrency(v, currency)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="revenue" stroke="#2563EB" fill="url(#rev)" strokeWidth={2} />
              <Area type="monotone" dataKey="commission" stroke="#10B981" fill="none" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {showPayroll && showBudget && (
          <ChartCard title="Income vs expenses — 6 months">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" tickFormatter={(v) => fmtCurrency(v, currency, true)} />
                <Tooltip formatter={(v: number) => fmtCurrency(v, currency)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" fill="#10B981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" fill="#F97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {showBudget && (
          <ChartCard title="Spending by category — this month">
            {budgetPie.length ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={budgetPie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                    {budgetPie.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmtCurrency(v, currency)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">No expenses recorded this month.</p>
            )}
          </ChartCard>
        )}
      </div>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      {children}
    </div>
  );
}
