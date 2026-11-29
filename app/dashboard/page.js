import { CreateEmployerForm } from '../elections/forms'
import { redirect } from 'next/navigation'
import AmountForm from '../balances/amount-form'
import PortalShell from '../portal-shell'
import { portalHome } from '../../lib/portal-access'
import { isAdmin, requireUser, serverSupabase } from '../../lib/supabase'
import StripeAccountForm from './stripe-account-form'

export default async function Dashboard() {
  const supabase = await serverSupabase()
  const user = await requireUser(supabase)
  if (!isAdmin(user)) redirect(await portalHome(supabase, user))

  return (
    <PortalShell portal="platform" current="home">
      <h1>Admin dashboard</h1>
      <p className="muted">Signed in as {user.email}</p>
      <section className="balance-card transaction-card" aria-labelledby="company-setup-title">
        <h2 id="company-setup-title">Create a company</h2>
        <CreateEmployerForm />
      </section>
      <section className="balance-card transaction-card" aria-labelledby="match-title">
        <h2 id="match-title">Adjust employer match</h2>
        <AmountForm employer />
      </section>
      <section className="balance-card transaction-card" aria-labelledby="stripe-setup-title">
        <h2 id="stripe-setup-title">Link employee Stripe account</h2>
        {process.env.STRIPE_SECRET_KEY ? <StripeAccountForm />
          : <p className="muted">Stripe account linking is unavailable in this environment.</p>}
      </section>
    </PortalShell>
  )
}
