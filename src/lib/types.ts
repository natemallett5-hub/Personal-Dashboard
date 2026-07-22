export type SaleStatus = "won" | "lost" | "pending";

export interface Sale {
  id: string;
  user_id: string;
  date: string;
  client_name: string;
  company: string | null;
  amount: number;
  commission_pct: number;
  commission_earned: number;
  lead_source: string | null;
  product: string | null;
  status: SaleStatus;
  notes: string | null;
  created_at: string;
}

export interface BudgetCategory {
  id: string;
  user_id: string;
  name: string;
  monthly_budget: number;
  color: string;
}

export interface Expense {
  id: string;
  user_id: string;
  category_id: string | null;
  date: string;
  description: string;
  amount: number;
  payment_method: string | null;
  is_recurring: boolean;
  notes: string | null;
}

export interface Employer {
  id: string;
  user_id: string;
  name: string;
  hourly_rate: number;
  super_rate: number;
}

export interface PayrollEntry {
  id: string;
  user_id: string;
  employer_id: string | null;
  date: string;
  start_time: string | null;
  finish_time: string | null;
  break_minutes: number;
  hours_worked: number;
  hourly_rate: number;
  penalty_multiplier: number;
  overtime_hours: number;
  bonuses: number;
  commission: number;
  gross_pay: number;
  tax_withheld: number;
  super_amount: number;
  net_pay: number;
  notes: string | null;
}

export interface Goal {
  id: string;
  user_id: string;
  name: string;
  goal_type: string;
  target_amount: number;
  period: string;
  deadline: string | null;
}

export interface Settings {
  user_id: string;
  currency: string;
  date_format: string;
  tax_rate: number;
  super_rate: number;
  default_commission_pct: number;
  theme: string;
  show_payroll: boolean;
  show_budget: boolean;
}
