import Link from 'next/link'
import PortalShell from '../portal-shell'
import { requireUser } from '../../lib/supabase'

import { commuterBenefits } from '../../lib/commuter-benefits'

export default async function Balances() {
  await requireUser()
  return (
    <PortalShell current="home">
      <h1>Balances</h1>
      <p><Link href="/elections">Manage monthly elections</Link></p>
      <p className="muted">No commuter benefits balances are available for your account yet.</p>
      <div className="balance-grid">
        {commuterBenefits.map(({ id, name }) => (
          <Link className="balance-card balance-link" href={`/balances/${id}`} key={id}>
            <h2>{name}</h2>
            <p className="balance-amount" aria-label="Balance unavailable">—</p>
            <p className="muted">No balance available</p>
          </Link>
        ))}
      </div>
    </PortalShell>
  )
}
