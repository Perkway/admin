import Link from 'next/link'
import PortalShell from '../../portal-shell'
import { requireEmployee } from '../../../lib/portal-access'
import { bankCustomer, stripeBankConfig } from '../../../lib/stripe-banks'
import BankControls from './bank-controls'

export default async function BankAccounts() {
  const user = await requireEmployee()
  const config = stripeBankConfig()
  const accounts = []
  let error

  if (config) {
    try {
      const customer = await bankCustomer(config, user.id)
      if (customer) {
        for await (const account of config.stripe.financialConnections.accounts.list({ account_holder: { customer } })) {
          if (account.status !== 'disconnected') accounts.push({
            id: account.id,
            institution: account.institution_name,
            name: account.display_name,
            last4: account.last4,
            status: account.status,
          })
        }
      }
    } catch {
      error = 'Could not load linked bank accounts. Try reloading the page.'
    }
  }

  return (
    <PortalShell current="settings">
      <Link className="balance-back" href="/settings">← Settings</Link>
      <h1>Bank accounts</h1>
      <section className="balance-card claim-panel">
        {!config ? <p className="muted">Bank linking is unavailable until Stripe is connected.</p>
          : error ? <p className="error" role="alert">{error}</p>
          : <BankControls accounts={accounts} publishableKey={config.publishableKey} />}
      </section>
    </PortalShell>
  )
}
