-- Personal Sales, Budget & Payroll Dashboard: initial schema
-- (Already applied to the connected Supabase project.)

create table public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'AUD',
  date_format text not null default 'DD/MM/YYYY',
  tax_rate numeric not null default 0,
  super_rate numeric not null default 12,
  default_commission_pct numeric not null default 10,
  theme text not null default 'light',
  updated_at timestamptz not null default now()
);

create table public.employers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  hourly_rate numeric not null default 0,
  super_rate numeric not null default 12,
  created_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null default current_date,
  client_name text not null,
  company text,
  amount numeric not null check (amount >= 0),
  commission_pct numeric not null default 0,
  commission_earned numeric generated always as (round(amount * commission_pct / 100.0, 2)) stored,
  lead_source text,
  product text,
  status text not null default 'pending' check (status in ('won','lost','pending')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  monthly_budget numeric not null default 0 check (monthly_budget >= 0),
  color text not null default '#2563EB',
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.budget_categories(id) on delete set null,
  date date not null default current_date,
  description text not null,
  amount numeric not null check (amount >= 0),
  payment_method text,
  is_recurring boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table public.payroll (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid references public.employers(id) on delete set null,
  date date not null default current_date,
  start_time time,
  finish_time time,
  break_minutes integer not null default 0,
  hours_worked numeric not null default 0,
  hourly_rate numeric not null default 0,
  penalty_multiplier numeric not null default 1,
  overtime_hours numeric not null default 0,
  bonuses numeric not null default 0,
  commission numeric not null default 0,
  gross_pay numeric not null default 0,
  tax_withheld numeric not null default 0,
  super_amount numeric not null default 0,
  net_pay numeric not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  goal_type text not null default 'custom',
  target_amount numeric not null default 0,
  period text not null default 'monthly' check (period in ('weekly','monthly','quarterly','yearly','custom')),
  deadline date,
  created_at timestamptz not null default now()
);

create index sales_user_date_idx on public.sales (user_id, date desc);
create index expenses_user_date_idx on public.expenses (user_id, date desc);
create index payroll_user_date_idx on public.payroll (user_id, date desc);

alter table public.settings enable row level security;
alter table public.employers enable row level security;
alter table public.sales enable row level security;
alter table public.budget_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.payroll enable row level security;
alter table public.goals enable row level security;

create policy "own settings" on public.settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own employers" on public.employers for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own sales" on public.sales for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own budget_categories" on public.budget_categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own expenses" on public.expenses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own payroll" on public.payroll for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own goals" on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.settings (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- The trigger runs as the system; API roles must not call this directly.
revoke execute on function public.handle_new_user() from anon, authenticated, public;
