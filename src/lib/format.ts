import { format, parseISO } from "date-fns";

export function fmtCurrency(n: number, currency = "AUD", compact = false): string {
  return new Intl.NumberFormat(currency === "USD" ? "en-US" : "en-AU", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 2,
  }).format(n || 0);
}

export function fmtDate(iso: string, dateFormat = "DD/MM/YYYY"): string {
  try {
    const d = typeof iso === "string" ? parseISO(iso) : iso;
    return format(d, dateFormat === "MM/DD/YYYY" ? "MM/dd/yyyy" : "dd/MM/yyyy");
  } catch {
    return iso;
  }
}

export function fmtPct(n: number | null): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
}

export function fmtHours(n: number): string {
  return `${(n || 0).toFixed(1)}h`;
}
