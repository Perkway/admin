import Link from 'next/link'
import PortalShell from '../../portal-shell'
import { formatExpenseDate } from '../../../lib/claims'
import { commuterBenefits, formatCents } from '../../../lib/commuter-benefits'
import { requireClaimReviewer } from '../../../lib/claim-reviewer'

const pageSize = 25

export default async function StaffClaims({ searchParams }) {
  const { supabase } = await requireClaimReviewer()
  const { status, page: requested } = await searchParams
  const filter = status === 'approved' || status === 'denied' ? status : 'submitted'
  const number = Number(requested)
  const page = Number.isSafeInteger(number) && number > 0 && number <= Math.floor(2147483647 / pageSize) ? number : 1
  const offset = (page - 1) * pageSize
  const path = '/staff/claims'
  const { data, error } = await supabase.from('commuter_claims')
    .select('id, merchant, benefit_type, expense_date, amount_cents, status')
    .eq('status', filter)
    .order('submitted_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize)

  return (
    <PortalShell portal="platform" current="claims">
      <Link className="balance-back" href="/settings">← Settings</Link>
      <h1>Perkway claim reviews</h1>
      <nav className="portal-nav claim-filter" aria-label="Claim status">
        {['submitted', 'approved', 'denied'].map((value) => (
          <Link key={value} href={`${path}?status=${value}`} aria-current={filter === value ? 'page' : undefined}>
            {value[0].toUpperCase() + value.slice(1)}
          </Link>
        ))}
      </nav>
      {error ? <p className="error" role="alert">Could not load claim reviews.</p> : (
        <>
          {!data.length && <p className="muted">No {filter} claims on this page.</p>}
          <ul className="claim-list">
            {data.slice(0, pageSize).map((claim) => (
              <li key={claim.id}>
                <Link className="claim-row" href={`${path}/${claim.id}`}>
                  <span>
                    <strong>{claim.merchant}</strong>
                    <span className="muted">{commuterBenefits.find(({ id }) => id === claim.benefit_type)?.name} · {formatExpenseDate(claim.expense_date)}</span>
                  </span>
                  <span className="claim-row-summary"><strong>{formatCents(claim.amount_cents)}</strong><span className="claim-status">{claim.status}</span></span>
                </Link>
              </li>
            ))}
          </ul>
          {(page > 1 || data.length > pageSize) && (
            <nav className="transaction-pagination" aria-label="Claim review pages">
              {page > 1 && <Link href={`${path}?status=${filter}&page=${page - 1}`}>Previous</Link>}
              {data.length > pageSize && <Link href={`${path}?status=${filter}&page=${page + 1}`}>Next</Link>}
            </nav>
          )}
        </>
      )}
    </PortalShell>
  )
}
