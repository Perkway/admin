import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../../portal-shell'
import ClaimSummary, { claimDetailColumns } from '../../../claims/claim-summary'
import { claimIdPattern } from '../../../../lib/claims'
import { requireClaimReviewer } from '../../../../lib/claim-reviewer'
import ReviewForm from './review-form'

export default async function ReviewClaim({ params }) {
  const { claimId } = await params
  if (!claimIdPattern.test(claimId)) notFound()
  const { supabase, user } = await requireClaimReviewer()
  const { data: claim, error } = await supabase.from('commuter_claims')
    .select(`${claimDetailColumns}, user_id`)
    .eq('id', claimId).maybeSingle()
  if (!error && !claim) notFound()

  return (
    <PortalShell portal="platform" current="claims">
      <Link className="balance-back" href="/staff/claims">← Claim reviews</Link>
      <h1>Review claim</h1>
      {error ? <p className="error" role="alert">Could not load this claim.</p> : (
        <>
          <ClaimSummary claim={claim} showEmployee />
          {claim.status === 'submitted' && (
            <section className="balance-card claim-panel" aria-labelledby="claim-review-title">
              <h2 id="claim-review-title">Decision</h2>
              {claim.user_id === user.id ? <p className="muted">Another Perkway reviewer needs to review your claim.</p>
                : <ReviewForm claim={claimId} />}
            </section>
          )}
        </>
      )}
    </PortalShell>
  )
}
