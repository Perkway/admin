import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../portal-shell'
import { claimIdPattern, formatExpenseDate, formatSubmittedDate } from '../../../lib/claims'
import { commuterBenefits, formatCents } from '../../../lib/commuter-benefits'
import { requireUser, serverSupabase } from '../../../lib/supabase'

export default async function ClaimDetails({ params }) {
  const { id } = await params
  if (!claimIdPattern.test(id)) notFound()
  const user = await requireUser()
  const supabase = await serverSupabase()
  const { data: claim, error } = await supabase.from('commuter_claims')
    .select('id, benefit_type, expense_date, merchant, amount_cents, notes, status, submitted_at, document_name')
    .eq('id', id).eq('user_id', user.id).maybeSingle()
  if (!error && !claim) notFound()

  return (
    <PortalShell current="claims">
      <Link className="balance-back" href="/claims">← All claims</Link>
      <h1>Claim details</h1>
      {error ? <p className="error" role="alert">Could not load this claim. Try reloading the page.</p> : (
        <section className="balance-card claim-panel">
          <div className="claim-detail-heading">
            <h2>{claim.merchant}</h2>
            <span className="claim-status" aria-label={`Status: ${claim.status}`}>{claim.status}</span>
          </div>
          <dl className="account-details">
            <dt>Amount</dt>
            <dd>{formatCents(claim.amount_cents)}</dd>
            <dt>Benefit</dt>
            <dd>{commuterBenefits.find(({ id }) => id === claim.benefit_type)?.name}</dd>
            <dt>Expense date</dt>
            <dd><time dateTime={claim.expense_date}>{formatExpenseDate(claim.expense_date)}</time></dd>
            <dt>Submitted</dt>
            <dd><time dateTime={claim.submitted_at}>{formatSubmittedDate(claim.submitted_at)}</time></dd>
            {claim.document_name && <><dt>Supporting document</dt><dd><Link href={`/claims/${claim.id}/document`} prefetch={false}>{claim.document_name}</Link></dd></>}
            {claim.notes && <><dt>Notes</dt><dd className="claim-notes">{claim.notes}</dd></>}
          </dl>
        </section>
      )}
    </PortalShell>
  )
}
