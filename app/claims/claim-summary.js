import { formatExpenseDate, formatSubmittedDate } from '../../lib/claims'
import { commuterBenefits, formatCents } from '../../lib/commuter-benefits'

export const claimDetailColumns = 'id, benefit_type, expense_date, merchant, amount_cents, notes, status, submitted_at, document_name, reviewed_at, review_note'

export default function ClaimSummary({ claim, showEmployee = false }) {
  return (
    <section className="balance-card claim-panel">
      <div className="claim-detail-heading">
        <h2>{claim.merchant}</h2>
        <span className="claim-status" aria-label={`Status: ${claim.status}`}>{claim.status}</span>
      </div>
      <dl className="account-details">
        {showEmployee && <><dt>Employee account</dt><dd>{claim.user_id}</dd></>}
        <dt>Amount</dt>
        <dd>{formatCents(claim.amount_cents)}</dd>
        <dt>Benefit</dt>
        <dd>{commuterBenefits.find(({ id }) => id === claim.benefit_type)?.name}</dd>
        <dt>Expense date</dt>
        <dd><time dateTime={claim.expense_date}>{formatExpenseDate(claim.expense_date)}</time></dd>
        <dt>Submitted</dt>
        <dd><time dateTime={claim.submitted_at}>{formatSubmittedDate(claim.submitted_at)}</time></dd>
        {claim.document_name && <><dt>Supporting document</dt><dd><a href={`${showEmployee ? '/staff' : ''}/claims/${claim.id}/document`}>{claim.document_name}</a></dd></>}
        {claim.notes && <><dt>Notes</dt><dd className="claim-notes">{claim.notes}</dd></>}
        {claim.reviewed_at && <><dt>Reviewed on</dt><dd><time dateTime={claim.reviewed_at}>{formatSubmittedDate(claim.reviewed_at)}</time></dd></>}
        {claim.review_note && <><dt>Reviewer note</dt><dd className="claim-notes">{claim.review_note}</dd></>}
      </dl>
    </section>
  )
}
