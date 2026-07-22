"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { commissionEarned, round2 } from "@/lib/calc";
import { fmtCurrency } from "@/lib/format";
import type { Sale } from "@/lib/types";

const schema = z.object({
  date: z.string().min(1, "Required"),
  client_name: z.string().min(1, "Required"),
  company: z.string().optional(),
  amount: z.coerce.number().min(0, "Must be ≥ 0"),
  commission_pct: z.coerce.number().min(0).max(100),
  commission_fixed: z.coerce.number().min(0),
  lead_source: z.string().optional(),
  product: z.string().optional(),
  status: z.enum(["won", "lost", "pending"]),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function SaleForm({
  editing,
  template,
  defaultCommission,
  onSaved,
}: {
  editing: Sale | null;
  template: Sale | null;
  defaultCommission: number;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const base = editing ?? template;
  const [commissionMode, setCommissionMode] = useState<"pct" | "fixed">("pct");
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: base
      ? {
          date: editing ? base.date : new Date().toISOString().slice(0, 10),
          client_name: base.client_name,
          company: base.company ?? "",
          amount: base.amount,
          commission_pct: base.commission_pct,
          commission_fixed: base.commission_earned,
          lead_source: base.lead_source ?? "",
          product: base.product ?? "",
          status: base.status,
          notes: base.notes ?? "",
        }
      : {
          date: new Date().toISOString().slice(0, 10),
          status: "pending",
          commission_pct: defaultCommission,
          commission_fixed: 0,
          amount: 0,
        },
  });

  const amount = Number(watch("amount")) || 0;
  const pct = Number(watch("commission_pct")) || 0;
  const fixed = Number(watch("commission_fixed")) || 0;
  const earned = commissionMode === "pct" ? commissionEarned(amount, pct) : round2(fixed);

  const onSubmit = async (data: FormData) => {
    setError(null);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const commission_earned =
      commissionMode === "pct" ? commissionEarned(data.amount, data.commission_pct) : round2(data.commission_fixed);
    const commission_pct =
      commissionMode === "pct"
        ? data.commission_pct
        : data.amount > 0
          ? round2((data.commission_fixed / data.amount) * 100)
          : 0;
    const payload = {
      date: data.date,
      client_name: data.client_name,
      company: data.company || null,
      amount: data.amount,
      commission_pct,
      commission_earned,
      lead_source: data.lead_source || null,
      product: data.product || null,
      status: data.status,
      notes: data.notes || null,
      user_id: userData.user.id,
    };
    const { error } = editing
      ? await supabase.from("sales").update(payload).eq("id", editing.id)
      : await supabase.from("sales").insert(payload);
    if (error) setError(error.message);
    else onSaved();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label">Date</label>
        <input type="date" className="input" {...register("date")} />
        {errors.date && <Err msg={errors.date.message} />}
      </div>
      <div>
        <label className="label">Status</label>
        <select className="input" {...register("status")}>
          <option value="pending">Pending</option>
          <option value="won">Won</option>
          <option value="lost">Lost</option>
        </select>
      </div>
      <div>
        <label className="label">Client name</label>
        <input className="input" placeholder="Jane Smith" {...register("client_name")} />
        {errors.client_name && <Err msg={errors.client_name.message} />}
      </div>
      <div>
        <label className="label">Company</label>
        <input className="input" placeholder="Acme Pty Ltd" {...register("company")} />
      </div>
      <div>
        <label className="label">Sale amount</label>
        <input type="number" step="0.01" className="input" {...register("amount")} />
        {errors.amount && <Err msg={errors.amount.message} />}
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="label !mb-0">Commission</label>
          <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setCommissionMode("pct")}
              className={`rounded-md px-2 py-0.5 text-xs font-medium transition ${
                commissionMode === "pct" ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"
              }`}
            >
              %
            </button>
            <button
              type="button"
              onClick={() => setCommissionMode("fixed")}
              className={`rounded-md px-2 py-0.5 text-xs font-medium transition ${
                commissionMode === "fixed" ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"
              }`}
            >
              $
            </button>
          </div>
        </div>
        {commissionMode === "pct" ? (
          <input type="number" step="0.1" className="input" placeholder="10" {...register("commission_pct")} />
        ) : (
          <input type="number" step="0.01" className="input" placeholder="0.00" {...register("commission_fixed")} />
        )}
        <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">Commission: {fmtCurrency(earned)}</p>
      </div>
      <div>
        <label className="label">Lead source</label>
        <input className="input" placeholder="Referral, Website…" {...register("lead_source")} />
      </div>
      <div>
        <label className="label">Product</label>
        <input className="input" placeholder="Growth Plan" {...register("product")} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Notes</label>
        <textarea className="input" rows={2} {...register("notes")} />
      </div>
      {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add sale"}
        </button>
      </div>
    </form>
  );
}

function Err({ msg }: { msg?: string }) {
  return <p className="mt-1 text-xs text-red-500">{msg}</p>;
}
