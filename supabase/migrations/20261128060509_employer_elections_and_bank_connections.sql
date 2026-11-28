alter table public.commuter_claims
  add column document_path text,
  add column document_name text,
  add constraint commuter_claim_document_pair check (
    (document_path is null and document_name is null)
    or (document_path is not null and document_name is not null
        and char_length(document_name) between 1 and 200
        and document_path ~ ('^' || user_id || '/' || id || '/[0-9a-f]{64}$'))
  );

grant insert (document_path, document_name) on public.commuter_claims to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('claim-documents', 'claim-documents', false, 3145728, array['application/pdf','image/jpeg','image/png']);

create policy "Upload own claim document" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'claim-documents' and name ~ ('^' || (select auth.uid()) || '/[0-9a-f-]{36}/[0-9a-f]{64}$'));

create policy "Read own claim documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'claim-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create table public.stripe_bank_customers (
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_scope text not null,
  stripe_customer_id text not null,
  primary key (user_id, stripe_scope),
  unique (stripe_scope, stripe_customer_id)
);

alter table public.stripe_bank_customers enable row level security;
revoke all on public.stripe_bank_customers from public, anon, authenticated;
grant select, insert on public.stripe_bank_customers to service_role;

create table public.employers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  transit_enabled boolean not null default true,
  parking_enabled boolean not null default true,
  transit_match_cents integer not null default 0 check (transit_match_cents >= 0),
  parking_match_cents integer not null default 0 check (parking_match_cents >= 0),
  election_cutoff_day smallint not null default 20 check (election_cutoff_day between 1 and 28)
);

create table public.employer_admins (
  employer_id uuid not null references public.employers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (employer_id, user_id)
);
create index employer_admins_by_user on public.employer_admins (user_id);

create table public.employer_memberships (
  employer_id uuid not null references public.employers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  starts_on date not null default current_date,
  ends_on date check (ends_on >= starts_on),
  primary key (employer_id, user_id)
);
create index employer_memberships_by_user on public.employer_memberships (user_id);

create table public.commuter_elections (
  employer_id uuid not null,
  user_id uuid not null,
  benefit_type text not null check (benefit_type in ('transit','parking')),
  effective_month date not null check (extract(day from effective_month) = 1),
  employee_cents integer not null check (employee_cents >= 0),
  primary key (employer_id, user_id, benefit_type, effective_month),
  foreign key (employer_id, user_id)
    references public.employer_memberships (employer_id, user_id)
);
create index commuter_elections_by_employer_month on public.commuter_elections (employer_id, effective_month);

alter table public.employers enable row level security;
alter table public.employer_admins enable row level security;
alter table public.employer_memberships enable row level security;
alter table public.commuter_elections enable row level security;

revoke all on public.employers, public.employer_admins, public.employer_memberships, public.commuter_elections
  from public, anon, authenticated;
grant select on public.employers, public.employer_admins, public.employer_memberships, public.commuter_elections
  to authenticated;
grant update (name, transit_enabled, parking_enabled, transit_match_cents, parking_match_cents)
  on public.employers to authenticated;
grant insert, update on public.employer_memberships, public.commuter_elections to authenticated;
grant select, insert on public.employers, public.employer_admins to service_role;

create policy "Read own employer administration assignments" on public.employer_admins
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own employer or employer administered" on public.employers
  for select to authenticated using (
    id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
    or id in (select employer_id from public.employer_memberships where user_id = (select auth.uid()))
  );
create policy "Administrators update assigned employer" on public.employers
  for update to authenticated using (
    id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );
create policy "Read own enrollment or administered enrollments" on public.employer_memberships
  for select to authenticated using (
    user_id = (select auth.uid())
    or employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );
create policy "Administrators enroll employees for own employer" on public.employer_memberships
  for insert to authenticated with check (
    employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );
create policy "Administrators update enrollments for own employer" on public.employer_memberships
  for update to authenticated using (
    employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );
create policy "Read own elections or administered elections" on public.commuter_elections
  for select to authenticated using (
    user_id = (select auth.uid())
    or employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );

create function public.commuter_election_month(cutoff_day integer)
returns date
language sql stable security invoker set search_path = ''
as $$
  select (date_trunc('month', local_now) + case
    when extract(day from local_now) <= cutoff_day then interval '1 month'
    else interval '2 months'
  end)::date
  from (select statement_timestamp() at time zone 'America/Los_Angeles' as local_now) t;
$$;
revoke all on function public.commuter_election_month(integer) from public, anon, authenticated;
grant execute on function public.commuter_election_month(integer) to authenticated;

create function public.can_save_commuter_election(target_employer uuid, target_user uuid, benefit text, month date)
returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1
    from public.employers e
    join public.employer_memberships m on m.employer_id = e.id
    where e.id = target_employer and m.user_id = target_user
      and (target_user = (select auth.uid()) or exists (
        select 1 from public.employer_admins a
        where a.employer_id = e.id and a.user_id = (select auth.uid())
      ))
      and month = public.commuter_election_month(e.election_cutoff_day)
      and m.starts_on <= month and (m.ends_on is null or m.ends_on >= month)
      and case benefit when 'transit' then e.transit_enabled when 'parking' then e.parking_enabled else false end
  );
$$;
revoke all on function public.can_save_commuter_election(uuid,uuid,text,date) from public, anon, authenticated;
grant execute on function public.can_save_commuter_election(uuid,uuid,text,date) to authenticated;

create policy "Enter eligible monthly elections" on public.commuter_elections
  for insert to authenticated with check (
    public.can_save_commuter_election(employer_id, user_id, benefit_type, effective_month)
  );
create policy "Update eligible monthly elections" on public.commuter_elections
  for update to authenticated
  using (public.can_save_commuter_election(employer_id, user_id, benefit_type, effective_month))
  with check (public.can_save_commuter_election(employer_id, user_id, benefit_type, effective_month));

create function public.create_employer_with_admin(p_name text, p_admin_id uuid)
returns uuid
language sql security invoker set search_path = ''
as $$
  with new_employer as (
    insert into public.employers (name) values (p_name) returning id
  )
  insert into public.employer_admins (employer_id, user_id)
  select id, p_admin_id from new_employer returning employer_id;
$$;
revoke all on function public.create_employer_with_admin(text,uuid) from public, anon, authenticated;
grant execute on function public.create_employer_with_admin(text,uuid) to service_role;
