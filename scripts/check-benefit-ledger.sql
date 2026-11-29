-- Run against a migrated local database. All fixtures roll back.
begin;
set local plpgsql.check_asserts = on;

insert into auth.users (id, email)
values ('64a72a45-ef43-4e82-89b8-139676980001', 'benefit-ledger-employee@example.test'),
       ('64a72a45-ef43-4e82-89b8-139676980002', 'benefit-ledger-coworker@example.test');

insert into public.employers (id, name)
values ('64a72a45-ef43-4e82-89b8-139676980003', 'Ledger verification');

insert into public.employer_memberships (employer_id, user_id)
values ('64a72a45-ef43-4e82-89b8-139676980003', '64a72a45-ef43-4e82-89b8-139676980001'),
       ('64a72a45-ef43-4e82-89b8-139676980003', '64a72a45-ef43-4e82-89b8-139676980002');

insert into public.benefit_catalog (code, name) values ('bike_fixture', 'Bike fixture');
insert into public.employer_benefit_plans (employer_id, benefit_type, currency, version, enabled)
values ('64a72a45-ef43-4e82-89b8-139676980003', 'bike_fixture', 'USD', 1, true);

insert into public.commuter_transactions (user_id, benefit_type, occurred_at, description, amount_cents)
values ('64a72a45-ef43-4e82-89b8-139676980001', 'transit', now(), 'Legacy history', 50000);

set local role service_role;
do $$
declare
  company constant uuid := '64a72a45-ef43-4e82-89b8-139676980003';
  employee constant uuid := '64a72a45-ef43-4e82-89b8-139676980001';
begin
  assert public.apply_benefit_ledger_event(company, employee, 'transit', 'USD', 'fixture:fund-transit', 'fund', 10000, null, 'Test payroll') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'transit', 'USD', 'fixture:fund-transit', 'fund', 10000, null, 'Test payroll') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:fund-parking', 'fund', 2000, null, 'Test payroll') = 'applied';
  begin
    perform public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:fund-transit', 'fund', 10000, null, 'Test payroll');
    raise exception 'Conflicting replay unexpectedly applied';
  exception when invalid_parameter_value then null;
  end;

  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:auth-one', 'authorize', 1200, 'fixture:hold-one') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:decline', 'authorize', 900, 'fixture:hold-two') = 'insufficient_funds';
  assert public.apply_benefit_ledger_event(company, employee, 'transit', 'USD', 'fixture:duplicate-hold', 'authorize', 1200, 'fixture:hold-one') = 'duplicate_authorization';
  assert public.apply_benefit_ledger_event(company, employee, 'transit', 'USD', 'fixture:wrong-benefit', 'capture', 1200, 'fixture:hold-one', 'Garage') = 'missing_authorization';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:excess', 'capture', 1300, 'fixture:hold-one', 'Garage') = 'exceeds_hold';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:capture', 'capture', 1100, 'fixture:hold-one', 'Garage') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:capture', 'capture', 1100, 'fixture:hold-one', 'Garage') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:release', 'release', 100, 'fixture:hold-one') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:refund', 'refund', 500, 'fixture:capture', 'Garage refund') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'parking', 'USD', 'fixture:excess-refund', 'refund', 601, 'fixture:capture', 'Garage refund') = 'exceeds_capture';
  assert public.apply_benefit_ledger_event(company, employee, 'bike_fixture', 'USD', 'fixture:fund-bike', 'fund', 3000, null, 'Test funding') = 'applied';
  assert public.apply_benefit_ledger_event(company, employee, 'bike_fixture', 'USD', 'fixture:bike-auth', 'authorize', 1800, 'fixture:bike-hold') = 'applied';
  assert (select plan_version = 1 from public.benefit_authorizations where authorization_id = 'fixture:bike-hold');

  insert into public.employer_benefit_plans (employer_id, benefit_type, currency, version, enabled)
  values (company, 'bike_fixture', 'USD', 2, false);
  assert public.apply_benefit_ledger_event(company, employee, 'bike_fixture', 'USD', 'fixture:bike-disabled', 'authorize', 100, 'fixture:other-bike-hold') = 'inactive_plan';
  assert public.apply_benefit_ledger_event(company, employee, 'bike_fixture', 'USD', 'fixture:bike-capture', 'capture', 1800, 'fixture:bike-hold', 'Bike expense') = 'applied';

  assert (select posted_cents = 1400 and held_cents = 0 and available_cents = 1400
    from public.benefit_accounts where employer_id = company and user_id = employee and benefit_type = 'parking');
  assert (select posted_cents = 10000 from public.benefit_accounts
    where employer_id = company and user_id = employee and benefit_type = 'transit');
  assert (select posted_cents = 1200 and held_cents = 0 from public.benefit_accounts
    where employer_id = company and user_id = employee and benefit_type = 'bike_fixture');
  assert (select count(*) = 1 from public.commuter_transactions where ledger_event_id = 'fixture:capture');
end;
$$;
reset role;

update public.employers set parking_enabled = false where id = '64a72a45-ef43-4e82-89b8-139676980003';
do $$
begin
  assert (select version = 2 and not enabled from public.current_employer_benefit_plans
    where employer_id = '64a72a45-ef43-4e82-89b8-139676980003' and benefit_type = 'parking');
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '64a72a45-ef43-4e82-89b8-139676980002';
do $$
begin
  assert (select count(*) = 1 from public.employee_benefit_balances);
  assert (select benefit_type = 'transit' and available_cents = 0 from public.employee_benefit_balances);
  assert not exists (select 1 from public.commuter_transactions where ledger_event_id = 'fixture:capture');
  assert not has_function_privilege('public.apply_benefit_ledger_event(uuid,uuid,text,text,text,text,integer,text,text)', 'EXECUTE');
end;
$$;
set local request.jwt.claim.sub = '64a72a45-ef43-4e82-89b8-139676980001';
do $$
begin
  assert (select available_cents = 1400 from public.employee_benefit_balances where benefit_type = 'parking');
  assert (select available_cents = 1200 from public.employee_benefit_balances where benefit_type = 'bike_fixture');
  assert exists (select 1 from public.commuter_transactions where ledger_event_id = 'fixture:capture');
  assert exists (select 1 from public.commuter_transactions where description = 'Legacy history' and benefit_account_id is null);
end;
$$;

rollback;
