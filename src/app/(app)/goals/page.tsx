"use client";

import { useMemo, useState } from "react";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  parseISO,
  format,
} from "date-fns";
import { Plus, Target, Pencil, Trash2, TrendingUp, Clock, PiggyBank, Percent } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { PageHeader, Modal, Spinner } from "@/components/ui";
import { useTable, useSettings, useRefresh } from "@/lib/useData";
import { createClient } from "@/lib/supabase/client";
import { goalProgress } from "@/lib/goals";
import { sum, round2 } from "@/lib/calc";
import { fmtCurrency, fmtHours } from "@/lib/format";
import type { Goal, Sale, Expense, BudgetCategory, PayrollEntry } from "@/lib/types";

const TYPE_META: Record<string, { label: string; icon: typeof Target; money: boolean }> = {
  sales: { label: "Sales revenue", icon: TrendingUp, money: true },
  commission: { label: "Commission", icon: Percent, money: true },
  savings: { label: "Savings", icon: PiggyBank, money: true },
  hours: { label: "Hours worked", icon: Clock, money: false },
  custom: { label: "Custom", icon: Target, money: true },
};

export default function GoalsPage() {
  const [refreshKey, refresh] = useRefresh();
  const { data: goals, loading: l1 } = useTable<Goal>("goals", "created_at", refreshKey);
  const { data: sales, loading: l2 } = useTable<Sale>("sales");
  const { data: expenses, loading: l3 } = useTable<Expense>("expenses");
  const { data: categories } = useTable<BudgetCategory>("budget_categories", "created_at");
  const { data: payroll, loading: l4 } = useTable<PayrollEntry>("payroll");
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);

  const now = new Date();

  const rows = useMemo(() => {
    const savingsCat = categories.find((c) => c.name.toLowerCase().includes("saving"));
    return goals.map((g) => {
      const [periodStart, periodEnd] =
        g.period === "weekly"
          ? [startOfWeek(now, { weekStartsOn: 1 }), endOfWeek(now, { weekStartsOn: 1 })]
          : g.period === "quarterly"
            ? [startOfQuarter(now), endOfQuarter(now)]
            : g.period === "yearly"
              ? [startOfYear(now), endOfYear(now)]
              : g.period === "custom" && g.deadline
                ? [startOfYear(now), parseISO(g.deadline)]
                : [startOfMonth(now), endOfMonth(now)];

      const inPeriod = (d: string) => {
        const date = parseISO(d);
        return date >= periodStart && date <= periodEnd;
      };

      let current = 0;
      switch (g.goal_type) {
        case "sales":
          current = round2(sum(sales.filter((s) => s.status === "won" && inPeriod(s.date)).map((s) => s.amount)));
          break;
        case "commission":
          current = round2(sum(sales.filter((s) => s.status === "won" && inPeriod(s.date)).map((s) => s.commission_earned)));
          break;
        case "savings":
          current = savingsCat
            ? round2(sum(expenses.filter((e) => e.category_id === savingsCat.id && inPeriod(e.date)).map((e) => e.amount)))
            : 0;
          break;
        case "hours":
          current = round2(sum(payroll.filter((p) => inPeriod(p.date)).map((p) => p.hours_worked)));
          break;
        default:
          current = 0;
      }

      return { goal: g, current, progress: goalProgress({ target: g.target_amount, current, periodStart, periodEnd, now }) };
    });
  }, [goals, sales, expenses, categories, payroll]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (id: string) => {
    if (!confirm("Delete this goal?")) return;
    await createClient().from("goals").delete().eq("id", id);
    refresh();
  };

  if (l1 || l2 || l3 || l4) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Goals"
        subtitle={`${goals.length} goal${goals.length === 1 ? "" : "s"} tracked`}
        action={
          <button onClick={() => { setEditing(null); setModalOpen(true); }} className="btn-primary">
            <Plus size={16} /> New goal
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map(({ goal, current, progress }) => {
          const meta = TYPE_META[goal.goal_type] ?? TYPE_META.custom;
          const Icon = meta.icon;
          const fmt = (n: number) => (meta.money ? fmtCurrency(n, currency) : goal.goal_type === "hours" ? fmtHours(n) : String(n));
          return (
            <div key={goal.id} className="card group p-5">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      progress.achieved
                        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                        : "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
                    }`}
                  >
                    <Icon size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{goal.name}</p>
                    <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                      {meta.label} · {goal.period}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    onClick={() => { setEditing(goal); setModalOpen(true); }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                    onClick={() => remove(goal.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="mb-1.5 flex items-end justify-between">
                <span className="text-xl font-semibold tabular-nums">{fmt(current)}</span>
                <span className="text-sm text-slate-500 dark:text-slate-400">of {fmt(goal.target_amount)}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    progress.achieved
                      ? "bg-emerald-500"
                      : progress.onTrack
                        ? "bg-gradient-to-r from-blue-500 to-emerald-500"
                        : "bg-orange-400"
                  }`}
                  style={{ width: `${Math.min(progress.pct, 100)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className={progress.achieved ? "font-medium text-emerald-600" : progress.onTrack ? "text-slate-500" : "font-medium text-orange-500"}>
                  {progress.achieved
                    ? "Achieved 🎉"
                    : progress.onTrack
                      ? `On track — projected ${fmt(progress.projectedTotal)}`
                      : `Behind pace — projected ${fmt(progress.projectedTotal)}`}
                </span>
                <span className="text-slate-400">
                  {progress.achieved || !progress.projectedCompletion
                    ? `${progress.pct.toFixed(0)}%`
                    : `Est. ${format(progress.projectedCompletion, "d MMM")}`}
                </span>
              </div>
            </div>
          );
        })}
        {!rows.length && (
          <p className="col-span-full py-12 text-center text-sm text-slate-500">
            No goals yet — set a sales target, savings goal or hours target to start tracking.
          </p>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit goal" : "New goal"}>
        <GoalForm key={editing?.id ?? "new"} editing={editing} onSaved={() => { setModalOpen(false); refresh(); }} />
      </Modal>
    </div>
  );
}

const goalSchema = z.object({
  name: z.string().min(1, "Required"),
  goal_type: z.enum(["sales", "commission", "savings", "hours", "custom"]),
  target_amount: z.coerce.number().min(0.01, "Must be > 0"),
  period: z.enum(["weekly", "monthly", "quarterly", "yearly", "custom"]),
  deadline: z.string().optional(),
});
type GoalFormData = z.infer<typeof goalSchema>;

function GoalForm({ editing, onSaved }: { editing: Goal | null; onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormData>({
    resolver: zodResolver(goalSchema),
    defaultValues: editing
      ? {
          name: editing.name,
          goal_type: (editing.goal_type as GoalFormData["goal_type"]) ?? "custom",
          target_amount: editing.target_amount,
          period: (editing.period as GoalFormData["period"]) ?? "monthly",
          deadline: editing.deadline ?? "",
        }
      : { goal_type: "sales", period: "monthly" },
  });

  const period = watch("period");

  const onSubmit = async (data: GoalFormData) => {
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const payload = { ...data, deadline: data.deadline || null, user_id: userData.user.id };
    const { error } = editing
      ? await supabase.from("goals").update(payload).eq("id", editing.id)
      : await supabase.from("goals").insert(payload);
    if (error) setError(error.message);
    else onSaved();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="label">Name</label>
        <input className="input" placeholder="Monthly sales target" {...register("name")} />
        {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Tracks</label>
          <select className="input" {...register("goal_type")}>
            <option value="sales">Sales revenue</option>
            <option value="commission">Commission</option>
            <option value="savings">Savings</option>
            <option value="hours">Hours worked</option>
            <option value="custom">Custom (manual)</option>
          </select>
        </div>
        <div>
          <label className="label">Period</label>
          <select className="input" {...register("period")}>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
            <option value="custom">Custom deadline</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label">Target</label>
        <input type="number" step="0.01" className="input" {...register("target_amount")} />
        {errors.target_amount && <p className="mt-1 text-xs text-red-500">{errors.target_amount.message}</p>}
      </div>
      {period === "custom" && (
        <div>
          <label className="label">Deadline</label>
          <input type="date" className="input" {...register("deadline")} />
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button className="btn-primary w-full" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add goal"}
      </button>
    </form>
  );
}
