import { notFound } from 'next/navigation'
import { requireUser, serverSupabase } from './supabase'

export async function requireClaimReviewer() {
  const user = await requireUser()
  const supabase = await serverSupabase()
  const { data, error } = await supabase.from('perkway_claim_reviewers')
    .select('user_id').eq('user_id', user.id).maybeSingle()
  if (error) throw new Error('Could not verify claims reviewer access.')
  if (!data) notFound()
  return { user, supabase }
}
