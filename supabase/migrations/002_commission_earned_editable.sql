-- Allow commission to be entered as a fixed dollar amount:
-- replace the generated column with a regular editable column.
-- (Already applied to the connected Supabase project.)

alter table public.sales drop column commission_earned;
alter table public.sales add column commission_earned numeric not null default 0;
update public.sales set commission_earned = round(amount * commission_pct / 100.0, 2);
