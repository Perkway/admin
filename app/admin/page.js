import Link from 'next/link'
import { redirect } from 'next/navigation'
import PortalShell from '../portal-shell'
import { isAdmin, requireUser, serverSupabase } from '../../lib/supabase'

export default async function EmployerPortal() {
  const user = await requireUser()
  const supabase = await serverSupabase()
  const { data, error } = await supabase.from('employer_admins')
    .select('employers(id, name)').eq('user_id', user.id)
  const platformAdmin = isAdmin(user)
  if (!platformAdmin && !error && !data.length) redirect('/balances')

  return (
    <PortalShell>
      <h1>Employer portal</h1>
      {error ? <p className="error" role="alert">Could not load your companies.</p> : data.length ? (
        <ul className="claim-list">
          {data.map(({ employers }) => <li key={employers.id}><Link className="claim-row" href={`/admin/${employers.id}`}>{employers.name}</Link></li>)}
        </ul>
      ) : <p className="muted">You don’t manage any companies yet.</p>}
      {platformAdmin && <p><Link href="/dashboard">Platform administration</Link></p>}
    </PortalShell>
  )
}
