import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAdmin, serverSupabase } from '../../lib/supabase'
import { signOut } from '../sign-in/actions'

export default async function AccountPage({ searchParams }) {
  const supabase = await serverSupabase()
  const { data, error } = await supabase.auth.getUser()
  const user = data.user
  if (error || !user?.email_confirmed_at) redirect('/sign-in')

  const { signOut: signOutStatus } = await searchParams
  return (
    <div className="dashboard">
      <header>
        <div className="brand"><span className="mark" aria-hidden="true">P</span> Perkway</div>
        <form action={signOut}><button className="secondary">Sign out</button></form>
      </header>
      <main>
        <h1>Your account</h1>
        {signOutStatus === 'failed' && <p className="error" role="alert">Could not sign out. Try again.</p>}
        <dl className="account-details">
          <dt>Email address</dt>
          <dd>{user.email}</dd>
          <dt>Email status</dt>
          <dd>Verified</dd>
        </dl>
        {isAdmin(user) && <Link href="/dashboard">Admin dashboard</Link>}
      </main>
    </div>
  )
}
