'use server'

import { isIP } from 'node:net'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { coreAgreementIds, getBenefitActivation, recordBenefitAcceptance } from '../../../lib/benefit-activation'
import { requireEmployee } from '../../../lib/portal-access'

export async function acceptBenefitAgreements(_previous, formData) {
  const user = await requireEmployee(undefined, { allowPendingActivation: true })

  try {
    const activation = await getBenefitActivation(user.id)
    if (!activation || formData.get('terms') !== activation.scope.terms_digest) {
      return { error: 'This activation page has changed. Reload it before continuing.' }
    }

    let clientIp
    if (!activation.receipt) {
      const additionalAgreements = activation.agreements.filter(({ id }) => !coreAgreementIds.includes(id))
      if (formData.get('core-agreements') !== 'on' ||
          additionalAgreements.some(({ id }) => formData.get(`agreement-${id}`) !== 'on')) {
        return { error: 'Review and accept each agreement to continue.' }
      }
      const requestHeaders = await headers()
      clientIp = process.env.VERCEL === '1' ? requestHeaders.get('x-vercel-forwarded-for') : ''
      if (!isIP(clientIp ?? '')) {
        return { error: 'We could not verify your connection. Open Perkway directly and try again.' }
      }
    }

    await recordBenefitAcceptance(activation, clientIp)
  } catch {
    return { error: 'We could not finish submitting your agreements. Reload this page to check the status or try again.' }
  }

  revalidatePath('/balances')
  redirect('/balances')
}
