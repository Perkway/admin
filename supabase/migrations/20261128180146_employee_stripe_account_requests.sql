create table public.employee_stripe_account_requests (
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_platform_id text not null check (stripe_platform_id ~ '^acct_[A-Za-z0-9]+$'),
  livemode boolean not null,
  contact_email text not null,
  requested_at timestamptz not null default now(),
  primary key (user_id, stripe_platform_id, livemode)
);

alter table public.employee_stripe_account_requests enable row level security;
revoke all on public.employee_stripe_account_requests from public, anon, authenticated, service_role;
grant select, insert on public.employee_stripe_account_requests to service_role;
