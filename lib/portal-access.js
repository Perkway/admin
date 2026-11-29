import { redirect } from 'next/navigation'
import { getBenefitActivation } from './benefit-activation'
import { isAdmin, requireUser, serverSupabase } from './supabase'

export const benefitActivationPath = '/balances/activate'

export function needsDevSetup(user) {
  const email = process.env.PERKWAY_DEV_ONBOARDING_EMAIL?.trim().toLowerCase()
  return Boolean(email && user.email_confirmed_at && user.email?.toLowerCase() === email)
}

async function roleHome(supabase, user) {
  if (isAdmin(user)) return '/dashboard'

  const { data, error } = await supabase.from('employer_admins')
    .select('employer_id').eq('user_id', user.id).limit(1)
  if (error) throw new Error('Could not verify portal access.')
  return data.length ? '/admin' : '/balances'
}

async function employeeHome(user) {
  try {
    const activation = await getBenefitActivation(user.id)
    const pendingSetup = activation ? !activation.receipt?.reported_at : needsDevSetup(user)
    return pendingSetup ? benefitActivationPath : '/balances'
  } catch {
    // The activation page shows a retryable error if status cannot be checked.
    return benefitActivationPath
  }
}

export async function portalHome(supabase, user) {
  const home = await roleHome(supabase, user)
  return home === '/balances' ? employeeHome(user) : home
}

export async function requireEmployee(supabase, { allowPendingActivation = false } = {}) {
  supabase ??= await serverSupabase()
  const user = await requireUser(supabase)
  const home = await roleHome(supabase, user)
  if (home !== '/balances') redirect(home)
  if (!allowPendingActivation && await employeeHome(user) === benefitActivationPath) {
    redirect(benefitActivationPath)
  }
  return user
}
