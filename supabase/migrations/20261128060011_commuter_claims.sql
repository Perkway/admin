create table public.commuter_claims (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  benefit_type text not null check (benefit_type in ('transit', 'parking')),
  expense_date date not null,
  merchant text not null check (char_length(btrim(merchant)) between 1 and 120),
  amount_cents integer not null check (amount_cents > 0),
  notes text check (char_length(notes) <= 1000),
  status text not null default 'submitted',
  submitted_at timestamptz not null default now()
);

create index commuter_claims_by_account
  on public.commuter_claims (user_id, submitted_at desc, id desc);

alter table public.commuter_claims enable row level security;
revoke all on public.commuter_claims from public, anon, authenticated;
grant select on public.commuter_claims to authenticated;
grant insert (id, user_id, benefit_type, expense_date, merchant, amount_cents, notes)
  on public.commuter_claims to authenticated;

create policy "Read own commuter claims" on public.commuter_claims
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Submit own commuter claims" on public.commuter_claims
  for insert to authenticated with check ((select auth.uid()) = user_id);
