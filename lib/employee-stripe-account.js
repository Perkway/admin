import Stripe from 'stripe'
import { serviceSupabase } from './supabase'

const replayWindow = 29 * 24 * 60 * 60 * 1000
export const recipientAccountIncludes = ['configuration.recipient']
export const employeeAccountIncludes = [...recipientAccountIncludes, 'defaults']
const recipientConnectSettings = {
  dashboard: 'none',
  defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'application' } },
  configuration: {
    recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
  },
  include: recipientAccountIncludes,
}

export function hasRecipientTransfers(account) {
  const transfers = account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers
  return isRecipientWithoutMerchant(account) && Boolean(transfers?.status)
}

export function isPlatformManagedAccount(account) {
  return account.dashboard === 'none' &&
    account.defaults?.responsibilities?.requirements_collector === 'application'
}

function isRecipientWithoutMerchant(account) {
  const configurations = account.applied_configurations ?? []
  return configurations.includes('recipient') && !configurations.includes('merchant')
}

export function stripeConnectSetupError(error) {
  if (['account_creation_liability_unacknowledged', 'account_creation_losses_collector_unavailable'].includes(error?.code)) {
    return 'Stripe Connect setup is incomplete. A platform owner must review the loss responsibilities in Stripe.'
  }
}

export function employeeStripeConfig() {
  const key = process.env.STRIPE_SECRET_KEY
  const mode = /^(?:sk|rk)_(test|live)_/.exec(key ?? '')?.[1]
  const supabase = serviceSupabase()
  return mode && supabase ? { stripe: new Stripe(key), supabase, mode } : null
}

async function linkedAccount(supabase, scope) {
  const { data, error } = await supabase.from('employee_stripe_connected_accounts')
    .select('stripe_connected_account_id').match(scope).maybeSingle()
  if (error) throw error
  return data?.stripe_connected_account_id
}

async function recoverAccount(stripe, employeeId) {
  let existing
  for await (const account of stripe.v2.core.accounts.list({ limit: 20 })) {
    if (account.metadata?.perkway_employee_id !== employeeId) continue
    if (existing) throw new Error('Multiple Stripe accounts match this employee.')
    existing = account
  }
  return existing
}

export async function ensureEmployeeStripeAccount({ stripe, supabase, mode }, employeeId) {
  const { id: platformId } = await stripe.accounts.retrieveCurrent()
  const scope = { user_id: employeeId, stripe_platform_id: platformId, livemode: mode === 'live' }
  const linkedId = await linkedAccount(supabase, scope)
  if (linkedId) {
    const linked = await stripe.v2.core.accounts.retrieve(linkedId, { include: employeeAccountIncludes })
    if (linked.closed || linked.id === platformId || linked.livemode !== scope.livemode) {
      throw new Error('The stored Stripe account is invalid for this enrollment.')
    }
    if (!isPlatformManagedAccount(linked)) {
      return { error: 'The linked Stripe account must let Perkway collect onboarding requirements.' }
    }
    if (!hasRecipientTransfers(linked)) {
      // Only upgrade profiles created by Perkway. A manually linked account needs review.
      if (linked.metadata?.perkway_employee_id !== employeeId ||
          !isRecipientWithoutMerchant(linked)) {
        return { error: 'The linked Stripe account must be a recipient without merchant payments.' }
      }
      await requestRecipientTransfers(stripe, linked)
    }
    return {}
  }

  const { data: employee, error: employeeError } = await supabase.auth.admin.getUserById(employeeId)
  if (employeeError?.status === 404 || employeeError?.code === 'user_not_found') {
    return { error: 'Employee account not found.' }
  }
  if (employeeError) throw employeeError
  if (!employee.user?.email) return { error: 'The employee account must have an email address.' }

  // Keep the original email so retries send the same Stripe payload.
  const { data: reservation, error: reserveError } = await supabase.from('employee_stripe_account_requests')
    .upsert({ ...scope, contact_email: employee.user.email }, {
      onConflict: 'user_id,stripe_platform_id,livemode',
      ignoreDuplicates: true,
    }).select('contact_email, requested_at').maybeSingle()
  if (reserveError) throw reserveError
  const { data: request, error: requestError } = await supabase.from('employee_stripe_account_requests')
    .select('contact_email, requested_at').match(scope).single()
  if (requestError) throw requestError

  // Reconcile attempts nearing the end of Stripe's 30-day replay window.
  const previous = !reservation || Date.now() - Date.parse(request.requested_at) >= replayWindow
    ? await recoverAccount(stripe, employeeId)
    : null
  const account = previous ?? await stripe.v2.core.accounts.create({
    contact_email: request.contact_email,
    identity: { country: 'us', entity_type: 'individual' },
    metadata: { perkway_employee_id: employeeId },
    ...recipientConnectSettings,
  }, { idempotencyKey: `perkway-connect-v2-recipient:${platformId}:${employeeId}:${mode}` })

  if (account.closed || account.id === platformId || account.livemode !== scope.livemode ||
      !isRecipientWithoutMerchant(account) ||
      account.metadata?.perkway_employee_id !== employeeId) {
    throw new Error('Stripe returned an unexpected connected account.')
  }
  const verified = await stripe.v2.core.accounts.retrieve(account.id, { include: employeeAccountIncludes })
  if (!isPlatformManagedAccount(verified)) {
    return { error: 'Stripe did not confirm that Perkway can collect onboarding requirements.' }
  }
  if (previous && !hasRecipientTransfers(verified)) {
    await requestRecipientTransfers(stripe, verified)
  } else if (!hasRecipientTransfers(verified)) {
    throw new Error('Stripe did not confirm the recipient transfer capability.')
  }

  const { error: linkError } = await supabase.from('employee_stripe_connected_accounts')
    .insert({ ...scope, stripe_connected_account_id: account.id })
  if (linkError && (linkError.code !== '23505' || await linkedAccount(supabase, scope) !== account.id)) {
    throw linkError
  }
  return {}
}

async function requestRecipientTransfers(stripe, account) {
  const updated = await stripe.v2.core.accounts.update(account.id, recipientConnectSettings, {
    idempotencyKey: `perkway-connect-recipient-enable:${account.id}:${account.livemode ? 'live' : 'test'}`,
  })
  if (!hasRecipientTransfers(updated)) throw new Error('Stripe did not confirm the recipient transfer capability.')
}
