'use server'

import { createClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { commuterBenefits, parseCents } from '../../lib/commuter-benefits'
import { isAdmin, requireUser, serverSupabase } from '../../lib/supabase'

export async function updateContribution(_previous, formData) {
  await requireUser()
  const benefit = formData.get('benefit')
  const cents = parseCents(formData.get('amount'))
  if (!commuterBenefits.some(({ id }) => id === benefit) || cents === null) {
    return { error: 'Enter a valid contribution amount in dollars.' }
  }

  const supabase = await serverSupabase()
  const { error } = await supabase.rpc('set_commuter_contribution', {
    p_benefit_type: benefit,
    p_amount_cents: cents,
  })
  if (error) return { error: 'Could not save your contribution. Try again.' }

  revalidatePath(`/balances/${benefit}`)
  return { message: 'Contribution saved.' }
}

export async function updateEmployerMatch(_previous, formData) {
  const user = await requireUser()
  if (!isAdmin(user)) return { error: 'Admin access is required.' }

  const account = String(formData.get('account') ?? '').trim()
  const benefit = formData.get('benefit')
  const cents = parseCents(formData.get('amount'))
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(account)
      || !commuterBenefits.some(({ id }) => id === benefit) || cents === null) {
    return { error: 'Enter a valid account ID and match amount in dollars.' }
  }

  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return { error: 'Employer match updates are unavailable in this environment.' }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await supabase.rpc('set_commuter_employer_match', {
    p_user_id: account,
    p_benefit_type: benefit,
    p_amount_cents: cents,
  })
  if (error?.code === '23503') return { error: 'Account not found.' }
  if (error) return { error: 'Could not save the employer match. Try again.' }

  revalidatePath(`/balances/${benefit}`)
  return { message: 'Employer match saved.' }
}
