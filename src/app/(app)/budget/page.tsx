"use client";

import { useMemo, useState } from "react";
import { startOfMonth, parseISO, isBefore, format } from "date-fns";
import { Plus, Wallet, TrendingDown, AlertTriangle, PiggyBank, Pencil, Trash2, Download } from "lucide-react";
import { PageHeader, KpiCard, Modal, ProgressBar, Spinner } from "@/components/ui";
import { useTable, useSettings, useRefresh } from "@/lib/useData";
import { createClient } from "@/lib/supabase/client";
import { budgetSummary, categorySpend, round2 } from "@/lib/calc";
import { fmtCurrency, fmtDate } from "@/lib/format";
import { exportCsv } from "@/lib/csv";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import type { BudgetCategory, Expense } from "@/lib/types";

export default function BudgetPage() {
  const [refreshKey, refresh] = useRefresh();
  const { data: categories, loading: l1 } = useTable<BudgetCategory>("budget_categories", "created_at", refreshKey);
  const { data: expenses, loading: l2 } = useTable<Expense>("expenses", "date", refreshKey);
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";
  const dateFormat = settings?.date_format ?? "DD/MM/YYYY";

  const [expenseModal, setExpenseModal] = useState(false);
  const [categoryModal, setCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const monthStart = startOfMonth(new Date());
  const monthExpenses = useMemo(
    () => expenses.filter((e) => !isBefore(parseISO(e.date), monthStart)),
    [expenses] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const summary = useMemo(() => budgetSummary(categories, monthExpenses), [categories, monthExpenses]);

  const removeExpense = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    await createClient().from("expenses").delete().eq("id", id);
    refresh();
  };

  const removeCategory = async (id: string) => {
    if (!confirm("Delete this category? Its expenses will be kept but uncategorised.")) return;
    await createClient().from("budget_categories").delete().eq("id", id);
    refresh();
  };

  if (l1 || l2) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Budget"
        subtitle={`${format(new Date(), "MMMM yyyy")} — ${categories.length} categories`}
        action={
          <div className="flex gap-2">
            <button
              onClick={() =>
                exportCsv(
                  "expenses.csv",
                  expenses.map((e) => ({
                    Date: e.date,
                    Category: categories.find((c) => c.id === e.category_id)?.name ?? "",
                    Description: e.description,
                    Amount: e.amount,
                    "Payment Method": e.payment_method ?? "",
                    Recurring: e.is_recurring ? "Yes" : "No",
                  }))
                )
              }
              className="btn-ghost"
            >
              <Download size={16} /> CSV
            </button>
            <button onClick={() => { setEditingCategory(null); setCategoryModal(true); }} className="btn-ghost">
              <Plus size={16} /> Category
            </button>
            <button onClick={() => { setEditingExpense(null); setExpenseModal(true); }} className="btn-primary">
              <Plus size={16} /> Expense
            </button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <KpiCard label="Total Budget" value={fmtCurrency(summary.totalBudget, currency)} icon={Wallet} tone="blue" />
        <KpiCard label="Spent This Month" value={fmtCurrency(summary.totalSpent, currency)} icon={TrendingDown} tone="orange" />
        <KpiCard
          label="Remaining"
          value={fmtCurrency(summary.totalRemaining, currency)}
          icon={PiggyBank}
          tone={summary.totalRemaining < 0 ? "red" : "emerald"}
        />
        <KpiCard
          label="Overspent Categories"
          value={String(summary.overspentCount)}
          icon={AlertTriangle}
          tone={summary.overspentCount ? "red" : "emerald"}
        />
      </div>

      {/* Category cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const spent = categorySpend(cat.id, monthExpenses);
          const pct = cat.monthly_budget > 0 ? round2((spent / cat.monthly_budget) * 100) : 0;
          const over = spent > cat.monthly_budget;
          return (
            <div key={cat.id} className="card group p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="text-sm font-medium">{cat.name}</span>
                </div>
                <div className="flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    onClick={() => { setEditingCategory(cat); setCategoryModal(true); }}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                    onClick={() => removeCategory(cat.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <ProgressBar pct={pct} over={over} />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {fmtCurrency(spent, currency)} of {fmtCurrency(cat.monthly_budget, currency)}
                </span>
                <span className={over ? "font-medium text-red-500" : ""}>
                  {over ? `${fmtCurrency(spent - cat.monthly_budget, currency)} over` : `${pct.toFixed(0)}%`}
                </span>
              </div>
            </div>
          );
        })}
        {!categories.length && (
          <p className="col-span-full py-10 text-center text-sm text-slate-500">No categories yet — add one to start budgeting.</p>
        )}
      </div>

      {/* Recent expenses */}
      <div className="card mt-6 overflow-hidden">
        <h2 className="border-b border-slate-200 p-4 text-sm font-semibold dark:border-slate-800">Recent expenses</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {expenses.slice(0, 15).map((e) => {
                const cat = categories.find((c) => c.id === e.category_id);
                return (
                  <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800/50 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(e.date, dateFormat)}</td>
                    <td className="px-4 py-3">
                      {cat ? (
                        <span className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                          {cat.name}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {e.description}
                      {e.is_recurring && (
                        <span className="ml-2 rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
                          recurring
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{e.payment_method ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{fmtCurrency(e.amount, currency)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          onClick={() => { setEditingExpense(e); setExpenseModal(true); }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                          onClick={() => removeExpense(e.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!expenses.length && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    No expenses recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={expenseModal} onClose={() => setExpenseModal(false)} title={editingExpense ? "Edit expense" : "New expense"}>
        <ExpenseForm
          key={editingExpense?.id ?? "new"}
          categories={categories}
          editing={editingExpense}
          onSaved={() => { setExpenseModal(false); refresh(); }}
        />
      </Modal>
      <Modal open={categoryModal} onClose={() => setCategoryModal(false)} title={editingCategory ? "Edit category" : "New category"}>
        <CategoryForm
          key={editingCategory?.id ?? "new"}
          editing={editingCategory}
          onSaved={() => { setCategoryModal(false); refresh(); }}
        />
      </Modal>
    </div>
  );
}

// ---------- Forms ----------

const expenseSchema = z.object({
  date: z.string().min(1, "Required"),
  category_id: z.string().min(1, "Required"),
  description: z.string().min(1, "Required"),
  amount: z.coerce.number().min(0.01, "Must be > 0"),
  payment_method: z.string().optional(),
  is_recurring: z.boolean().optional(),
  notes: z.string().optional(),
});
type ExpenseFormData = z.infer<typeof expenseSchema>;

function ExpenseForm({
  categories,
  editing,
  onSaved,
}: {
  categories: BudgetCategory[];
  editing?: Expense | null;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: editing
      ? {
          date: editing.date,
          category_id: editing.category_id ?? "",
          description: editing.description,
          amount: editing.amount,
          payment_method: editing.payment_method ?? "",
          is_recurring: editing.is_recurring,
          notes: editing.notes ?? "",
        }
      : { date: new Date().toISOString().slice(0, 10), is_recurring: false },
  });

  const onSubmit = async (data: ExpenseFormData) => {
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const payload = {
      ...data,
      payment_method: data.payment_method || null,
      notes: data.notes || null,
      is_recurring: !!data.is_recurring,
      user_id: userData.user.id,
    };
    const { error } = editing
      ? await supabase.from("expenses").update(payload).eq("id", editing.id)
      : await supabase.from("expenses").insert(payload);
    if (error) setError(error.message);
    else onSaved();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label">Date</label>
        <input type="date" className="input" {...register("date")} />
      </div>
      <div>
        <label className="label">Category</label>
        <select className="input" {...register("category_id")}>
          <option value="">Select…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {errors.category_id && <p className="mt-1 text-xs text-red-500">{errors.category_id.message}</p>}
      </div>
      <div className="sm:col-span-2">
        <label className="label">Description</label>
        <input className="input" placeholder="Groceries" {...register("description")} />
        {errors.description && <p className="mt-1 text-xs text-red-500">{errors.description.message}</p>}
      </div>
      <div>
        <label className="label">Amount</label>
        <input type="number" step="0.01" className="input" {...register("amount")} />
        {errors.amount && <p className="mt-1 text-xs text-red-500">{errors.amount.message}</p>}
      </div>
      <div>
        <label className="label">Payment method</label>
        <select className="input" {...register("payment_method")}>
          <option value="">—</option>
          <option>Card</option>
          <option>Cash</option>
          <option>Bank Transfer</option>
          <option>Direct Debit</option>
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" className="h-4 w-4 rounded accent-blue-600" {...register("is_recurring")} />
        Recurring expense
      </label>
      {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add expense"}
        </button>
      </div>
    </form>
  );
}

const categorySchema = z.object({
  name: z.string().min(1, "Required"),
  monthly_budget: z.coerce.number().min(0),
  color: z.string(),
});
type CategoryFormData = z.infer<typeof categorySchema>;

function CategoryForm({ editing, onSaved }: { editing: BudgetCategory | null; onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormData>({
    resolver: zodResolver(categorySchema),
    defaultValues: editing
      ? { name: editing.name, monthly_budget: editing.monthly_budget, color: editing.color }
      : { color: "#2563EB", monthly_budget: 0 },
  });

  const onSubmit = async (data: CategoryFormData) => {
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error } = editing
      ? await supabase.from("budget_categories").update(data).eq("id", editing.id)
      : await supabase.from("budget_categories").insert({ ...data, user_id: userData.user.id });
    if (error) setError(error.message);
    else onSaved();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="label">Name</label>
        <input className="input" placeholder="Fuel" {...register("name")} />
        {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
      </div>
      <div>
        <label className="label">Monthly budget</label>
        <input type="number" step="0.01" className="input" {...register("monthly_budget")} />
      </div>
      <div>
        <label className="label">Colour</label>
        <input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-slate-300 dark:border-slate-700" {...register("color")} />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button className="btn-primary w-full" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add category"}
      </button>
    </form>
  );
}
