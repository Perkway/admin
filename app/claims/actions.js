'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { claimIdPattern, isExpenseDate } from '../../lib/claims'
import { commuterBenefits, parseCents } from '../../lib/commuter-benefits'
import { requireEmployee } from '../../lib/portal-access'
import { serverSupabase } from '../../lib/supabase'

export async function submitClaim(_previous, formData) {
  const user = await requireEmployee()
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
  const document = formData.get('document')
  let documentPath = null
  let documentName = null
  if (document instanceof File && document.name) {
    if (!document.size || document.size > 3 * 1024 * 1024) {
      return { error: 'Choose a document up to 3 MB.' }
    }
    const bytes = Buffer.from(await document.arrayBuffer())
    let contentType
    if (bytes.subarray(0, 5).toString() === '%PDF-') contentType = 'application/pdf'
    if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') contentType = 'image/jpeg'
    if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') contentType = 'image/png'
    if (!contentType || contentType !== document.type) return { error: 'Choose a PDF, JPG, or PNG document.' }

    const { data: existing, error: lookupError } = await supabase.from('commuter_claims')
      .select('id').eq('id', id).eq('user_id', user.id).maybeSingle()
    if (existing) redirect(`/claims/${existing.id}`)
    if (lookupError) return { error: 'Could not check the claim. Try again.' }

    const hash = createHash('sha256').update(bytes).digest('hex')
    documentPath = `${user.id}/${id}/${hash}`
    documentName = document.name.replace(/[\x00-\x1f\x7f/\\]/g, '_').slice(0, 200)
    const bucket = supabase.storage.from('claim-documents')
    const { error: uploadError } = await bucket.upload(documentPath, bytes, { contentType, upsert: false })
    if (uploadError) {
      const { error: existingError } = await bucket.info(documentPath)
      if (existingError) return { error: 'Could not upload your document. Try again.' }
    }
  }
  const { error } = await supabase.from('commuter_claims').insert({
    id,
    user_id: user.id,
    benefit_type: benefit,
    expense_date: expenseDate,
    merchant,
    amount_cents: amountCents,
    notes: notes || null,
    document_path: documentPath,
    document_name: documentName,
  })
  if (error?.code === '23505') {
    const { data } = await supabase.from('commuter_claims')
      .select('id').eq('id', id).eq('user_id', user.id).maybeSingle()
    if (data) redirect(`/claims/${data.id}`)
  }
  if (error) return { error: 'Could not submit your claim. Try again.' }

  revalidatePath('/claims')
  revalidatePath('/staff/claims')
  redirect(`/claims/${id}`)
}
