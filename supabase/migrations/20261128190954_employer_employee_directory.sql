create schema if not exists perkway_internal;
revoke all on schema perkway_internal from public, anon, authenticated;
grant usage on schema perkway_internal to authenticated;

create function perkway_internal.employer_employee_directory(p_employer_id uuid, p_employee_id uuid)
returns table (
  user_id uuid,
  starts_on date,
  ends_on date,
  payroll_id text,
  employee_email text,
  employee_name text
)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, m.starts_on, m.ends_on, m.payroll_id, u.email::text,
    coalesce(
      nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
      nullif(concat_ws(' ',
        nullif(btrim(u.raw_user_meta_data ->> 'first_name'), ''),
        nullif(btrim(u.raw_user_meta_data ->> 'last_name'), '')
      ), '')
    )
  from public.employer_memberships m
  join auth.users u on u.id = m.user_id
  where m.employer_id = p_employer_id
    and (p_employee_id is null or m.user_id = p_employee_id)
    and exists (
      select 1 from public.employer_admins a
      where a.employer_id = m.employer_id and a.user_id = (select auth.uid())
    );
$$;
revoke all on function perkway_internal.employer_employee_directory(uuid, uuid) from public, anon, authenticated;
grant execute on function perkway_internal.employer_employee_directory(uuid, uuid) to authenticated;

create function public.employer_employee_directory(p_employer_id uuid, p_employee_id uuid default null)
returns table (
  user_id uuid,
  starts_on date,
  ends_on date,
  payroll_id text,
  employee_email text,
  employee_name text
)
language sql stable security invoker set search_path = ''
as $$
  select * from perkway_internal.employer_employee_directory(p_employer_id, p_employee_id);
$$;
revoke all on function public.employer_employee_directory(uuid, uuid) from public, anon, authenticated;
grant execute on function public.employer_employee_directory(uuid, uuid) to authenticated;
