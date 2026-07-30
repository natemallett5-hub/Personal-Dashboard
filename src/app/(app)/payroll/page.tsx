"use client";

import { useMemo, useState } from "react";
import { startOfMonth, startOfYear, parseISO, isBefore, format } from "date-fns";
import { Plus, Clock, DollarSign, Landmark, PiggyBank, Trash2, Download, Briefcase, Pencil } from "lucide-react";
import { PageHeader, KpiCard, Modal, Spinner } from "@/components/ui";
import { useTable, useSettings, useRefresh } from "@/lib/useData";
import { createClient } from "@/lib/supabase/client";
import { hoursWorked, grossPay, taxWithheld, superAmount, netPay, sum, round2 } from "@/lib/calc";
import { fmtCurrency, fmtDate, fmtHours } from "@/lib/format";
import { exportCsv } from "@/lib/csv";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import type { PayrollEntry, Employer } from "@/lib/types";

export default function PayrollPage() {
  const [refreshKey, refresh] = useRefresh();
  const { data: entries, loading: l1 } = useTable<PayrollEntry>("payroll", "date", refreshKey);
  const { data: employers, loading: l2 } = useTable<Employer>("employers", "created_at", refreshKey);
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";
  const dateFormat = settings?.date_format ?? "DD/MM/YYYY";

  const [shiftModal, setShiftModal] = useState(false);
  const [employerModal, setEmployerModal] = useState(false);
  const [entryMode, setEntryMode] = useState<"manual" | "shift">("manual");
  const [editingEntry, setEditingEntry] = useState<PayrollEntry | null>(null);

  const stats = useMemo(() => {
    const monthStart = startOfMonth(new Date());
    const yearStart = startOfYear(new Date());
    const month = entries.filter((e) => !isBefore(parseISO(e.date), monthStart));
    const year = entries.filter((e) => !isBefore(parseISO(e.date), yearStart));
    const monthHours = sum(month.map((e) => e.hours_worked));
    const monthGross = sum(month.map((e) => e.gross_pay));
    return {
      monthHours,
      monthGross: round2(monthGross),
      monthNet: round2(sum(month.map((e) => e.net_pay))),
      monthTax: round2(sum(month.map((e) => e.tax_withheld))),
      monthSuper: round2(sum(month.map((e) => e.super_amount))),
      yearGross: round2(sum(year.map((e) => e.gross_pay))),
      yearNet: round2(sum(year.map((e) => e.net_pay))),
      avgHourly: monthHours ? round2(monthGross / monthHours) : 0,
    };
  }, [entries]);

  const removeEntry = async (id: string) => {
    if (!confirm("Delete this shift?")) return;
    await createClient().from("payroll").delete().eq("id", id);
    refresh();
  };

  if (l1 || l2) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Payroll"
        subtitle={`${employers.length} employer${employers.length === 1 ? "" : "s"} · ${entries.length} shifts logged`}
        action={
          <div className="flex gap-2">
            <button
              onClick={() =>
                exportCsv(
                  "payroll.csv",
                  entries.map((e) => ({
                    Date: e.date,
                    Employer: employers.find((em) => em.id === e.employer_id)?.name ?? "",
                    Start: e.start_time ?? "",
                    Finish: e.finish_time ?? "",
                    "Break (min)": e.break_minutes,
                    Hours: e.hours_worked,
                    Rate: e.hourly_rate,
                    Gross: e.gross_pay,
                    Tax: e.tax_withheld,
                    Super: e.super_amount,
                    Net: e.net_pay,
                  }))
                )
              }
              className="btn-ghost"
            >
              <Download size={16} /> CSV
            </button>
            <button onClick={() => setEmployerModal(true)} className="btn-ghost">
              <Briefcase size={16} /> Employer
            </button>
            <button onClick={() => { setEditingEntry(null); setShiftModal(true); }} className="btn-primary">
              <Plus size={16} /> Add pay
            </button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <KpiCard label="Hours (month)" value={fmtHours(stats.monthHours)} icon={Clock} tone="blue" />
        <KpiCard label="Net Pay (month)" value={fmtCurrency(stats.monthNet, currency)} icon={DollarSign} tone="emerald" />
        <KpiCard label="Tax Withheld (month)" value={fmtCurrency(stats.monthTax, currency)} icon={Landmark} tone="orange" />
        <KpiCard label="Super (month)" value={fmtCurrency(stats.monthSuper, currency)} icon={PiggyBank} tone="violet" />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Gross pay — this year</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{fmtCurrency(stats.yearGross, currency)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net pay — this year</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{fmtCurrency(stats.yearNet, currency)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Avg hourly (gross, month)</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{fmtCurrency(stats.avgHourly, currency)}/h</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <h2 className="border-b border-slate-200 p-4 text-sm font-semibold dark:border-slate-800">Shift history</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Employer</th>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 text-right font-medium">Hours</th>
                <th className="px-4 py-3 text-right font-medium">Gross</th>
                <th className="px-4 py-3 text-right font-medium">Tax</th>
                <th className="px-4 py-3 text-right font-medium">Super</th>
                <th className="px-4 py-3 text-right font-medium">Net</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800/50 dark:hover:bg-slate-800/40">
                  <td className="whitespace-nowrap px-4 py-3">{fmtDate(e.date, dateFormat)}</td>
                  <td className="px-4 py-3">{employers.find((em) => em.id === e.employer_id)?.name ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {e.start_time?.slice(0, 5) ?? "—"}–{e.finish_time?.slice(0, 5) ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{e.hours_worked.toFixed(1)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">{fmtCurrency(e.gross_pay, currency)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-orange-600 dark:text-orange-400">
                    {fmtCurrency(e.tax_withheld, currency)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-violet-600 dark:text-violet-400">
                    {fmtCurrency(e.super_amount, currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmtCurrency(e.net_pay, currency)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        onClick={() => { setEditingEntry(e); setShiftModal(true); }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                        onClick={() => removeEntry(e.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!entries.length && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    No shifts logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={shiftModal} onClose={() => setShiftModal(false)} title={editingEntry ? "Edit pay" : "Add pay"} wide>
        {!editingEntry && (
          <div className="mb-4 flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setEntryMode("manual")}
              className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                entryMode === "manual" ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"
              }`}
            >
              Pay amounts
            </button>
            <button
              type="button"
              onClick={() => setEntryMode("shift")}
              className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                entryMode === "shift" ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"
              }`}
            >
              Shift (auto-calculate)
            </button>
          </div>
        )}
        {editingEntry || entryMode === "manual" ? (
          <ManualPayForm
            key={editingEntry?.id ?? "new"}
            employers={employers}
            editing={editingEntry}
            onSaved={() => { setShiftModal(false); refresh(); }}
          />
        ) : (
          <ShiftForm
            employers={employers}
            taxRate={settings?.tax_rate ?? 21}
            superRate={settings?.super_rate ?? 12}
            onSaved={() => { setShiftModal(false); refresh(); }}
          />
        )}
      </Modal>
      <Modal open={employerModal} onClose={() => setEmployerModal(false)} title="Add employer">
        <EmployerForm onSaved={() => { setEmployerModal(false); refresh(); }} />
      </Modal>
    </div>
  );
}

// ---------- Manual pay form ----------

const manualPaySchema = z
  .object({
    date: z.string().min(1, "Required"),
    employer_id: z.string().optional(),
    gross_pay: z.coerce.number().min(0.01, "Must be > 0"),
    net_pay: z.coerce.number().min(0, "Must be ≥ 0"),
    super_amount: z.coerce.number().min(0),
    hours_worked: z.coerce.number().min(0),
    notes: z.string().optional(),
  })
  .refine((d) => d.net_pay <= d.gross_pay, {
    message: "Net pay can't exceed gross pay",
    path: ["net_pay"],
  });
type ManualPayFormData = z.infer<typeof manualPaySchema>;

function ManualPayForm({
  employers,
  editing,
  onSaved,
}: {
  employers: Employer[];
  editing?: PayrollEntry | null;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ManualPayFormData>({
    resolver: zodResolver(manualPaySchema),
    defaultValues: editing
      ? {
          date: editing.date,
          employer_id: editing.employer_id ?? employers[0]?.id ?? "",
          gross_pay: editing.gross_pay,
          net_pay: editing.net_pay,
          super_amount: editing.super_amount,
          hours_worked: editing.hours_worked,
          notes: editing.notes ?? "",
        }
      : {
          date: new Date().toISOString().slice(0, 10),
          employer_id: employers[0]?.id ?? "",
          super_amount: 0,
          hours_worked: 0,
        },
  });

  const gross = Number(watch("gross_pay")) || 0;
  const net = Number(watch("net_pay")) || 0;
  const tax = round2(Math.max(gross - net, 0));

  const onSubmit = async (data: ManualPayFormData) => {
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const payload = {
      user_id: userData.user.id,
      employer_id: data.employer_id || null,
      date: data.date,
      hours_worked: data.hours_worked,
      hourly_rate: data.hours_worked > 0 ? round2(data.gross_pay / data.hours_worked) : 0,
      gross_pay: data.gross_pay,
      tax_withheld: round2(Math.max(data.gross_pay - data.net_pay, 0)),
      super_amount: data.super_amount,
      net_pay: data.net_pay,
      notes: data.notes || null,
    };
    const { error } = editing
      ? await supabase.from("payroll").update(payload).eq("id", editing.id)
      : await supabase.from("payroll").insert({
          ...payload,
          start_time: null,
          finish_time: null,
          break_minutes: 0,
          penalty_multiplier: 1,
          overtime_hours: 0,
          bonuses: 0,
          commission: 0,
        });
    if (error) setError(error.message);
    else onSaved();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label">Date</label>
        <input type="date" className="input" {...register("date")} />
        {errors.date && <p className="mt-1 text-xs text-red-500">{errors.date.message}</p>}
      </div>
      <div>
        <label className="label">Employer</label>
        <select className="input" {...register("employer_id")}>
          {employers.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
          {!employers.length && <option value="">No employer</option>}
        </select>
      </div>
      <div>
        <label className="label">Gross pay</label>
        <input type="number" step="0.01" className="input" placeholder="0.00" {...register("gross_pay")} />
        {errors.gross_pay && <p className="mt-1 text-xs text-red-500">{errors.gross_pay.message}</p>}
      </div>
      <div>
        <label className="label">Net pay (take-home)</label>
        <input type="number" step="0.01" className="input" placeholder="0.00" {...register("net_pay")} />
        {errors.net_pay && <p className="mt-1 text-xs text-red-500">{errors.net_pay.message}</p>}
      </div>
      <div>
        <label className="label">Super contribution</label>
        <input type="number" step="0.01" className="input" placeholder="0.00" {...register("super_amount")} />
      </div>
      <div>
        <label className="label">Hours worked (optional)</label>
        <input type="number" step="0.25" className="input" {...register("hours_worked")} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Notes</label>
        <input className="input" placeholder="e.g. fortnightly pay" {...register("notes")} />
      </div>

      {gross > 0 && (
        <div className="rounded-xl bg-blue-50 p-4 text-sm sm:col-span-2 dark:bg-slate-800/60">
          <span className="text-slate-500 dark:text-slate-400">Tax withheld (gross − net): </span>
          <span className="font-semibold tabular-nums text-orange-600 dark:text-orange-400">{fmtCurrency(tax)}</span>
        </div>
      )}

      {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add pay"}
        </button>
      </div>
    </form>
  );
}

// ---------- Shift form ----------

const shiftSchema = z.object({
  date: z.string().min(1, "Required"),
  employer_id: z.string().optional(),
  start_time: z.string().min(1, "Required"),
  finish_time: z.string().min(1, "Required"),
  break_minutes: z.coerce.number().min(0),
  hourly_rate: z.coerce.number().min(0),
  penalty_multiplier: z.coerce.number().min(0.5).max(3),
  overtime_hours: z.coerce.number().min(0),
  bonuses: z.coerce.number().min(0),
  commission: z.coerce.number().min(0),
  notes: z.string().optional(),
});
type ShiftFormData = z.infer<typeof shiftSchema>;

function ShiftForm({
  employers,
  taxRate,
  superRate,
  onSaved,
}: {
  employers: Employer[];
  taxRate: number;
  superRate: number;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ShiftFormData>({
    resolver: zodResolver(shiftSchema),
    defaultValues: {
      date: new Date().toISOString().slice(0, 10),
      break_minutes: 30,
      penalty_multiplier: 1,
      overtime_hours: 0,
      bonuses: 0,
      commission: 0,
      hourly_rate: employers[0]?.hourly_rate ?? 0,
      employer_id: employers[0]?.id ?? "",
    },
  });

  const w = watch();
  const preview = useMemo(() => {
    if (!w.start_time || !w.finish_time) return null;
    const hours = hoursWorked({ startTime: w.start_time, finishTime: w.finish_time, breakMinutes: Number(w.break_minutes) || 0 });
    const gross = grossPay({
      hours,
      hourlyRate: Number(w.hourly_rate) || 0,
      penaltyMultiplier: Number(w.penalty_multiplier) || 1,
      overtimeHours: Number(w.overtime_hours) || 0,
      bonuses: Number(w.bonuses) || 0,
      commission: Number(w.commission) || 0,
    });
    const employer = employers.find((e) => e.id === w.employer_id);
    const sup = superAmount(gross, employer?.super_rate ?? superRate);
    const tax = taxWithheld(gross, taxRate);
    return { hours, gross, tax, super: sup, net: netPay(gross, tax) };
  }, [w, employers, taxRate, superRate]);

  const onSubmit = async (data: ShiftFormData) => {
    if (!preview) return;
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error } = await supabase.from("payroll").insert({
      user_id: userData.user.id,
      employer_id: data.employer_id || null,
      date: data.date,
      start_time: data.start_time,
      finish_time: data.finish_time,
      break_minutes: data.break_minutes,
      hours_worked: preview.hours,
      hourly_rate: data.hourly_rate,
      penalty_multiplier: data.penalty_multiplier,
      overtime_hours: data.overtime_hours,
      bonuses: data.bonuses,
      commission: data.commission,
      gross_pay: preview.gross,
      tax_withheld: preview.tax,
      super_amount: preview.super,
      net_pay: preview.net,
      notes: data.notes || null,
    });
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
        <label className="label">Employer</label>
        <select
          className="input"
          {...register("employer_id")}
          onChange={(e) => {
            const emp = employers.find((x) => x.id === e.target.value);
            setValue("employer_id", e.target.value);
            if (emp) setValue("hourly_rate", emp.hourly_rate);
          }}
        >
          {employers.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
          {!employers.length && <option value="">No employer</option>}
        </select>
      </div>
      <div>
        <label className="label">Start time</label>
        <input type="time" className="input" {...register("start_time")} />
        {errors.start_time && <p className="mt-1 text-xs text-red-500">{errors.start_time.message}</p>}
      </div>
      <div>
        <label className="label">Finish time</label>
        <input type="time" className="input" {...register("finish_time")} />
        {errors.finish_time && <p className="mt-1 text-xs text-red-500">{errors.finish_time.message}</p>}
      </div>
      <div>
        <label className="label">Break (minutes)</label>
        <input type="number" className="input" {...register("break_minutes")} />
      </div>
      <div>
        <label className="label">Hourly rate</label>
        <input type="number" step="0.01" className="input" {...register("hourly_rate")} />
      </div>
      <div>
        <label className="label">Penalty multiplier</label>
        <select className="input" {...register("penalty_multiplier")}>
          <option value="1">1× (ordinary)</option>
          <option value="1.25">1.25×</option>
          <option value="1.5">1.5× (Saturday)</option>
          <option value="1.75">1.75× (Sunday)</option>
          <option value="2">2× (public holiday)</option>
          <option value="2.5">2.5×</option>
        </select>
      </div>
      <div>
        <label className="label">Overtime hours (paid 1.5×)</label>
        <input type="number" step="0.25" className="input" {...register("overtime_hours")} />
      </div>
      <div>
        <label className="label">Bonuses</label>
        <input type="number" step="0.01" className="input" {...register("bonuses")} />
      </div>
      <div>
        <label className="label">Commission</label>
        <input type="number" step="0.01" className="input" {...register("commission")} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Notes</label>
        <input className="input" {...register("notes")} />
      </div>

      {preview && (
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-blue-50 p-4 text-sm sm:col-span-2 sm:grid-cols-5 dark:bg-slate-800/60">
          <PreviewStat label="Hours" value={`${preview.hours.toFixed(2)}h`} />
          <PreviewStat label="Gross" value={fmtCurrency(preview.gross)} />
          <PreviewStat label="Tax" value={fmtCurrency(preview.tax)} />
          <PreviewStat label="Super" value={fmtCurrency(preview.super)} />
          <PreviewStat label="Net" value={fmtCurrency(preview.net)} highlight />
        </div>
      )}

      {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" disabled={isSubmitting || !preview}>
          {isSubmitting ? "Saving…" : "Log shift"}
        </button>
      </div>
    </form>
  );
}

function PreviewStat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`font-semibold tabular-nums ${highlight ? "text-emerald-600 dark:text-emerald-400" : ""}`}>{value}</p>
    </div>
  );
}

// ---------- Employer form ----------

const employerSchema = z.object({
  name: z.string().min(1, "Required"),
  hourly_rate: z.coerce.number().min(0),
  super_rate: z.coerce.number().min(0).max(100),
});
type EmployerFormData = z.infer<typeof employerSchema>;

function EmployerForm({ onSaved }: { onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmployerFormData>({ resolver: zodResolver(employerSchema), defaultValues: { super_rate: 12 } });

  const onSubmit = async (data: EmployerFormData) => {
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error } = await supabase.from("employers").insert({ ...data, user_id: userData.user.id });
    if (error) setError(error.message);
    else onSaved();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="label">Name</label>
        <input className="input" placeholder="Acme Pty Ltd" {...register("name")} />
        {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
      </div>
      <div>
        <label className="label">Default hourly rate</label>
        <input type="number" step="0.01" className="input" {...register("hourly_rate")} />
      </div>
      <div>
        <label className="label">Super rate %</label>
        <input type="number" step="0.5" className="input" {...register("super_rate")} />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button className="btn-primary w-full" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Add employer"}
      </button>
    </form>
  );
}
