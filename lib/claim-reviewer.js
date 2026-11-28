import { notFound } from 'next/navigation'
import { isAdmin, requireUser, serviceSupabase } from './supabase'

export async function requireClaimReviewer() {
  const user = await requireUser()
  if (!isAdmin(user)) notFound()
  const supabase = serviceSupabase()
  if (!supabase) throw new Error('Platform claim review is unavailable.')
  return { user, supabase }
}
