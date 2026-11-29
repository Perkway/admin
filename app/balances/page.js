import Link from 'next/link'
import PortalShell from '../portal-shell'
import { loadBenefitBalances } from '../../lib/benefit-balances'
import { formatCents } from '../../lib/commuter-benefits'
import { requireEmployee } from '../../lib/portal-access'
import { serverSupabase } from '../../lib/supabase'

export default async function Balances() {
  const supabase = await serverSupabase()
  const user = await requireEmployee(supabase)
  const { benefits, error } = await loadBenefitBalances(supabase, user.id)

  return (
    <PortalShell current="home">
      <h1>Balances</h1>
      <p><Link href="/elections">Manage monthly elections</Link></p>
      {error ? <p className="error" role="alert">Could not load your benefits balances.</p> : (
        <div className="balance-grid">
          {benefits.map(({ id, name, accounts }) => (
            <Link className="balance-card balance-link" href={`/balances/${id}`} key={id}>
              <h2>{name}</h2>
              {accounts.length === 0 && <p className="muted">No available balance</p>}
              {accounts.map((account) => (
                <div key={account.employer_id}>
                  {accounts.length > 1 && <p className="muted">{account.employer_name}</p>}
                  <p className="balance-amount">{formatCents(account.available_cents)}</p>
                  <p className="muted">{account.held_cents > 0
                    ? `Available · ${formatCents(account.held_cents)} pending`
                    : 'Available'}</p>
                </div>
              ))}
            </Link>
          ))}
        </div>
      )}
    </PortalShell>
  )
}
