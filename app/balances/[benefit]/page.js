import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../portal-shell'
import { commuterBenefits, formatCents } from '../../../lib/commuter-benefits'
import { requireUser, serverSupabase } from '../../../lib/supabase'
import AmountForm from '../amount-form'

const pageSize = 25
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'America/Los_Angeles' })

export default async function BalanceDetails({ params, searchParams }) {
  const { benefit: id } = await params
  const benefit = commuterBenefits.find((item) => item.id === id)
  if (!benefit) notFound()

  const user = await requireUser()
  const { page: pageParam } = await searchParams
  const requestedPage = Number(pageParam)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const offset = (page - 1) * pageSize
  if (offset > 2147483647 - pageSize) notFound()

  const supabase = await serverSupabase()
  const [settings, activity] = await Promise.all([
    supabase.from('commuter_contribution_settings')
      .select('employee_contribution_cents, employer_match_cents')
      .eq('user_id', user.id).eq('benefit_type', id).maybeSingle(),
    supabase.from('commuter_transactions')
      .select('id, occurred_at, description, amount_cents')
      .eq('user_id', user.id).eq('benefit_type', id)
      .order('occurred_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize),
  ])
  const transactions = activity.data ?? []
  const contribution = settings.data?.employee_contribution_cents
  const match = settings.data?.employer_match_cents
  const href = `/balances/${id}`

  return (
    <PortalShell current="home">
      <Link className="balance-back" href="/balances">← All balances</Link>
      <h1>{benefit.name} balance</h1>
      <div className="balance-grid">
        <section className="balance-card">
          <h2>Available balance</h2>
          <p className="balance-amount" aria-label="Balance unavailable">—</p>
          <p className="muted">Balance will appear once Stripe is connected.</p>
        </section>
        <section className="balance-card">
          <h2>Contribution preferences</h2>
          <p><Link href="/elections">Manage monthly elections</Link></p>
          {settings.error ? <p className="error">Could not load contribution settings.</p> : (
            <>
              <p>Employer match <strong>{match == null ? 'Not configured' : formatCents(match)}</strong></p>
              <AmountForm key={contribution} benefit={id} cents={contribution} />
            </>
          )}
        </section>
      </div>
      <section className="balance-card transaction-card" aria-labelledby="transactions-title">
        <h2 id="transactions-title">Transactions</h2>
        {activity.error ? <p className="error">Could not load transactions.</p> : (
          <>
            {transactions.length ? (
              <table>
                <thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Amount</th></tr></thead>
                <tbody>
                  {transactions.slice(0, pageSize).map((transaction) => (
                    <tr key={transaction.id}>
                      <td><time dateTime={transaction.occurred_at}>{dateFormat.format(new Date(transaction.occurred_at))}</time></td>
                      <td>{transaction.description}</td>
                      <td>{formatCents(transaction.amount_cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="muted">{page === 1 ? `No ${benefit.name.toLowerCase()} transactions yet.` : 'No transactions on this page.'}</p>}
            {(page > 1 || transactions.length > pageSize) && (
              <nav className="transaction-pagination" aria-label="Transaction pages">
                {page > 1 && <Link href={page === 2 ? href : `${href}?page=${page - 1}`}>Previous</Link>}
                {transactions.length > pageSize && <Link href={`${href}?page=${page + 1}`}>Next</Link>}
              </nav>
            )}
          </>
        )}
      </section>
    </PortalShell>
  )
}
