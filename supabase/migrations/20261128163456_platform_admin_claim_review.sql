drop policy "Perkway reviewers read submitted claim documents" on storage.objects;
drop policy "Perkway reviewers read claims" on public.commuter_claims;
drop policy "Perkway reviewers decide submitted claims" on public.commuter_claims;
drop policy "Read own Perkway reviewer assignment" on public.perkway_claim_reviewers;
revoke all on public.perkway_claim_reviewers from authenticated, service_role;
revoke update (status, review_note) on public.commuter_claims from authenticated;

grant select on public.commuter_claims to service_role;
grant update (status, review_note, reviewed_by) on public.commuter_claims to service_role;

create or replace function public.record_commuter_claim_review()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if old.status = 'submitted' and new.status in ('approved','denied') then
    new.reviewed_at := statement_timestamp();
    if current_user <> 'service_role' then
      new.reviewed_by := (select auth.uid());
    end if;
    new.review_note := nullif(btrim(new.review_note), '');
  end if;
  return new;
end;
$$;

create function public.decide_commuter_claim(claim_id uuid, reviewer_id uuid, decision text, note text)
returns uuid
language sql security invoker set search_path = ''
as $$
  update public.commuter_claims c
  set status = decision, reviewed_by = reviewer_id, review_note = note
  where c.id = claim_id and c.status = 'submitted' and c.user_id <> reviewer_id
    and decision in ('approved','denied')
  returning c.id;
$$;

revoke all on function public.decide_commuter_claim(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.decide_commuter_claim(uuid,uuid,text,text) to service_role;
