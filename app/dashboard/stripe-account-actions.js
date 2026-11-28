'use server'

import Stripe from 'stripe'
import { claimIdPattern } from '../../lib/claims'
import { isAdmin, requireUser, serviceSupabase } from '../../lib/supabase'

export async function linkStripeAccount(_previous, formData) {
  const user = await requireUser()
  if (!isAdmin(user)) return { error: 'Platform admin access is required.' }

  const employee = String(formData.get('employee') ?? '').trim()
  const connectedId = String(formData.get('connectedAccount') ?? '').trim()
  if (!claimIdPattern.test(employee) || !/^acct_[A-Za-z0-9]{1,128}$/.test(connectedId)) {
    return { error: 'Enter a Perkway account ID and a Stripe connected account ID.' }
  }

  const key = process.env.STRIPE_SECRET_KEY
  const mode = /^(?:sk|rk)_(test|live)_/.exec(key ?? '')?.[1]
  const supabase = serviceSupabase()
  if (!supabase || !mode) return { error: 'Stripe account linking is unavailable in this environment.' }

  const stripe = new Stripe(key)
  let platformId
  try {
    const [platform, connected] = await Promise.all([
      stripe.accounts.retrieveCurrent(),
      stripe.accounts.retrieve(connectedId),
    ])
    if (platform.id === connected.id || connected.id !== connectedId) {
      return { error: 'Choose a connected account under the configured Stripe platform.' }
    }
    platformId = platform.id
  } catch {
    return { error: 'Could not verify this connected account on the configured Stripe platform.' }
  }

  const livemode = mode === 'live'
  const { error } = await supabase.from('employee_stripe_connected_accounts').insert({
    user_id: employee,
    stripe_platform_id: platformId,
    stripe_connected_account_id: connectedId,
    livemode,
  })
  if (error?.code === '23503') return { error: 'Perkway employee account not found.' }
  if (error?.code === '23505') {
    const { data } = await supabase.from('employee_stripe_connected_accounts')
      .select('stripe_connected_account_id').eq('user_id', employee)
      .eq('stripe_platform_id', platformId).eq('livemode', livemode).maybeSingle()
    if (data?.stripe_connected_account_id !== connectedId) {
      return { error: 'An account is already linked in this Stripe environment.' }
    }
  } else if (error) {
    return { error: 'Could not save the connected account link.' }
  }

  return { message: `Stripe ${mode} account linked to the employee.` }
}
