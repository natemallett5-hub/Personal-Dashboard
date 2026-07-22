"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Save, Moon, Sun } from "lucide-react";
import { PageHeader, Spinner } from "@/components/ui";
import { useSettings, useRefresh } from "@/lib/useData";
import { createClient } from "@/lib/supabase/client";

export default function SettingsPage() {
  const [refreshKey, refresh] = useRefresh();
  const settings = useSettings(refreshKey);
  const { theme, setTheme } = useTheme();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    currency: "AUD",
    date_format: "DD/MM/YYYY",
    tax_rate: 21,
    super_rate: 12,
    default_commission_pct: 10,
    show_payroll: false,
    show_budget: false,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        currency: settings.currency,
        date_format: settings.date_format,
        tax_rate: settings.tax_rate,
        super_rate: settings.super_rate,
        default_commission_pct: settings.default_commission_pct,
        show_payroll: settings.show_payroll ?? false,
        show_budget: settings.show_budget ?? false,
      });
    }
  }, [settings]);

  const save = async () => {
    setError(null);
    setSaved(false);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error } = await supabase
      .from("settings")
      .upsert({ user_id: userData.user.id, ...form, theme: theme ?? "light" });
    if (error) setError(error.message);
    else {
      setSaved(true);
      refresh();
      // Nav visibility reads settings on mount — reload so it updates everywhere.
      setTimeout(() => window.location.reload(), 600);
    }
  };

  if (!settings) return <Spinner />;

  return (
    <div>
      <PageHeader title="Settings" subtitle="Defaults used across the dashboard" />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4 p-6">
          <h2 className="text-sm font-semibold">Locale</h2>
          <div>
            <label className="label">Currency</label>
            <select className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
              <option value="AUD">AUD — Australian Dollar</option>
              <option value="USD">USD — US Dollar</option>
              <option value="EUR">EUR — Euro</option>
              <option value="GBP">GBP — British Pound</option>
              <option value="NZD">NZD — NZ Dollar</option>
            </select>
          </div>
          <div>
            <label className="label">Date format</label>
            <select className="input" value={form.date_format} onChange={(e) => setForm({ ...form, date_format: e.target.value })}>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            </select>
          </div>
          <div>
            <label className="label">Theme</label>
            <div className="flex gap-2">
              <button
                onClick={() => setTheme("light")}
                className={`flex-1 ${theme === "light" ? "btn-primary" : "btn-ghost"}`}
              >
                <Sun size={15} /> Light
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={`flex-1 ${theme === "dark" ? "btn-primary" : "btn-ghost"}`}
              >
                <Moon size={15} /> Dark
              </button>
            </div>
          </div>
        </div>

        <div className="card space-y-4 p-6">
          <h2 className="text-sm font-semibold">Financial defaults</h2>
          <div>
            <label className="label">Tax withholding rate %</label>
            <input
              type="number"
              step="0.5"
              className="input"
              value={form.tax_rate}
              onChange={(e) => setForm({ ...form, tax_rate: Number(e.target.value) })}
            />
            <p className="mt-1 text-xs text-slate-500">Simple flat estimate used for shift tax previews.</p>
          </div>
          <div>
            <label className="label">Super rate %</label>
            <input
              type="number"
              step="0.5"
              className="input"
              value={form.super_rate}
              onChange={(e) => setForm({ ...form, super_rate: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="label">Default commission %</label>
            <input
              type="number"
              step="0.5"
              className="input"
              value={form.default_commission_pct}
              onChange={(e) => setForm({ ...form, default_commission_pct: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      <div className="card mt-6 space-y-4 p-6">
        <h2 className="text-sm font-semibold">Modules</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Hidden modules are removed from the navigation, dashboard, reports, calendar, notifications and search.
        </p>
        <ModuleToggle
          label="Payroll"
          description="Track shifts, pay, tax and super"
          checked={form.show_payroll}
          onChange={(v) => setForm({ ...form, show_payroll: v })}
        />
        <ModuleToggle
          label="Budget"
          description="Track spending categories and expenses"
          checked={form.show_budget}
          onChange={(v) => setForm({ ...form, show_budget: v })}
        />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button onClick={save} className="btn-primary">
          <Save size={16} /> Save settings
        </button>
        {saved && <span className="text-sm font-medium text-emerald-600">Saved ✓</span>}
        {error && <span className="text-sm text-red-500">{error}</span>}
      </div>
    </div>
  );
}

function ModuleToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60"
    >
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{description}</span>
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-primary" : "bg-slate-200 dark:bg-slate-700"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}
