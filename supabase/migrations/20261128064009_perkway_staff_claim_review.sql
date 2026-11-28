drop policy "Company admins read supporting documents on assigned claims" on storage.objects;
drop policy "Company admins review submitted claims" on public.commuter_claims;
drop policy "Company admins read claims submitted to their company" on public.commuter_claims;
drop policy "Submit own commuter claims" on public.commuter_claims;
drop index public.commuter_claims_by_employer_status;
revoke insert (employer_id) on public.commuter_claims from authenticated;

create policy "Submit own commuter claims" on public.commuter_claims
  for insert to authenticated with check (
    user_id = (select auth.uid()) and employer_id is null
  );

alter table public.commuter_claims
  drop constraint claim_review_valid,
  add constraint claim_review_valid check (
    (status = 'submitted' and reviewed_at is null and reviewed_by is null and review_note is null)
    or (status in ('approved','denied') and reviewed_at is not null
        and (status <> 'denied' or coalesce(length(btrim(review_note)), 0) > 0))
  );

create index commuter_claims_by_status on public.commuter_claims (status, submitted_at desc, id desc);
create index commuter_claims_by_document_path on public.commuter_claims (document_path)
  where document_path is not null;

create table public.perkway_claim_reviewers (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.perkway_claim_reviewers enable row level security;
revoke all on public.perkway_claim_reviewers from public, anon, authenticated;
grant select on public.perkway_claim_reviewers to authenticated;
grant select, insert, delete on public.perkway_claim_reviewers to service_role;

create policy "Read own Perkway reviewer assignment" on public.perkway_claim_reviewers
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Perkway reviewers read claims" on public.commuter_claims
  for select to authenticated using (
    exists (select 1 from public.perkway_claim_reviewers where user_id = (select auth.uid()))
  );

create policy "Perkway reviewers decide submitted claims" on public.commuter_claims
  for update to authenticated
  using (
    status = 'submitted' and user_id <> (select auth.uid())
    and exists (select 1 from public.perkway_claim_reviewers where user_id = (select auth.uid()))
  )
  with check (
    status in ('approved','denied')
    and user_id <> (select auth.uid()) and reviewed_by = (select auth.uid())
    and exists (select 1 from public.perkway_claim_reviewers where user_id = (select auth.uid()))
  );

create policy "Perkway reviewers read submitted claim documents" on storage.objects
  for select to authenticated using (
    bucket_id = 'claim-documents'
    and exists (select 1 from public.perkway_claim_reviewers where user_id = (select auth.uid()))
    and exists (select 1 from public.commuter_claims where document_path = storage.objects.name)
  );
