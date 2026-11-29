'use server'

import { revalidatePath } from 'next/cache'
import { requireEmployee } from '../../../lib/portal-access'
import { bankCustomer, stripeBankConfig } from '../../../lib/stripe-banks'

export async function startBankLink() {
  const user = await requireEmployee()
  const config = stripeBankConfig()
  if (!config) return { error: 'Bank linking is unavailable right now.' }

  try {
    let customer = await bankCustomer(config, user.id)
    if (!customer) {
      const created = await config.stripe.customers.create({}, {
        idempotencyKey: `perkway-bank-customer-${config.scope}-${user.id}`,
      })
      const { error } = await config.supabase.from('stripe_bank_customers').upsert({
        user_id: user.id,
        stripe_scope: config.scope,
        stripe_customer_id: created.id,
      }, { onConflict: 'user_id,stripe_scope', ignoreDuplicates: true })
      if (error) throw error
      customer = await bankCustomer(config, user.id)
      if (!customer) throw new Error('Stripe mapping could not be saved')
    }

    const session = await config.stripe.financialConnections.sessions.create({
      account_holder: { type: 'customer', customer },
      permissions: ['payment_method'],
      filters: { country: 'US' },
    })
    return { clientSecret: session.client_secret }
  } catch {
    return { error: 'Could not start bank linking. Try again.' }
  }
}

export async function disconnectBank(accountId) {
  const user = await requireEmployee()
  const config = stripeBankConfig()
  if (!config || !/^fca_[A-Za-z0-9]+$/.test(accountId)) return { error: 'Bank account unavailable.' }

  try {
    const customer = await bankCustomer(config, user.id)
    if (!customer) return { error: 'Bank account unavailable.' }
    const account = await config.stripe.financialConnections.accounts.retrieve(accountId)
    if (account.account_holder?.type !== 'customer' || account.account_holder.customer !== customer) {
      return { error: 'Bank account unavailable.' }
    }
    if (account.status !== 'disconnected') await config.stripe.financialConnections.accounts.disconnect(accountId)
    revalidatePath('/settings/bank-accounts')
    return { message: 'Bank account disconnected.' }
  } catch {
    return { error: 'Could not disconnect this account. Try again.' }
  }
}
