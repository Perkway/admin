alter table public.commuter_transactions
  add column employer_id uuid,
  add constraint commuter_transactions_employer_membership_fk
    foreign key (employer_id, user_id)
    references public.employer_memberships (employer_id, user_id);

create index commuter_transactions_by_employer_employee
  on public.commuter_transactions (employer_id, user_id, benefit_type)
  where employer_id is not null;

-- The ledger stores credits as positive amounts and spending as negative amounts.
-- Legacy entries without employer attribution stay private to the employee.
create function perkway_internal.employer_employee_benefit_totals(p_employer_id uuid, p_employee_id uuid)
returns table (
  benefit_type text,
  balance_cents bigint,
  lifetime_funded_cents bigint,
  lifetime_spend_cents bigint
)
language sql stable security definer set search_path = ''
as $$
  select t.benefit_type, sum(t.amount_cents),
    coalesce(sum(t.amount_cents) filter (where t.amount_cents > 0), 0),
    -coalesce(sum(t.amount_cents) filter (where t.amount_cents < 0), 0)
  from public.commuter_transactions t
  where t.employer_id = p_employer_id and t.user_id = p_employee_id
    and exists (
      select 1 from public.employer_admins a
      where a.employer_id = t.employer_id and a.user_id = (select auth.uid())
    )
  group by t.benefit_type;
$$;
revoke all on function perkway_internal.employer_employee_benefit_totals(uuid, uuid) from public, anon, authenticated;
grant execute on function perkway_internal.employer_employee_benefit_totals(uuid, uuid) to authenticated;

create function public.employer_employee_benefit_totals(p_employer_id uuid, p_employee_id uuid)
returns table (
  benefit_type text,
  balance_cents bigint,
  lifetime_funded_cents bigint,
  lifetime_spend_cents bigint
)
language sql stable security invoker set search_path = ''
as $$
  select * from perkway_internal.employer_employee_benefit_totals(p_employer_id, p_employee_id);
$$;
revoke all on function public.employer_employee_benefit_totals(uuid, uuid) from public, anon, authenticated;
grant execute on function public.employer_employee_benefit_totals(uuid, uuid) to authenticated;
