import { createHash } from 'node:crypto'
import { employeeStripeConfig, isPlatformManagedAccount } from './employee-stripe-account'

const apiVersion = '2026-11-18.preview'
export const coreAgreementIds = ['stripe-services', 'connected-account', 'financial-account']
const receiptFields = 'id, accepted_at, client_ip, reported_at'

export function benefitActivationPolicy() {
  try {
    const { platformId, mode, version, agreements } = JSON.parse(process.env.PERKWAY_ACTIVATION_TERMS ?? 'null') ?? {}
    if (!/^acct_[A-Za-z0-9]+$/.test(platformId) || !['test', 'live'].includes(mode) ||
        typeof version !== 'string' || !version.trim() || !Array.isArray(agreements)) return null

    const documents = agreements.map(({ id, title, url }) => {
      if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(id) ||
          typeof title !== 'string' || !title.trim() || typeof url !== 'string') throw new Error('Invalid agreement')
      const link = new URL(url)
      if (link.protocol !== 'https:' || link.username || link.password) throw new Error('Invalid agreement URL')
      return { id, title: title.trim(), url: link.href }
    })
    const ids = new Set(documents.map(({ id }) => id))
    if (ids.size !== documents.length || !coreAgreementIds.every((id) => ids.has(id))) return null
    return { platformId, mode, version: version.trim(), agreements: documents }
  } catch {
    return null
  }
}

export async function getBenefitActivation(userId) {
  const policy = benefitActivationPolicy()
  const config = policy && employeeStripeConfig()
  if (!config || config.mode !== policy.mode) return null

  const { stripe, supabase } = config
  const livemode = config.mode === 'live'
  const employeeScope = { user_id: userId, stripe_platform_id: policy.platformId, livemode }
  const { data: link, error } = await supabase.from('employee_stripe_connected_accounts')
    .select('stripe_connected_account_id').match(employeeScope).maybeSingle()
  if (error) throw error
  if (!link) return null

  const { stripe_connected_account_id: accountId } = link
  const { version, agreements } = policy
  const termsDigest = createHash('sha256').update(JSON.stringify({ employeeScope, accountId, version, agreements })).digest('hex')
  const scope = { ...employeeScope, ...link, terms_digest: termsDigest }
  const receipt = await getReceipt(supabase, scope)
  const activation = { stripe, supabase, scope, version, agreements, receipt }
  if (receipt?.reported_at) return activation

  const platform = await stripe.accounts.retrieveCurrent()
  if (platform.id !== policy.platformId || accountId === platform.id) return null

  const account = await stripe.v2.core.accounts.retrieve(accountId, { include: ['defaults', 'identity'] }, { apiVersion })
  if (account.closed || account.id !== accountId || account.livemode !== livemode ||
      !isPlatformManagedAccount(account) ||
      account.identity?.country?.toUpperCase() !== 'US' || account.identity?.entity_type !== 'individual' ||
      !account.applied_configurations?.includes('money_manager')) return null

  return activation
}

async function getReceipt(supabase, scope) {
  const { data, error } = await supabase.from('employee_benefit_agreement_acceptances')
    .select(receiptFields).match(scope).maybeSingle()
  if (error) throw error
  return data
}

export async function recordBenefitAcceptance(activation, clientIp) {
  const { stripe, supabase, scope, version, agreements } = activation
  let { receipt } = activation
  if (!receipt) {
    const { error } = await supabase.from('employee_benefit_agreement_acceptances')
      .insert({ ...scope, terms_version: version, agreements, client_ip: clientIp })
    if (error && error.code !== '23505') throw error
    receipt = await getReceipt(supabase, scope)
    if (!receipt) throw new Error('Consent receipt could not be read.')
  }
  if (receipt.reported_at) return

  const attestation = {
    date: new Date(receipt.accepted_at).toISOString(),
    ip: receipt.client_ip.split('/')[0],
  }
  await stripe.v2.core.accounts.update(scope.stripe_connected_account_id, {
    identity: {
      attestations: {
        terms_of_service: { account: attestation, money_manager: attestation },
      },
    },
  }, { apiVersion, idempotencyKey: `perkway-benefit-consent:${receipt.id}` })

  const { error } = await supabase.from('employee_benefit_agreement_acceptances')
    .update({ reported_at: new Date().toISOString() }).eq('id', receipt.id).is('reported_at', null)
  if (error) throw error
}
