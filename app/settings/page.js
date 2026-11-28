import Link from 'next/link'
import PortalShell from '../portal-shell'
import { isAdmin, requireUser, serverSupabase } from '../../lib/supabase'
import { signOut } from '../sign-in/actions'

export default async function Settings({ searchParams }) {
  const user = await requireUser()
  const { signOut: signOutStatus } = await searchParams
  const supabase = await serverSupabase()
  const { data: reviewer } = await supabase.from('perkway_claim_reviewers')
    .select('user_id').eq('user_id', user.id).maybeSingle()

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
        <p><Link href="/admin">Employer portal</Link></p>
        {reviewer && <p><Link href="/staff/claims">Perkway claim reviews</Link></p>}
        {isAdmin(user) && <p><Link href="/dashboard">Admin dashboard</Link></p>}
        {signOutStatus === 'failed' && <p className="error" role="alert">Could not sign out. Try again.</p>}
        <form action={signOut}><button className="secondary">Sign out</button></form>
      </section>
      <section className="settings-card" aria-labelledby="bank-heading">
        <h2 id="bank-heading">Bank accounts</h2>
        <p><Link href="/settings/bank-accounts">Manage bank accounts</Link></p>
      </section>
    </PortalShell>
  )
}
