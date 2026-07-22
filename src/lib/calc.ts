/**
 * Core calculation functions.
 * Pure functions — unit tested in src/lib/__tests__/calc.test.ts
 */

// ---------- Sales ----------

export function commissionEarned(amount: number, commissionPct: number): number {
  return round2((amount * commissionPct) / 100);
}

export interface SaleLike {
  amount: number;
  commission_earned: number;
  status: "won" | "lost" | "pending";
}

export function salesTotals(sales: SaleLike[]) {
  const won = sales.filter((s) => s.status === "won");
  const closed = sales.filter((s) => s.status !== "pending");
  const totalRevenue = sum(won.map((s) => s.amount));
  const totalCommission = sum(won.map((s) => s.commission_earned));
  return {
    count: sales.length,
    wonCount: won.length,
    totalRevenue: round2(totalRevenue),
    totalCommission: round2(totalCommission),
    averageSale: won.length ? round2(totalRevenue / won.length) : 0,
    largestSale: won.length ? Math.max(...won.map((s) => s.amount)) : 0,
    winRate: closed.length ? round2((won.length / closed.length) * 100) : 0,
    conversionRate: sales.length ? round2((won.length / sales.length) * 100) : 0,
  };
}

// ---------- Payroll ----------

export interface ShiftInput {
  startTime: string; // "HH:MM"
  finishTime: string; // "HH:MM"
  breakMinutes: number;
}

/** Hours worked, minus break. Handles overnight shifts. */
export function hoursWorked({ startTime, finishTime, breakMinutes }: ShiftInput): number {
  const start = toMinutes(startTime);
  let finish = toMinutes(finishTime);
  if (finish < start) finish += 24 * 60; // overnight
  const mins = finish - start - breakMinutes;
  return mins > 0 ? round2(mins / 60) : 0;
}

export interface PayInput {
  hours: number;
  hourlyRate: number;
  penaltyMultiplier?: number; // e.g. 1.5 for weekend penalty rates
  overtimeHours?: number; // paid at 1.5x base rate
  bonuses?: number;
  commission?: number;
}

export function grossPay({
  hours,
  hourlyRate,
  penaltyMultiplier = 1,
  overtimeHours = 0,
  bonuses = 0,
  commission = 0,
}: PayInput): number {
  const ordinary = (hours - overtimeHours) * hourlyRate * penaltyMultiplier;
  const overtime = overtimeHours * hourlyRate * 1.5;
  return round2(ordinary + overtime + bonuses + commission);
}

export function taxWithheld(gross: number, taxRatePct: number): number {
  return round2((gross * taxRatePct) / 100);
}

/** Superannuation guarantee — calculated on gross, paid on top in AU. */
export function superAmount(gross: number, superRatePct: number): number {
  return round2((gross * superRatePct) / 100);
}

export function netPay(gross: number, tax: number): number {
  return round2(gross - tax);
}

// ---------- Budget ----------

export interface CategoryLike {
  id: string;
  monthly_budget: number;
}

export interface ExpenseLike {
  category_id: string | null;
  amount: number;
}

export function categorySpend(catId: string, expenses: ExpenseLike[]): number {
  return round2(sum(expenses.filter((e) => e.category_id === catId).map((e) => e.amount)));
}

export function budgetSummary(categories: CategoryLike[], expenses: ExpenseLike[]) {
  const totalBudget = sum(categories.map((c) => c.monthly_budget));
  const totalSpent = sum(expenses.map((e) => e.amount));
  const perCategory = categories.map((c) => {
    const spent = categorySpend(c.id, expenses);
    const remaining = round2(c.monthly_budget - spent);
    const pctUsed = c.monthly_budget > 0 ? round2((spent / c.monthly_budget) * 100) : spent > 0 ? 100 : 0;
    return { id: c.id, spent, remaining, pctUsed, over: spent > c.monthly_budget };
  });
  return {
    totalBudget: round2(totalBudget),
    totalSpent: round2(totalSpent),
    totalRemaining: round2(totalBudget - totalSpent),
    perCategory,
    overspentCount: perCategory.filter((c) => c.over).length,
  };
}

// ---------- Generic ----------

export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return round2(((current - previous) / Math.abs(previous)) * 100);
}

export function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + (Number(b) || 0), 0);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}
