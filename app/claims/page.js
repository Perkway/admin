import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../portal-shell'
import { formatExpenseDate } from '../../lib/claims'
import { commuterBenefits, formatCents } from '../../lib/commuter-benefits'
import { requireEmployee } from '../../lib/portal-access'
import { serverSupabase } from '../../lib/supabase'

const pageSize = 25

export default async function Claims({ searchParams }) {
  const user = await requireEmployee()
  const { page: pageParam } = await searchParams
  const requestedPage = Number(pageParam)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const offset = (page - 1) * pageSize
  if (offset > 2147483647 - pageSize) notFound()

  const supabase = await serverSupabase()
  const { data: claims, error } = await supabase.from('commuter_claims')
    .select('id, benefit_type, expense_date, merchant, amount_cents, status')
    .eq('user_id', user.id)
    .order('submitted_at', { ascending: false }).order('id', { ascending: false })
    .range(offset, offset + pageSize)

  return (
    <PortalShell current="claims">
      <div className="claims-heading">
        <h1>Claims</h1>
        <Link className="primary-link" href="/claims/new">Submit a claim</Link>
      </div>
      {error ? (
        <p className="error" role="alert">Could not load your claims. Try reloading the page.</p>
      ) : (
        <>
          {claims.length ? (
            <ul className="claim-list">
              {claims.slice(0, pageSize).map((claim) => (
                <li key={claim.id}>
                  <Link className="claim-row" href={`/claims/${claim.id}`}>
                    <span>
                      <strong>{claim.merchant}</strong>
                      <span className="muted">{commuterBenefits.find(({ id }) => id === claim.benefit_type)?.name} · {formatExpenseDate(claim.expense_date)}</span>
                    </span>
                    <span className="claim-row-summary">
                      <strong>{formatCents(claim.amount_cents)}</strong>
                      <span className="claim-status">{claim.status}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">{page === 1 ? 'You haven’t submitted any claims yet.' : 'No claims on this page.'}</p>}
          {(page > 1 || claims.length > pageSize) && (
            <nav className="transaction-pagination" aria-label="Claim pages">
              {page > 1 && <Link href={page === 2 ? '/claims' : `/claims?page=${page - 1}`}>Previous</Link>}
              {claims.length > pageSize && <Link href={`/claims?page=${page + 1}`}>Next</Link>}
            </nav>
          )}
        </>
      )}
    </PortalShell>
  )
}
