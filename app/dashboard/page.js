import { redirect } from 'next/navigation'
import AmountForm from '../balances/amount-form'
import PortalShell from '../portal-shell'
import { isAdmin, requireUser } from '../../lib/supabase'

export default async function Dashboard() {
  const user = await requireUser()
  if (!isAdmin(user)) redirect('/')

  return (
    <PortalShell>
      <h1>Admin dashboard</h1>
      <p className="muted">Signed in as {user.email}</p>
      <section className="balance-card transaction-card" aria-labelledby="match-title">
        <h2 id="match-title">Adjust employer match</h2>
        <AmountForm employer />
      </section>
    </PortalShell>
  )
}
