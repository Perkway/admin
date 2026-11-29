import { notFound, redirect } from 'next/navigation'
import { claimIdPattern } from './claims'
import { isAdmin, requireUser, serverSupabase } from './supabase'

export async function managedEmployers() {
  const supabase = await serverSupabase()
  const user = await requireUser(supabase)
  const { data, error } = await supabase.from('employer_admins')
    .select('employers(id, name)').eq('user_id', user.id)
  const platformAdmin = isAdmin(user)
  if (error) throw new Error('Could not load your companies.')

  const employers = data.map(({ employers: employer }) => employer)
  if (!platformAdmin && !employers.length) redirect('/balances')
  return { employers, platformAdmin }
}

export async function requireEmployer(id) {
  if (!claimIdPattern.test(id)) notFound()
  const supabase = await serverSupabase()
  const user = await requireUser(supabase)
  const { data, error } = await supabase.from('employer_admins')
    .select('employers(*)').eq('employer_id', id).eq('user_id', user.id).maybeSingle()
  if (error) throw new Error('Could not verify employer access.')
  if (!data?.employers) notFound()
  return { employer: data.employers, supabase }
}
