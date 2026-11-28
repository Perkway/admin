import { createHash } from 'node:crypto'
import Stripe from 'stripe'
import { serviceSupabase } from './supabase'

export function stripeBankConfig() {
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY
  const secretKey = process.env.STRIPE_SECRET_KEY
  const mode = /^pk_(test|live)_/.exec(publishableKey ?? '')?.[1]
  if (!mode || !new RegExp(`^(sk|rk)_${mode}_`).test(secretKey ?? '')) return null
  const supabase = serviceSupabase()
  if (!supabase) return null

  return {
    publishableKey,
    scope: createHash('sha256').update(publishableKey).digest('hex'),
    stripe: new Stripe(secretKey),
    supabase,
  }
}

export async function bankCustomer({ supabase, scope }, userId) {
  const { data, error } = await supabase.from('stripe_bank_customers')
    .select('stripe_customer_id').eq('user_id', userId).eq('stripe_scope', scope).maybeSingle()
  if (error) throw error
  return data?.stripe_customer_id
}
