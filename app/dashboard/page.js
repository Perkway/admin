import { redirect } from 'next/navigation'
import PortalShell from '../portal-shell'
import { isAdmin, requireUser } from '../../lib/supabase'

export default async function Dashboard() {
  const user = await requireUser()
  if (!isAdmin(user)) redirect('/')

  return (
    <PortalShell>
      <h1>Admin dashboard</h1>
      <p className="muted">Signed in as {user.email}</p>
    </PortalShell>
  )
}
