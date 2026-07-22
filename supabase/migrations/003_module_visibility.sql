-- Optional modules: payroll and budget hidden by default, toggleable in Settings.
-- (Already applied to the connected Supabase project.)

alter table public.settings add column show_payroll boolean not null default false;
alter table public.settings add column show_budget boolean not null default false;
