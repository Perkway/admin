'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { claimIdPattern, isExpenseDate } from '../../lib/claims'
import { commuterBenefits, parseCents } from '../../lib/commuter-benefits'
import { requireUser, serverSupabase } from '../../lib/supabase'

export async function submitClaim(_previous, formData) {
  const user = await requireUser()
  const id = String(formData.get('submissionId') ?? '')
  const benefit = formData.get('benefit')
  const expenseDate = String(formData.get('expenseDate') ?? '')
  const merchant = String(formData.get('merchant') ?? '').trim()
  const amountCents = parseCents(formData.get('amount'))
  const notes = String(formData.get('notes') ?? '').trim()

  if (!claimIdPattern.test(id)) return { error: 'Reload the form and try again.' }
  if (!commuterBenefits.some(({ id }) => id === benefit)) return { error: 'Choose Transit or Parking.' }
  if (!isExpenseDate(expenseDate)) return { error: 'Enter a valid expense date.' }
  if (!merchant || merchant.length > 120) return { error: 'Enter a merchant or provider name up to 120 characters.' }
  if (amountCents === null || amountCents <= 0) return { error: 'Enter an amount greater than zero in USD.' }
  if (notes.length > 1000) return { error: 'Keep notes to 1,000 characters or fewer.' }

  const supabase = await serverSupabase()
  const { error } = await supabase.from('commuter_claims').insert({
    id,
    user_id: user.id,
    benefit_type: benefit,
    expense_date: expenseDate,
    merchant,
    amount_cents: amountCents,
    notes: notes || null,
  })
  if (error?.code === '23505') {
    const { data } = await supabase.from('commuter_claims')
      .select('id').eq('id', id).eq('user_id', user.id).maybeSingle()
    if (data) redirect(`/claims/${data.id}`)
  }
  if (error) return { error: 'Could not submit your claim. Try again.' }

  revalidatePath('/claims')
  redirect(`/claims/${id}`)
}
