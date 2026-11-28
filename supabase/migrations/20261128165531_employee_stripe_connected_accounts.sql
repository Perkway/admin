create table public.employee_stripe_connected_accounts (
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_platform_id text not null check (stripe_platform_id ~ '^acct_[A-Za-z0-9]+$'),
  stripe_connected_account_id text not null check (
    stripe_connected_account_id ~ '^acct_[A-Za-z0-9]+$' and stripe_connected_account_id <> stripe_platform_id
  ),
  livemode boolean not null,
  linked_at timestamptz not null default now(),
  primary key (user_id, stripe_platform_id, livemode),
  unique (stripe_platform_id, livemode, stripe_connected_account_id)
);

alter table public.employee_stripe_connected_accounts enable row level security;
revoke all on public.employee_stripe_connected_accounts from public, anon, authenticated, service_role;
grant select, insert on public.employee_stripe_connected_accounts to service_role;
