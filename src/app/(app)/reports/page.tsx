"use client";

import { useMemo, useState } from "react";
import {
  startOfDay,
  startOfWeek,
  startOfMonth,
  startOfQuarter,
  startOfYear,
  endOfDay,
  parseISO,
  format,
} from "date-fns";
import { Download, DollarSign, TrendingDown, Percent, Clock } from "lucide-react";
import { PageHeader, KpiCard, Spinner } from "@/components/ui";
import { useTable, useSettings } from "@/lib/useData";
import { salesTotals, sum, round2 } from "@/lib/calc";
import { fmtCurrency, fmtHours } from "@/lib/format";
import { exportCsv } from "@/lib/csv";
import { exportReportPdf, exportReportXlsx } from "@/lib/exportReport";
import type { Sale, Expense, PayrollEntry, BudgetCategory } from "@/lib/types";

type Period = "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom";

export default function ReportsPage() {
  const { data: sales, loading: l1 } = useTable<Sale>("sales");
  const { data: expenses, loading: l2 } = useTable<Expense>("expenses");
  const { data: payroll, loading: l3 } = useTable<PayrollEntry>("payroll");
  const { data: categories } = useTable<BudgetCategory>("budget_categories", "created_at");
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";
  const showPayroll = settings?.show_payroll ?? false;
  const showBudget = settings?.show_budget ?? false;

  const [period, setPeriod] = useState<Period>("monthly");
  const [customFrom, setCustomFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [customTo, setCustomTo] = useState(format(new Date(), "yyyy-MM-dd"));

  const range = useMemo(() => {
    const now = new Date();
    switch (period) {
      case "daily":
        return { from: startOfDay(now), to: endOfDay(now) };
      case "weekly":
        return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfDay(now) };
      case "monthly":
        return { from: startOfMonth(now), to: endOfDay(now) };
      case "quarterly":
        return { from: startOfQuarter(now), to: endOfDay(now) };
      case "yearly":
        return { from: startOfYear(now), to: endOfDay(now) };
      case "custom":
        return { from: startOfDay(parseISO(customFrom)), to: endOfDay(parseISO(customTo)) };
    }
  }, [period, customFrom, customTo]);

  const report = useMemo(() => {
    const inRange = (d: string) => {
      const date = parseISO(d);
      return date >= range.from && date <= range.to;
    };
    const rSales = sales.filter((s) => inRange(s.date));
    const rExpenses = expenses.filter((e) => inRange(e.date));
    const rPayroll = payroll.filter((p) => inRange(p.date));

    const totals = salesTotals(rSales);
    const totalExpenses = round2(sum(rExpenses.map((e) => e.amount)));
    const netPay = round2(sum(rPayroll.map((p) => p.net_pay)));
    const hours = round2(sum(rPayroll.map((p) => p.hours_worked)));
    const income = round2((showPayroll ? netPay : 0) + totals.totalCommission);

    // Top clients
    const clientMap = new Map<string, number>();
    rSales.filter((s) => s.status === "won").forEach((s) => {
      clientMap.set(s.client_name, (clientMap.get(s.client_name) ?? 0) + s.amount);
    });
    const topClients = [...clientMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    // Top products
    const productMap = new Map<string, number>();
    rSales.filter((s) => s.status === "won" && s.product).forEach((s) => {
      productMap.set(s.product!, (productMap.get(s.product!) ?? 0) + s.amount);
    });
    const topProducts = [...productMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    // Largest expenses
    const largestExpenses = [...rExpenses].sort((a, b) => b.amount - a.amount).slice(0, 5);

    // Expenses by category
    const byCategory = categories
      .map((c) => ({
        name: c.name,
        total: round2(sum(rExpenses.filter((e) => e.category_id === c.id).map((e) => e.amount))),
      }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);

    return {
      totals,
      totalExpenses,
      netPay,
      hours,
      income,
      profit: round2(income - totalExpenses),
      topClients,
      topProducts,
      largestExpenses,
      byCategory,
      counts: { sales: rSales.length, expenses: rExpenses.length, shifts: rPayroll.length },
      rSales,
      rExpenses,
      rPayroll,
    };
  }, [sales, expenses, payroll, categories, range, showPayroll]);

  const exportData = () => ({
    periodLabel: `${format(range.from, "d MMM yyyy")} — ${format(range.to, "d MMM yyyy")}`,
    currency,
    summary: [
      { metric: "Sales revenue (won)", value: fmtCurrency(report.totals.totalRevenue, currency) },
      { metric: "Commission earned", value: fmtCurrency(report.totals.totalCommission, currency) },
      { metric: "Win rate", value: `${report.totals.winRate.toFixed(0)}%` },
      { metric: "Average sale", value: fmtCurrency(report.totals.averageSale, currency) },
      { metric: "Largest sale", value: fmtCurrency(report.totals.largestSale, currency) },
      ...(showBudget ? [{ metric: "Total expenses", value: fmtCurrency(report.totalExpenses, currency) }] : []),
      ...(showPayroll
        ? [
            { metric: "Net pay", value: fmtCurrency(report.netPay, currency) },
            { metric: "Hours worked", value: fmtHours(report.hours) },
          ]
        : []),
      { metric: "Total income", value: fmtCurrency(report.income, currency) },
      ...(showBudget ? [{ metric: "Profit", value: fmtCurrency(report.profit, currency) }] : []),
    ],
    sales: report.rSales,
    expenses: showBudget ? report.rExpenses : [],
    payroll: showPayroll ? report.rPayroll : [],
    categoryName: (id: string | null) => categories.find((c) => c.id === id)?.name ?? "—",
  });

  const exportReport = () => {
    exportCsv(`report-${period}-${format(new Date(), "yyyy-MM-dd")}.csv`, [
      { Metric: "Period", Value: `${format(range.from, "yyyy-MM-dd")} to ${format(range.to, "yyyy-MM-dd")}` },
      { Metric: "Sales Revenue (won)", Value: report.totals.totalRevenue },
      { Metric: "Commission Earned", Value: report.totals.totalCommission },
      { Metric: "Win Rate %", Value: report.totals.winRate },
      { Metric: "Average Sale", Value: report.totals.averageSale },
      { Metric: "Largest Sale", Value: report.totals.largestSale },
      { Metric: "Total Expenses", Value: report.totalExpenses },
      { Metric: "Net Pay", Value: report.netPay },
      { Metric: "Hours Worked", Value: report.hours },
      { Metric: "Total Income (net pay + commission)", Value: report.income },
      { Metric: "Profit", Value: report.profit },
    ]);
  };

  if (l1 || l2 || l3) return <Spinner />;

  const periods: { id: Period; label: string }[] = [
    { id: "daily", label: "Today" },
    { id: "weekly", label: "This week" },
    { id: "monthly", label: "This month" },
    { id: "quarterly", label: "Quarter" },
    { id: "yearly", label: "Year" },
    { id: "custom", label: "Custom" },
  ];

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle={`${format(range.from, "d MMM yyyy")} — ${format(range.to, "d MMM yyyy")}`}
        action={
          <div className="flex gap-2">
            <button onClick={exportReport} className="btn-ghost">
              <Download size={16} /> CSV
            </button>
            <button onClick={() => exportReportXlsx(exportData())} className="btn-ghost">
              <Download size={16} /> Excel
            </button>
            <button onClick={() => exportReportPdf(exportData())} className="btn-primary">
              <Download size={16} /> PDF
            </button>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        {periods.map((p) => (
          <button
            key={p.id}
            onClick={() => setPeriod(p.id)}
            className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              period === p.id
                ? "bg-primary text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {p.label}
          </button>
        ))}
        {period === "custom" && (
          <div className="flex items-center gap-2">
            <input type="date" className="input !w-auto" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            <span className="text-slate-400">→</span>
            <input type="date" className="input !w-auto" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </div>
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <KpiCard label="Income" value={fmtCurrency(report.income, currency)} icon={DollarSign} tone="emerald" />
        {showBudget && (
          <KpiCard label="Expenses" value={fmtCurrency(report.totalExpenses, currency)} icon={TrendingDown} tone="orange" />
        )}
        {showBudget && (
          <KpiCard
            label="Profit"
            value={fmtCurrency(report.profit, currency)}
            icon={Percent}
            tone={report.profit >= 0 ? "blue" : "red"}
          />
        )}
        {showPayroll && <KpiCard label="Hours Worked" value={fmtHours(report.hours)} icon={Clock} tone="violet" />}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ReportCard title="Sales summary">
          <Row label="Sales recorded" value={String(report.counts.sales)} />
          <Row label="Revenue (won)" value={fmtCurrency(report.totals.totalRevenue, currency)} />
          <Row label="Commission earned" value={fmtCurrency(report.totals.totalCommission, currency)} />
          <Row label="Average sale" value={fmtCurrency(report.totals.averageSale, currency)} />
          <Row label="Largest sale" value={fmtCurrency(report.totals.largestSale, currency)} />
          <Row label="Win rate" value={`${report.totals.winRate.toFixed(0)}%`} />
        </ReportCard>

        {showPayroll && (
          <ReportCard title="Payroll summary">
            <Row label="Shifts" value={String(report.counts.shifts)} />
            <Row label="Hours worked" value={fmtHours(report.hours)} />
            <Row label="Net pay" value={fmtCurrency(report.netPay, currency)} />
            <Row
              label="Avg hourly (net)"
              value={report.hours ? `${fmtCurrency(round2(report.netPay / report.hours), currency)}/h` : "—"}
            />
          </ReportCard>
        )}

        <ReportCard title="Top clients">
          {report.topClients.length ? (
            report.topClients.map(([name, total]) => <Row key={name} label={name} value={fmtCurrency(total, currency)} />)
          ) : (
            <Empty />
          )}
        </ReportCard>

        <ReportCard title="Top products">
          {report.topProducts.length ? (
            report.topProducts.map(([name, total]) => <Row key={name} label={name} value={fmtCurrency(total, currency)} />)
          ) : (
            <Empty />
          )}
        </ReportCard>

        {showBudget && (
          <ReportCard title="Spending by category">
            {report.byCategory.length ? (
              report.byCategory.map((c) => <Row key={c.name} label={c.name} value={fmtCurrency(c.total, currency)} />)
            ) : (
              <Empty />
            )}
          </ReportCard>
        )}

        {showBudget && (
          <ReportCard title="Largest expenses">
            {report.largestExpenses.length ? (
              report.largestExpenses.map((e) => (
                <Row key={e.id} label={`${e.description} (${format(parseISO(e.date), "d MMM")})`} value={fmtCurrency(e.amount, currency)} />
              ))
            ) : (
              <Empty />
            )}
          </ReportCard>
        )}
      </div>
    </div>
  );
}

function ReportCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm">
      <span className="text-slate-600 dark:text-slate-300">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function Empty() {
  return <p className="py-4 text-center text-sm text-slate-400">No data for this period.</p>;
}
