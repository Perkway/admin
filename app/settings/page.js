import Link from 'next/link'
import { SignOutForm } from '../account-menu'
import PortalShell from '../portal-shell'
import { requireEmployee } from '../../lib/portal-access'

export default async function Settings() {
  const user = await requireEmployee()

  return (
    <PortalShell current="settings">
      <h1>Settings</h1>
      <section className="settings-card" aria-labelledby="account-heading">
        <h2 id="account-heading">Account</h2>
        <dl className="account-details">
          <dt>Email address</dt>
          <dd>{user.email}</dd>
          <dt>Email status</dt>
          <dd>Verified</dd>
          <dt>Account ID</dt>
          <dd>{user.id}</dd>
        </dl>
        <SignOutForm buttonClass="secondary" />
      </section>
      <section className="settings-card" aria-labelledby="bank-heading">
        <h2 id="bank-heading">Bank accounts</h2>
        <p><Link href="/settings/bank-accounts">Manage bank accounts</Link></p>
      </section>
    </PortalShell>
  )
}
