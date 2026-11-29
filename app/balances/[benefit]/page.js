import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../portal-shell'
import { loadBenefitBalances } from '../../../lib/benefit-balances'
import { commuterBenefits, formatCents } from '../../../lib/commuter-benefits'
import { requireEmployee } from '../../../lib/portal-access'
import { serverSupabase } from '../../../lib/supabase'
import AmountForm from '../amount-form'

const pageSize = 25
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'America/Los_Angeles' })

export default async function BalanceDetails({ params, searchParams }) {
  const { benefit: id } = await params
  const supabase = await serverSupabase()
  const user = await requireEmployee(supabase)
  const { benefits, error } = await loadBenefitBalances(supabase, user.id)
  if (error) throw new Error('Could not load your benefits balances.')
  const benefit = benefits.find((item) => item.id === id)
  if (!benefit) notFound()
  const hasContributionSettings = commuterBenefits.some((item) => item.id === id)

  const { page: pageParam } = await searchParams
  const requestedPage = Number(pageParam)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const offset = (page - 1) * pageSize
  if (offset > 2147483647 - pageSize) notFound()

  const [settings, activity] = await Promise.all([
    hasContributionSettings && supabase.from('commuter_contribution_settings')
      .select('employee_contribution_cents, employer_match_cents')
      .eq('user_id', user.id).eq('benefit_type', id).maybeSingle(),
    supabase.from('commuter_transactions')
      .select('id, occurred_at, description, amount_cents, benefit_account_id')
      .eq('user_id', user.id).eq('benefit_type', id)
      .order('occurred_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize),
  ])
  const transactions = activity.data ?? []
  const contribution = settings?.data?.employee_contribution_cents
  const match = settings?.data?.employer_match_cents
  const href = `/balances/${id}`

  return (
    <PortalShell current="home">
      <Link className="balance-back" href="/balances">← All balances</Link>
      <h1>{benefit.name} balance</h1>
      <div className="balance-grid">
        {benefit.accounts.length === 0 && (
          <section className="balance-card">
            <h2>Available balance</h2>
            <p className="muted">No available balance</p>
          </section>
        )}
        {benefit.accounts.map((account) => (
          <section className="balance-card" key={account.employer_id}>
            <h2>Available balance</h2>
            <p className="muted">{account.employer_name}</p>
            <p className="balance-amount">{formatCents(account.available_cents)}</p>
            {account.held_cents > 0 && <p className="muted">{formatCents(account.held_cents)} pending</p>}
          </section>
        ))}
        {hasContributionSettings && <section className="balance-card">
          <h2>Contribution preferences</h2>
          <p><Link href="/elections">Manage monthly elections</Link></p>
          {settings.error ? <p className="error">Could not load contribution settings.</p> : (
            <>
              <p>Employer match <strong>{match == null ? 'Not configured' : formatCents(match)}</strong></p>
              <AmountForm key={contribution} benefit={id} cents={contribution} />
            </>
          )}
        </section>}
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
                      <td>{transaction.description}{!transaction.benefit_account_id && <small className="muted"> · Prior activity</small>}</td>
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
