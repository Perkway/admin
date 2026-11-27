import PortalShell from './portal-shell'
import { requireUser } from '../lib/supabase'

const balanceTypes = ['Transit', 'Parking']

export default async function Home() {
  await requireUser()
  return (
    <PortalShell current="home">
      <h1>Balances</h1>
      <p className="muted">No commuter benefits balances are available for your account yet.</p>
      <div className="balance-grid">
        {balanceTypes.map((name) => (
          <section className="balance-card" aria-label={`${name} balance`} key={name}>
            <h2>{name}</h2>
            <p className="balance-amount" aria-label="Balance unavailable">—</p>
            <p className="muted">No balance available</p>
          </section>
        ))}
      </div>
    </PortalShell>
  )
}
