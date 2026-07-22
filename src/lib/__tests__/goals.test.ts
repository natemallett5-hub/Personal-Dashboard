import { describe, it, expect } from "vitest";
import { goalProgress } from "@/lib/goals";
import { upcomingBills, buildNotifications } from "@/lib/notifications";
import type { Expense, BudgetCategory, Sale, Goal } from "@/lib/types";

const jan1 = new Date(2026, 0, 1);
const jan31 = new Date(2026, 0, 31);

describe("goalProgress", () => {
  it("computes percentage of target", () => {
    const r = goalProgress({ target: 1000, current: 250, periodStart: jan1, periodEnd: jan31, now: new Date(2026, 0, 16) });
    expect(r.pct).toBe(25);
    expect(r.achieved).toBe(false);
  });

  it("projects run-rate to period end", () => {
    // Half the period elapsed, $500 earned → projected $1000
    const r = goalProgress({ target: 1000, current: 500, periodStart: jan1, periodEnd: jan31, now: new Date(2026, 0, 16) });
    expect(r.projectedTotal).toBe(1000);
    expect(r.onTrack).toBe(true);
  });

  it("flags behind-pace goals", () => {
    const r = goalProgress({ target: 1000, current: 100, periodStart: jan1, periodEnd: jan31, now: new Date(2026, 0, 16) });
    expect(r.onTrack).toBe(false);
    expect(r.projectedTotal).toBe(200);
  });

  it("marks achieved goals and projects completion", () => {
    const now = new Date(2026, 0, 20);
    const r = goalProgress({ target: 1000, current: 1200, periodStart: jan1, periodEnd: jan31, now });
    expect(r.achieved).toBe(true);
    expect(r.onTrack).toBe(true);
    expect(r.projectedCompletion).toEqual(now);
  });

  it("estimates completion date at current rate", () => {
    // 15 days elapsed, 500 of 1000 → needs another ~15 days
    const now = new Date(2026, 0, 16);
    const r = goalProgress({ target: 1000, current: 500, periodStart: jan1, periodEnd: jan31, now });
    expect(r.projectedCompletion).not.toBeNull();
    const days = (r.projectedCompletion!.getTime() - now.getTime()) / 86400000;
    expect(days).toBeGreaterThan(14);
    expect(days).toBeLessThan(16);
  });

  it("handles zero targets and zero elapsed time", () => {
    const r = goalProgress({ target: 0, current: 0, periodStart: jan1, periodEnd: jan31, now: jan1 });
    expect(r.pct).toBe(0);
    expect(Number.isFinite(r.projectedTotal)).toBe(true);
  });
});

const exp = (over: Partial<Expense>): Expense => ({
  id: "e1",
  user_id: "u",
  category_id: null,
  date: "2026-01-05",
  description: "Rent",
  amount: 100,
  payment_method: null,
  is_recurring: false,
  notes: null,
  ...over,
});

describe("upcomingBills", () => {
  it("predicts next occurrence one month after the last", () => {
    const bills = upcomingBills([exp({ is_recurring: true, date: "2026-01-05", description: "Rent", amount: 2200 })], new Date(2026, 1, 1));
    expect(bills).toHaveLength(1);
    expect(bills[0].due.getDate()).toBe(5);
    expect(bills[0].amount).toBe(2200);
  });

  it("ignores bills outside the window", () => {
    const bills = upcomingBills([exp({ is_recurring: true, date: "2026-01-20", description: "Netflix" })], new Date(2026, 1, 1));
    expect(bills).toHaveLength(0);
  });

  it("rolls forward past-due bills and dedupes by description", () => {
    const bills = upcomingBills(
      [
        exp({ id: "a", is_recurring: true, date: "2025-11-03", description: "Spotify" }),
        exp({ id: "b", is_recurring: true, date: "2025-12-03", description: "Spotify" }),
      ],
      new Date(2026, 0, 1)
    );
    expect(bills).toHaveLength(1);
    expect(bills[0].due.getMonth()).toBe(0); // rolled to Jan 3
  });

  it("ignores non-recurring expenses", () => {
    expect(upcomingBills([exp({ is_recurring: false })], new Date(2026, 0, 6))).toHaveLength(0);
  });
});

describe("buildNotifications", () => {
  const cat: BudgetCategory = { id: "c1", user_id: "u", name: "Fuel", monthly_budget: 100, color: "#000" };
  const sale = (over: Partial<Sale>): Sale => ({
    id: "s1",
    user_id: "u",
    date: "2026-01-10",
    client_name: "A",
    company: null,
    amount: 500,
    commission_pct: 10,
    commission_earned: 50,
    lead_source: null,
    product: null,
    status: "won",
    notes: null,
    created_at: "",
    ...over,
  });

  it("flags overspent categories as danger", () => {
    const n = buildNotifications({
      sales: [],
      expenses: [exp({ category_id: "c1", date: "2026-01-10", amount: 150, description: "Petrol" })],
      categories: [cat],
      payroll: [],
      goals: [],
      now: new Date(2026, 0, 15),
    });
    expect(n.some((x) => x.level === "danger" && x.title.includes("Fuel"))).toBe(true);
  });

  it("celebrates reached monthly sales goals", () => {
    const g: Goal = { id: "g1", user_id: "u", name: "Monthly sales target", goal_type: "sales", target_amount: 400, period: "monthly", deadline: null };
    const n = buildNotifications({
      sales: [sale({})],
      expenses: [],
      categories: [],
      payroll: [],
      goals: [g],
      now: new Date(2026, 0, 15),
    });
    expect(n.some((x) => x.level === "success")).toBe(true);
  });

  it("warns when behind pace on a goal", () => {
    const g: Goal = { id: "g1", user_id: "u", name: "Monthly sales target", goal_type: "sales", target_amount: 10000, period: "monthly", deadline: null };
    const n = buildNotifications({
      sales: [sale({ amount: 100, commission_earned: 10 })],
      expenses: [],
      categories: [],
      payroll: [],
      goals: [g],
      now: new Date(2026, 0, 20),
    });
    expect(n.some((x) => x.id === "goal-behind-g1")).toBe(true);
  });

  it("sorts danger before info", () => {
    const n = buildNotifications({
      sales: [],
      expenses: [
        exp({ id: "x", category_id: "c1", date: "2026-01-10", amount: 150, description: "Petrol" }),
        exp({ id: "y", is_recurring: true, date: "2026-01-14", description: "Netflix", amount: 20 }),
      ],
      categories: [cat],
      payroll: [],
      goals: [],
      now: new Date(2026, 0, 15),
    });
    expect(n[0].level).toBe("danger");
  });
});
