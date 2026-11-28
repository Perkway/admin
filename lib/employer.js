import { notFound } from 'next/navigation'
import { claimIdPattern } from './claims'
import { requireUser, serverSupabase } from './supabase'

export async function requireEmployer(id) {
  if (!claimIdPattern.test(id)) notFound()
  const user = await requireUser()
  const supabase = await serverSupabase()
  const { data, error } = await supabase.from('employer_admins')
    .select('employers(*)').eq('employer_id', id).eq('user_id', user.id).maybeSingle()
  if (error) throw new Error('Could not verify employer access.')
  if (!data?.employers) notFound()
  return { employer: data.employers, supabase }
}
