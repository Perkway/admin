alter table public.commuter_claims
  add column employer_id uuid references public.employers (id),
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users (id) on delete set null,
  add column review_note text check (char_length(review_note) <= 1000),
  add constraint claim_review_valid check (
    (status = 'submitted' and reviewed_at is null and reviewed_by is null and review_note is null)
    or (status in ('approved','denied') and reviewed_at is not null and employer_id is not null
        and (status <> 'denied' or coalesce(length(btrim(review_note)), 0) > 0))
  );

create index commuter_claims_by_employer_status
  on public.commuter_claims (employer_id, status, submitted_at desc, id desc)
  where employer_id is not null;

grant insert (employer_id) on public.commuter_claims to authenticated;
grant update (status, review_note) on public.commuter_claims to authenticated;

drop policy "Submit own commuter claims" on public.commuter_claims;
create policy "Submit own commuter claims" on public.commuter_claims
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (
      employer_id is null or exists (
        select 1
        from public.employer_memberships m
        join public.employers e on e.id = m.employer_id
        where m.employer_id = commuter_claims.employer_id
          and m.user_id = (select auth.uid())
          and m.starts_on <= commuter_claims.expense_date
          and (m.ends_on is null or m.ends_on >= commuter_claims.expense_date)
          and case commuter_claims.benefit_type when 'transit' then e.transit_enabled
              when 'parking' then e.parking_enabled else false end
      )
    )
  );

create policy "Company admins read claims submitted to their company" on public.commuter_claims
  for select to authenticated using (
    employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );

create policy "Company admins review submitted claims" on public.commuter_claims
  for update to authenticated
  using (
    status = 'submitted' and user_id <> (select auth.uid())
    and employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  )
  with check (
    status in ('approved','denied')
    and user_id <> (select auth.uid()) and reviewed_by = (select auth.uid())
    and employer_id in (select employer_id from public.employer_admins where user_id = (select auth.uid()))
  );

create function public.record_commuter_claim_review()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if old.status = 'submitted' and new.status in ('approved','denied') then
    new.reviewed_at := statement_timestamp();
    new.reviewed_by := (select auth.uid());
    new.review_note := nullif(btrim(new.review_note), '');
  end if;
  return new;
end;
$$;
revoke all on function public.record_commuter_claim_review() from public, anon, authenticated;

create trigger record_commuter_claim_review
  before update of status on public.commuter_claims
  for each row execute function public.record_commuter_claim_review();

create policy "Company admins read supporting documents on assigned claims" on storage.objects
  for select to authenticated using (
    bucket_id = 'claim-documents' and exists (
      select 1 from public.commuter_claims c
      join public.employer_admins a on a.employer_id = c.employer_id
      where c.document_path = storage.objects.name and a.user_id = (select auth.uid())
    )
  );
