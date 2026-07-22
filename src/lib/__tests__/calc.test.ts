import { describe, it, expect } from "vitest";
import {
  commissionEarned,
  salesTotals,
  hoursWorked,
  grossPay,
  taxWithheld,
  superAmount,
  netPay,
  budgetSummary,
  categorySpend,
  pctChange,
  round2,
} from "@/lib/calc";

describe("commission", () => {
  it("calculates commission earned", () => {
    expect(commissionEarned(1000, 10)).toBe(100);
    expect(commissionEarned(4200, 12)).toBe(504);
    expect(commissionEarned(0, 50)).toBe(0);
    expect(commissionEarned(999.99, 10)).toBe(100);
  });
});

describe("salesTotals", () => {
  const sales = [
    { amount: 1000, commission_earned: 100, status: "won" as const },
    { amount: 2000, commission_earned: 240, status: "won" as const },
    { amount: 500, commission_earned: 50, status: "lost" as const },
    { amount: 800, commission_earned: 80, status: "pending" as const },
  ];

  it("computes revenue and commission from won sales only", () => {
    const t = salesTotals(sales);
    expect(t.totalRevenue).toBe(3000);
    expect(t.totalCommission).toBe(340);
  });

  it("computes average and largest sale", () => {
    const t = salesTotals(sales);
    expect(t.averageSale).toBe(1500);
    expect(t.largestSale).toBe(2000);
  });

  it("computes win rate over closed deals and conversion over all", () => {
    const t = salesTotals(sales);
    expect(t.winRate).toBe(round2((2 / 3) * 100));
    expect(t.conversionRate).toBe(50);
  });

  it("handles empty input", () => {
    const t = salesTotals([]);
    expect(t.totalRevenue).toBe(0);
    expect(t.winRate).toBe(0);
    expect(t.averageSale).toBe(0);
  });
});

describe("payroll", () => {
  it("calculates hours worked minus break", () => {
    expect(hoursWorked({ startTime: "09:00", finishTime: "17:30", breakMinutes: 30 })).toBe(8);
    expect(hoursWorked({ startTime: "10:00", finishTime: "16:00", breakMinutes: 0 })).toBe(6);
  });

  it("handles overnight shifts", () => {
    expect(hoursWorked({ startTime: "22:00", finishTime: "06:00", breakMinutes: 0 })).toBe(8);
  });

  it("never returns negative hours", () => {
    expect(hoursWorked({ startTime: "09:00", finishTime: "09:10", breakMinutes: 60 })).toBe(0);
  });

  it("calculates gross pay with ordinary hours", () => {
    expect(grossPay({ hours: 8, hourlyRate: 32.5 })).toBe(260);
  });

  it("applies penalty multiplier", () => {
    expect(grossPay({ hours: 5.5, hourlyRate: 32.5, penaltyMultiplier: 1.5 })).toBe(268.13);
  });

  it("pays overtime at 1.5x base rate", () => {
    // 8 ordinary + 2 overtime at $30/h → 240 + 90
    expect(grossPay({ hours: 10, hourlyRate: 30, overtimeHours: 2 })).toBe(330);
  });

  it("adds bonuses and commission", () => {
    expect(grossPay({ hours: 8, hourlyRate: 30, bonuses: 50, commission: 100 })).toBe(390);
  });

  it("calculates tax, super and net", () => {
    expect(taxWithheld(1000, 21)).toBe(210);
    expect(superAmount(1000, 12)).toBe(120);
    expect(netPay(1000, 210)).toBe(790);
  });
});

describe("budget", () => {
  const categories = [
    { id: "a", monthly_budget: 300 },
    { id: "b", monthly_budget: 500 },
  ];
  const expenses = [
    { category_id: "a", amount: 100 },
    { category_id: "a", amount: 250 },
    { category_id: "b", amount: 200 },
    { category_id: null, amount: 50 },
  ];

  it("sums spend per category", () => {
    expect(categorySpend("a", expenses)).toBe(350);
    expect(categorySpend("b", expenses)).toBe(200);
  });

  it("builds a summary with over-budget detection", () => {
    const s = budgetSummary(categories, expenses);
    expect(s.totalBudget).toBe(800);
    expect(s.totalSpent).toBe(600);
    expect(s.totalRemaining).toBe(200);
    expect(s.overspentCount).toBe(1);
    const catA = s.perCategory.find((c) => c.id === "a")!;
    expect(catA.over).toBe(true);
    expect(catA.pctUsed).toBe(round2((350 / 300) * 100));
  });
});

describe("pctChange", () => {
  it("computes percentage change", () => {
    expect(pctChange(120, 100)).toBe(20);
    expect(pctChange(80, 100)).toBe(-20);
  });
  it("returns null when previous is zero", () => {
    expect(pctChange(100, 0)).toBeNull();
  });
});
