create table public.employee_benefit_agreement_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  stripe_platform_id text not null,
  stripe_connected_account_id text not null,
  livemode boolean not null,
  terms_digest text not null check (terms_digest ~ '^[a-f0-9]{64}$'),
  terms_version text not null check (length(terms_version) > 0),
  agreements jsonb not null check (jsonb_typeof(agreements) = 'array'),
  accepted_at timestamptz not null default now(),
  client_ip inet not null,
  reported_at timestamptz,
  unique (user_id, stripe_platform_id, livemode, stripe_connected_account_id, terms_digest)
);

-- Keep receipt history even when an employee's account link is removed.
alter table public.employee_benefit_agreement_acceptances enable row level security;
revoke all on public.employee_benefit_agreement_acceptances from public, anon, authenticated, service_role;
grant select, insert, update (reported_at) on public.employee_benefit_agreement_acceptances to service_role;
