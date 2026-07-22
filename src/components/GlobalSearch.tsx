"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, TrendingUp, Wallet, Clock, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSettings } from "@/lib/useData";
import { fmtCurrency, fmtDate } from "@/lib/format";
import type { Sale, Expense, PayrollEntry } from "@/lib/types";

interface Result {
  kind: "sale" | "expense" | "payroll";
  title: string;
  detail: string;
  href: string;
}

export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  const settings = useSettings();
  const showPayroll = settings?.show_payroll ?? false;
  const showBudget = settings?.show_budget ?? false;

  // Cmd/Ctrl+K to open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    else {
      setQuery("");
      setResults([]);
    }
  }, [open]);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const like = `%${q.trim()}%`;
    const [salesRes, expensesRes, payrollRes] = await Promise.all([
      supabase
        .from("sales")
        .select("*")
        .or(`client_name.ilike.${like},company.ilike.${like},product.ilike.${like},notes.ilike.${like},lead_source.ilike.${like}`)
        .order("date", { ascending: false })
        .limit(6),
      showBudget
        ? supabase
            .from("expenses")
            .select("*")
            .or(`description.ilike.${like},payment_method.ilike.${like},notes.ilike.${like}`)
            .order("date", { ascending: false })
            .limit(6)
        : Promise.resolve({ data: [] as Expense[] }),
      showPayroll
        ? supabase.from("payroll").select("*").ilike("notes", like).order("date", { ascending: false }).limit(4)
        : Promise.resolve({ data: [] as PayrollEntry[] }),
    ]);

    const out: Result[] = [];
    ((salesRes.data as Sale[]) ?? []).forEach((s) =>
      out.push({
        kind: "sale",
        title: `${s.client_name}${s.company ? ` — ${s.company}` : ""}`,
        detail: `${fmtDate(s.date)} · ${fmtCurrency(s.amount)} · ${s.status}${s.product ? ` · ${s.product}` : ""}`,
        href: "/sales",
      })
    );
    ((expensesRes.data as Expense[]) ?? []).forEach((e) =>
      out.push({
        kind: "expense",
        title: e.description,
        detail: `${fmtDate(e.date)} · ${fmtCurrency(e.amount)}${e.payment_method ? ` · ${e.payment_method}` : ""}`,
        href: "/budget",
      })
    );
    ((payrollRes.data as PayrollEntry[]) ?? []).forEach((p) =>
      out.push({
        kind: "payroll",
        title: p.notes ?? "Payroll entry",
        detail: `${fmtDate(p.date)} · net ${fmtCurrency(p.net_pay)}`,
        href: "/payroll",
      })
    );
    setResults(out);
    setLoading(false);
  }, [showBudget, showPayroll]);

  const onChange = (v: string) => {
    setQuery(v);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => search(v), 250);
  };

  const ICONS = {
    sale: <TrendingUp size={15} className="text-emerald-500" />,
    expense: <Wallet size={15} className="text-orange-500" />,
    payroll: <Clock size={15} className="text-blue-500" />,
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
      >
        <Search size={15} />
        <span className="flex-1 text-left">Search…</span>
        <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 dark:bg-slate-800">⌘K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/40 p-4 pt-[12vh] backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-xl overflow-hidden !bg-white p-0 dark:!bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 dark:border-slate-800">
              <Search size={16} className="text-slate-400" />
              <input
                ref={inputRef}
                className="flex-1 bg-transparent py-3.5 text-sm outline-none placeholder:text-slate-400"
                placeholder="Search sales, expenses, payroll, clients…"
                value={query}
                onChange={(e) => onChange(e.target.value)}
              />
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X size={16} />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {loading && <p className="p-4 text-center text-sm text-slate-400">Searching…</p>}
              {!loading && query.trim().length >= 2 && !results.length && (
                <p className="p-4 text-center text-sm text-slate-400">No results for “{query}”.</p>
              )}
              {!loading &&
                results.map((r, i) => (
                  <button
                    key={i}
                    className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800"
                    onClick={() => {
                      setOpen(false);
                      router.push(r.href);
                    }}
                  >
                    <span className="shrink-0">{ICONS[r.kind]}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{r.title}</span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{r.detail}</span>
                    </span>
                  </button>
                ))}
              {query.trim().length < 2 && !loading && (
                <p className="p-4 text-center text-xs text-slate-400">Type at least 2 characters to search.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
