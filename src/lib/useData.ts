"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Settings } from "@/lib/types";

/** Fetch rows from a table (RLS scopes to the signed-in user). */
export function useTable<T>(table: string, orderBy = "date", refreshKey = 0) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const supabase = createClient();
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order(orderBy, { ascending: false })
        .limit(2000);
      if (cancelled) return;
      if (error) setError(error.message);
      else setData((data as T[]) ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [table, orderBy, refreshKey]);

  return { data, loading, error };
}

const DEFAULT_SETTINGS: Omit<Settings, "user_id"> = {
  currency: "AUD",
  date_format: "DD/MM/YYYY",
  tax_rate: 21,
  super_rate: 12,
  default_commission_pct: 10,
  theme: "light",
  show_payroll: false,
  show_budget: false,
};

export function useSettings(refreshKey = 0) {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase.from("settings").select("*").eq("user_id", userData.user.id).maybeSingle();
      if (data) setSettings(data as Settings);
      else setSettings({ user_id: userData.user.id, ...DEFAULT_SETTINGS });
    })();
  }, [refreshKey]);

  return settings;
}

export function useRefresh(): [number, () => void] {
  const [key, setKey] = useState(0);
  const refresh = useCallback(() => setKey((k) => k + 1), []);
  return [key, refresh];
}
