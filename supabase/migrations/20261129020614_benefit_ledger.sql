create table public.benefit_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9_-]{0,63}$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  sort_order integer not null default 100
);

insert into public.benefit_catalog (code, name, sort_order)
values ('transit', 'Transit', 10), ('parking', 'Parking', 20);

create table public.employer_benefit_plans (
  employer_id uuid not null references public.employers (id) on delete cascade,
  benefit_type text not null references public.benefit_catalog (code),
  currency text not null check (currency = 'USD'),
  version integer not null check (version > 0),
  enabled boolean not null,
  primary key (employer_id, benefit_type, currency, version)
);

-- Existing employer settings remain the source for the built-in plan switches.
-- Each change gets a new version so open authorizations retain their original plan.
create function perkway_internal.sync_commuter_plans()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.employer_benefit_plans (employer_id, benefit_type, currency, version, enabled)
  select new.id, setting.code, 'USD', coalesce(current.version, 0) + 1, setting.enabled
  from (values ('transit', new.transit_enabled), ('parking', new.parking_enabled)) as setting(code, enabled)
  left join lateral (
    select p.version, p.enabled
    from public.employer_benefit_plans p
    where p.employer_id = new.id and p.benefit_type = setting.code and p.currency = 'USD'
    order by p.version desc limit 1
  ) current on true
  where current.enabled is distinct from setting.enabled;
  return new;
end;
$$;

revoke execute on function perkway_internal.sync_commuter_plans() from public, anon, authenticated, service_role;
create trigger sync_commuter_plans
after insert or update of transit_enabled, parking_enabled on public.employers
for each row execute function perkway_internal.sync_commuter_plans();

insert into public.employer_benefit_plans (employer_id, benefit_type, currency, version, enabled)
select e.id, setting.code, 'USD', 1, setting.enabled
from public.employers e
cross join lateral (values ('transit', e.transit_enabled), ('parking', e.parking_enabled)) as setting(code, enabled);

create view public.current_employer_benefit_plans with (security_invoker = true) as
select distinct on (employer_id, benefit_type, currency) employer_id, benefit_type, currency, version, enabled
from public.employer_benefit_plans
order by employer_id, benefit_type, currency, version desc;

create table public.benefit_accounts (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null,
  user_id uuid not null,
  benefit_type text not null references public.benefit_catalog (code),
  currency text not null check (currency = 'USD'),
  posted_cents bigint not null default 0,
  held_cents bigint not null default 0,
  available_cents bigint generated always as (posted_cents - held_cents) stored,
  check (posted_cents >= held_cents and held_cents >= 0),
  foreign key (employer_id, user_id) references public.employer_memberships (employer_id, user_id),
  unique (employer_id, user_id, benefit_type, currency),
  unique (id, employer_id, user_id, benefit_type)
);
create index benefit_accounts_by_user on public.benefit_accounts (user_id);

create table public.benefit_authorizations (
  account_id uuid not null references public.benefit_accounts (id),
  authorization_id text primary key,
  plan_version integer not null,
  open_cents integer not null check (open_cents >= 0)
);

create table public.benefit_ledger_events (
  id text primary key,
  account_id uuid not null references public.benefit_accounts (id),
  operation text not null check (operation in ('fund', 'authorize', 'capture', 'release', 'refund')),
  amount_cents integer not null check (amount_cents > 0),
  reference_id text,
  description text not null,
  outcome text not null check (outcome in ('applied', 'inactive_plan', 'insufficient_funds',
    'duplicate_authorization', 'missing_authorization', 'exceeds_hold', 'missing_capture', 'exceeds_capture')),
  created_at timestamptz not null default now()
);
create index benefit_refunds_by_capture on public.benefit_ledger_events (account_id, reference_id)
  where operation = 'refund' and outcome = 'applied';

alter table public.commuter_transactions
  add column benefit_account_id uuid,
  add column ledger_event_id text unique references public.benefit_ledger_events (id),
  add constraint commuter_transactions_benefit_catalog_fk foreign key (benefit_type) references public.benefit_catalog (code),
  add constraint commuter_transactions_benefit_account_fk foreign key (benefit_account_id, employer_id, user_id, benefit_type)
    references public.benefit_accounts (id, employer_id, user_id, benefit_type),
  add constraint commuter_transactions_ledger_fields check (
    (benefit_account_id is null and ledger_event_id is null) or
    (benefit_account_id is not null and ledger_event_id is not null and employer_id is not null)
  );

-- Replace the old Transit/Parking check with the catalog foreign key.
alter table public.commuter_transactions drop constraint commuter_transactions_benefit_type_check;

alter table public.benefit_catalog enable row level security;
alter table public.employer_benefit_plans enable row level security;
alter table public.benefit_accounts enable row level security;
alter table public.benefit_authorizations enable row level security;
alter table public.benefit_ledger_events enable row level security;

revoke all on public.benefit_catalog, public.employer_benefit_plans, public.current_employer_benefit_plans,
  public.benefit_accounts, public.benefit_authorizations, public.benefit_ledger_events
  from public, anon, authenticated, service_role;
grant select on public.benefit_catalog, public.employer_benefit_plans, public.current_employer_benefit_plans,
  public.benefit_accounts to authenticated, service_role;
grant insert, update (name, sort_order) on public.benefit_catalog to service_role;
grant insert on public.employer_benefit_plans, public.benefit_ledger_events to service_role;
grant insert (employer_id, user_id, benefit_type, currency), update (posted_cents, held_cents)
  on public.benefit_accounts to service_role;
grant select, insert, update (open_cents) on public.benefit_authorizations to service_role;
grant select on public.benefit_ledger_events to service_role;
grant select on public.employer_memberships to service_role;

create policy "Read benefit catalog" on public.benefit_catalog for select to authenticated using (true);
create policy "Read plans for own employer" on public.employer_benefit_plans for select to authenticated using (
  employer_id in (select m.employer_id from public.employer_memberships m where m.user_id = (select auth.uid()))
  or employer_id in (select a.employer_id from public.employer_admins a where a.user_id = (select auth.uid()))
);
create policy "Read own or administered benefit accounts" on public.benefit_accounts for select to authenticated using (
  user_id = (select auth.uid())
  or employer_id in (select a.employer_id from public.employer_admins a where a.user_id = (select auth.uid()))
);

-- Client-readable projection includes enabled benefits before their first funding event.
-- Historical accounts remain visible after a plan or membership ends.
create view public.employee_benefit_balances with (security_invoker = true) as
select
  coalesce(a.employer_id, offered.employer_id) as employer_id,
  coalesce(a.user_id, offered.user_id) as user_id,
  coalesce(a.benefit_type, offered.benefit_type) as benefit_type,
  coalesce(a.currency, offered.currency) as currency,
  e.name as employer_name, c.name as benefit_name, c.sort_order,
  coalesce(a.posted_cents, 0) as posted_cents,
  coalesce(a.held_cents, 0) as held_cents,
  coalesce(a.available_cents, 0) as available_cents
from (
  select m.employer_id, m.user_id, p.benefit_type, p.currency
  from public.employer_memberships m
  join public.current_employer_benefit_plans p on p.employer_id = m.employer_id
  where p.enabled and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date)
) offered
full join public.benefit_accounts a using (employer_id, user_id, benefit_type, currency)
join public.employers e on e.id = coalesce(a.employer_id, offered.employer_id)
join public.benefit_catalog c on c.code = coalesce(a.benefit_type, offered.benefit_type);
revoke all on public.employee_benefit_balances from public, anon, authenticated, service_role;
grant select on public.employee_benefit_balances to authenticated;

-- Funding, authorization and settlement share the same account lock. Each writer
-- adjusts the projection and records the event in the same database transaction.
-- Event IDs must be namespaced by the source (and by mode for payment providers).
create function public.apply_benefit_ledger_event(
  p_employer_id uuid, p_user_id uuid, p_benefit_type text, p_currency text,
  p_event_id text, p_operation text, p_amount_cents integer,
  p_reference_id text default null, p_description text default ''
)
returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  acct public.benefit_accounts%rowtype;
  prior public.benefit_ledger_events%rowtype;
  held public.benefit_authorizations%rowtype;
  current_version integer;
  captured_cents integer;
  refunded_cents bigint;
  result text := 'applied';
  posted_delta integer := 0;
  held_delta integer := 0;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 255
    or p_amount_cents is null or p_amount_cents <= 0
    or p_operation is null or p_operation not in ('fund', 'authorize', 'capture', 'release', 'refund')
    or p_description is null or length(p_description) > 300
    or (p_operation in ('fund', 'capture', 'refund') and btrim(p_description) = '')
    or (p_operation <> 'fund' and (p_reference_id is null or length(btrim(p_reference_id)) not between 1 and 255))
    or (p_operation = 'fund' and p_reference_id is not null) then
    raise exception 'Invalid benefit ledger event' using errcode = '22023';
  end if;

  select p.version into current_version
  from public.current_employer_benefit_plans p
  join public.employer_memberships m on m.employer_id = p.employer_id and m.user_id = p_user_id
  where p.employer_id = p_employer_id and p.benefit_type = p_benefit_type and p.currency = p_currency
    and p.enabled and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date);

  if p_operation = 'fund' and current_version is not null then
    insert into public.benefit_accounts (employer_id, user_id, benefit_type, currency)
    values (p_employer_id, p_user_id, p_benefit_type, p_currency)
    on conflict (employer_id, user_id, benefit_type, currency) do nothing;
  end if;

  select * into acct from public.benefit_accounts a
  where a.employer_id = p_employer_id and a.user_id = p_user_id
    and a.benefit_type = p_benefit_type and a.currency = p_currency
  for update;
  if not found then
    raise exception 'Benefit account is unavailable' using errcode = '22023';
  end if;

  select * into prior from public.benefit_ledger_events where id = p_event_id;
  if found then
    if prior.account_id <> acct.id or prior.operation <> p_operation or prior.amount_cents <> p_amount_cents
      or prior.reference_id is distinct from p_reference_id or prior.description <> p_description then
      raise exception 'Event ID already used with different data' using errcode = '22023';
    end if;
    return prior.outcome;
  end if;

  if p_operation in ('fund', 'authorize') and current_version is null then
    result := 'inactive_plan';
  elsif p_operation = 'fund' then
    posted_delta := p_amount_cents;
  elsif p_operation = 'authorize' then
    if exists (select 1 from public.benefit_authorizations where authorization_id = p_reference_id) then
      result := 'duplicate_authorization';
    elsif acct.available_cents < p_amount_cents then
      result := 'insufficient_funds';
    else
      insert into public.benefit_authorizations (account_id, authorization_id, plan_version, open_cents)
      values (acct.id, p_reference_id, current_version, p_amount_cents);
      held_delta := p_amount_cents;
    end if;
  elsif p_operation in ('capture', 'release') then
    select * into held from public.benefit_authorizations
    where account_id = acct.id and authorization_id = p_reference_id;
    if not found then
      result := 'missing_authorization';
    elsif held.open_cents < p_amount_cents then
      result := 'exceeds_hold';
    else
      update public.benefit_authorizations set open_cents = open_cents - p_amount_cents
      where account_id = acct.id and authorization_id = p_reference_id;
      held_delta := -p_amount_cents;
      if p_operation = 'capture' then
        posted_delta := -p_amount_cents;
      end if;
    end if;
  else
    select amount_cents into captured_cents from public.benefit_ledger_events
    where id = p_reference_id and account_id = acct.id and operation = 'capture' and outcome = 'applied';
    if not found then
      result := 'missing_capture';
    else
      select coalesce(sum(amount_cents), 0) into refunded_cents from public.benefit_ledger_events
      where account_id = acct.id and reference_id = p_reference_id and operation = 'refund' and outcome = 'applied';
      if refunded_cents + p_amount_cents > captured_cents then
        result := 'exceeds_capture';
      else
        posted_delta := p_amount_cents;
      end if;
    end if;
  end if;

  insert into public.benefit_ledger_events (id, account_id, operation, amount_cents, reference_id, description, outcome)
  values (p_event_id, acct.id, p_operation, p_amount_cents, p_reference_id, p_description, result);

  if posted_delta <> 0 or held_delta <> 0 then
    update public.benefit_accounts set posted_cents = posted_cents + posted_delta, held_cents = held_cents + held_delta
    where id = acct.id;
  end if;
  if posted_delta <> 0 then
    insert into public.commuter_transactions
      (user_id, employer_id, benefit_type, occurred_at, description, amount_cents, benefit_account_id, ledger_event_id)
    values (acct.user_id, acct.employer_id, acct.benefit_type, now(), p_description, posted_delta, acct.id, p_event_id);
  end if;
  return result;
end;
$$;

revoke execute on function public.apply_benefit_ledger_event(uuid, uuid, text, text, text, text, integer, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.apply_benefit_ledger_event(uuid, uuid, text, text, text, text, integer, text, text)
  to service_role;

-- Preserve historical totals while keeping card refunds out of lifetime funding.
create or replace function perkway_internal.employer_employee_benefit_totals(p_employer_id uuid, p_employee_id uuid)
returns table (benefit_type text, balance_cents bigint, lifetime_funded_cents bigint, lifetime_spend_cents bigint)
language sql stable security definer set search_path = ''
as $$
  select t.benefit_type, sum(t.amount_cents),
    coalesce(sum(t.amount_cents) filter (where t.amount_cents > 0 and (event.id is null or event.operation = 'fund')), 0),
    -coalesce(sum(t.amount_cents) filter (where t.amount_cents < 0), 0)
  from public.commuter_transactions t
  left join public.benefit_ledger_events event on event.id = t.ledger_event_id
  where t.employer_id = p_employer_id and t.user_id = p_employee_id
    and exists (
      select 1 from public.employer_admins a
      where a.employer_id = t.employer_id and a.user_id = (select auth.uid())
    )
  group by t.benefit_type;
$$;
