'use server'

import { revalidatePath } from 'next/cache'
import { claimIdPattern, isExpenseDate } from '../../lib/claims'
import { commuterBenefits, parseCents } from '../../lib/commuter-benefits'
import { isPayrollId } from '../../lib/payroll'
import { isAdmin, requireUser, serverSupabase, serviceSupabase } from '../../lib/supabase'

export async function saveElection(_previous, formData) {
  await requireUser()
  const employer = String(formData.get('employer') ?? '')
  const employee = String(formData.get('employee') ?? '')
  const benefit = formData.get('benefit')
  const month = String(formData.get('month') ?? '')
  const amount = parseCents(formData.get('amount'))

  if (!claimIdPattern.test(employer) || !claimIdPattern.test(employee) ||
      !commuterBenefits.some(({ id }) => id === benefit) ||
      !isExpenseDate(month) || !month.endsWith('-01') || amount === null) {
    return { error: 'Check the employee, benefit, month, and contribution amount.' }
  }

  const supabase = await serverSupabase()
  const { error } = await supabase.from('commuter_elections').upsert({
    employer_id: employer,
    user_id: employee,
    benefit_type: benefit,
    effective_month: month,
    employee_cents: amount,
  }, { onConflict: 'employer_id,user_id,benefit_type,effective_month' })
  if (error?.code === '42501') return { error: 'This election is closed or the employee isn’t eligible for this benefit.' }
  if (error) return { error: 'Could not save the election. Try again.' }

  revalidatePath('/elections')
  revalidatePath(`/admin/${employer}`)
  revalidatePath(`/admin/${employer}/payroll`)
  return { message: 'Election saved.' }
}

export async function saveEmployerPlan(_previous, formData) {
  await requireUser()
  const employer = String(formData.get('employer') ?? '')
  const name = String(formData.get('name') ?? '').trim()
  const transitMatch = parseCents(formData.get('transitMatch'))
  const parkingMatch = parseCents(formData.get('parkingMatch'))

  if (!claimIdPattern.test(employer) || !name || name.length > 120 ||
      transitMatch === null || parkingMatch === null) {
    return { error: 'Check the company name and match amounts.' }
  }

  const supabase = await serverSupabase()
  const { data, error } = await supabase.from('employers').update({
    name,
    transit_enabled: formData.has('transitEnabled'),
    parking_enabled: formData.has('parkingEnabled'),
    transit_match_cents: transitMatch,
    parking_match_cents: parkingMatch,
  }).eq('id', employer).select('id').maybeSingle()
  if (error || !data) return { error: 'Could not update this company’s plan.' }

  revalidatePath('/admin')
  revalidatePath(`/admin/${employer}`)
  revalidatePath(`/admin/${employer}/payroll`)
  revalidatePath('/elections')
  return { message: 'Company plan saved.' }
}

export async function saveEnrollment(_previous, formData) {
  await requireUser()
  const employer = String(formData.get('employer') ?? '')
  const employee = String(formData.get('employee') ?? '').trim()
  const startsOn = String(formData.get('startsOn') ?? '')
  const endsOn = String(formData.get('endsOn') ?? '')

  if (!claimIdPattern.test(employer) || !claimIdPattern.test(employee) ||
      !isExpenseDate(startsOn) || (endsOn && (!isExpenseDate(endsOn) || endsOn < startsOn))) {
    return { error: 'Enter an account ID and valid eligibility dates.' }
  }

  const supabase = await serverSupabase()
  const { error } = await supabase.from('employer_memberships').upsert({
    employer_id: employer,
    user_id: employee,
    starts_on: startsOn,
    ends_on: endsOn || null,
  }, { onConflict: 'employer_id,user_id' })
  if (error?.code === '23503') return { error: 'Employee account not found.' }
  if (error) return { error: 'Could not save this employee’s eligibility.' }

  revalidatePath(`/admin/${employer}`)
  revalidatePath(`/admin/${employer}/payroll`)
  revalidatePath('/elections')
  return { message: 'Eligibility saved.' }
}

export async function createEmployer(_previous, formData) {
  const user = await requireUser()
  if (!isAdmin(user)) return { error: 'Platform admin access is required.' }

  const name = String(formData.get('name') ?? '').trim()
  const admin = String(formData.get('admin') ?? '').trim()
  if (!name || name.length > 120 || !claimIdPattern.test(admin)) {
    return { error: 'Enter the company name and an existing administrator account ID.' }
  }

  const supabase = serviceSupabase()
  if (!supabase) return { error: 'Company setup is unavailable in this environment.' }
  const { error } = await supabase.rpc('create_employer_with_admin', { p_name: name, p_admin_id: admin })
  if (error?.code === '23503') return { error: 'Administrator account not found.' }
  if (error) return { error: 'Could not create the company.' }

  revalidatePath('/admin')
  return { message: 'Company created and administrator assigned.' }
}

export async function savePayrollId(_previous, formData) {
  await requireUser()
  const employer = String(formData.get('employer') ?? '')
  const employee = String(formData.get('employee') ?? '')
  const payrollId = String(formData.get('payrollId') ?? '').trim()
  if (!claimIdPattern.test(employer) || !claimIdPattern.test(employee)) {
    return { error: 'Choose a valid employee account.' }
  }
  if (payrollId && !isPayrollId(payrollId)) {
    return { error: 'Start with a letter or number and use up to 64 letters, numbers, dots, underscores, or hyphens.' }
  }

  const supabase = await serverSupabase()
  const { data, error } = await supabase.from('employer_memberships')
    .update({ payroll_id: payrollId || null }).eq('employer_id', employer).eq('user_id', employee)
    .select('user_id').maybeSingle()
  if (error?.code === '23505') return { error: 'This payroll ID is already assigned to another employee.' }
  if (error || !data) return { error: 'Could not save this payroll ID.' }

  revalidatePath(`/admin/${employer}`)
  revalidatePath(`/admin/${employer}/payroll`)
  return { message: 'Payroll ID saved.' }
}
