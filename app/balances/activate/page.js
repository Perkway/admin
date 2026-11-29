import { redirect } from 'next/navigation'
import PortalShell from '../../portal-shell'
import { benefitActivationPolicy, coreAgreementIds, getBenefitActivation } from '../../../lib/benefit-activation'
import { needsDevSetup, requireEmployee } from '../../../lib/portal-access'
import ActivationForm from './activation-form'

export const metadata = { title: 'Finish setup | Perkway' }

const publishedAgreements = [
  { title: 'Stripe Services Agreement', url: 'https://stripe.com/en-us/legal/ssa' },
  { title: 'Stripe Connected Account Agreement', url: 'https://stripe.com/en-us/legal/connect-account' },
  {
    title: 'Stripe Business Accounts for Platforms Accountholder Terms',
    url: 'https://stripe.com/legal/ssa-service-terms#stripe-treasury-for-platforms-business-accounts-accountholder',
  },
]

export default async function ActivateBenefits() {
  const user = await requireEmployee(undefined, { allowPendingActivation: true })
  let activation
  let failed = false
  try {
    activation = await getBenefitActivation(user.id)
  } catch {
    failed = true
  }
  if (!failed && (activation ? activation.receipt?.reported_at : !needsDevSetup(user))) redirect('/balances')

  return (
    <PortalShell portal="activation">
      <h1>Finish setup</h1>
      <section className="balance-card claim-panel" aria-label="Benefits agreements">
        {failed ? (
          <p role="alert">We could not load your activation status. Try reloading this page.</p>
        ) : !activation ? (
          <>
            <h2>Review the terms</h2>
            <p>You can read the terms now. You’ll be able to accept them here once your benefits account is ready.</p>
            <ul>
              {(benefitActivationPolicy()?.agreements ?? publishedAgreements).map(({ title, url }) => (
                <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{title}</a></li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p>{activation.receipt
              ? 'Your acceptance is saved. Retry to finish sending it.'
              : 'Review the agreements for your commuter benefits account and card.'}</p>
            <ActivationForm
              coreAgreements={activation.agreements.filter(({ id }) => coreAgreementIds.includes(id))}
              additionalAgreements={activation.agreements.filter(({ id }) => !coreAgreementIds.includes(id))}
              terms={activation.scope.terms_digest}
              retry={Boolean(activation.receipt)}
            />
          </>
        )}
      </section>
    </PortalShell>
  )
}
