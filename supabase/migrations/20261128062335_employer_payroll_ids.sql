alter table public.employer_memberships
  add column payroll_id text check (payroll_id ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$'),
  add constraint employer_memberships_payroll_id_unique unique (employer_id, payroll_id);
