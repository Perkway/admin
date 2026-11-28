create table public.commuter_contribution_settings (
  user_id uuid not null references auth.users (id) on delete cascade,
  benefit_type text not null check (benefit_type in ('transit', 'parking')),
  employee_contribution_cents integer check (employee_contribution_cents >= 0),
  employer_match_cents integer check (employer_match_cents >= 0),
  primary key (user_id, benefit_type)
);

create table public.commuter_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  benefit_type text not null check (benefit_type in ('transit', 'parking')),
  occurred_at timestamptz not null,
  description text not null check (length(trim(description)) > 0),
  amount_cents integer not null
);

create index commuter_transactions_by_account
  on public.commuter_transactions (user_id, benefit_type, occurred_at desc, id desc);

alter table public.commuter_contribution_settings enable row level security;
alter table public.commuter_transactions enable row level security;

revoke all on public.commuter_contribution_settings, public.commuter_transactions from public, anon, authenticated;
grant select on public.commuter_contribution_settings, public.commuter_transactions to authenticated, service_role;
grant insert (user_id, benefit_type, employee_contribution_cents)
  on public.commuter_contribution_settings to authenticated;
grant update (employee_contribution_cents)
  on public.commuter_contribution_settings to authenticated;
grant insert, update on public.commuter_contribution_settings, public.commuter_transactions to service_role;

create policy "Read own contribution settings" on public.commuter_contribution_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own contribution settings" on public.commuter_contribution_settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own contribution settings" on public.commuter_contribution_settings
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Read own commuter transactions" on public.commuter_transactions
  for select to authenticated using ((select auth.uid()) = user_id);

create function public.set_commuter_contribution(p_benefit_type text, p_amount_cents integer)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.commuter_contribution_settings (user_id, benefit_type, employee_contribution_cents)
  values ((select auth.uid()), p_benefit_type, p_amount_cents)
  on conflict (user_id, benefit_type) do update
    set employee_contribution_cents = excluded.employee_contribution_cents;
$$;

revoke all on function public.set_commuter_contribution(text, integer) from public, anon, authenticated;
grant execute on function public.set_commuter_contribution(text, integer) to authenticated;

create function public.set_commuter_employer_match(p_user_id uuid, p_benefit_type text, p_amount_cents integer)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.commuter_contribution_settings (user_id, benefit_type, employer_match_cents)
  values (p_user_id, p_benefit_type, p_amount_cents)
  on conflict (user_id, benefit_type) do update
    set employer_match_cents = excluded.employer_match_cents;
$$;

revoke all on function public.set_commuter_employer_match(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.set_commuter_employer_match(uuid, text, integer) to service_role;
