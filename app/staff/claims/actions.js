'use server'

import { revalidatePath } from 'next/cache'
import { claimIdPattern } from '../../../lib/claims'
import { requireClaimReviewer } from '../../../lib/claim-reviewer'

export async function reviewClaim(_previous, formData) {
  const claimId = String(formData.get('claim') ?? '')
  const status = formData.get('decision')
  const note = String(formData.get('note') ?? '').trim()
  if (!claimIdPattern.test(claimId) ||
      (status !== 'approved' && status !== 'denied')) {
    return { error: 'Choose a review decision.' }
  }
  if (note.length > 1000 || (status === 'denied' && !note)) {
    return { error: 'Enter a reason for denial and keep notes to 1,000 characters or fewer.' }
  }

  const { supabase } = await requireClaimReviewer()
  const { data, error } = await supabase.from('commuter_claims')
    .update({ status, review_note: note || null })
    .eq('id', claimId).eq('status', 'submitted')
    .select('id').maybeSingle()
  if (error) return { error: 'Could not save the review. Try again.' }
  if (!data) return { error: 'This claim was already reviewed or you don’t have permission to review it.' }

  revalidatePath('/staff/claims')
  revalidatePath(`/staff/claims/${claimId}`)
  revalidatePath('/claims')
  revalidatePath(`/claims/${claimId}`)
  return { message: 'Review saved.' }
}
