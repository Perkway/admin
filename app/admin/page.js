import Link from 'next/link'
import { redirect } from 'next/navigation'
import PortalShell from '../portal-shell'
import { managedEmployers } from '../../lib/employer'

export default async function EmployerPortal() {
  const { employers, platformAdmin } = await managedEmployers()
  if (employers.length === 1) redirect(`/admin/${employers[0].id}`)

  return (
    <PortalShell portal={platformAdmin ? 'platform' : 'employer'} current={platformAdmin ? 'employers' : 'home'}>
      <h1>Employer portal</h1>
      {employers.length ? (
        <ul className="claim-list">
          {employers.map(({ id, name }) => <li key={id}><Link className="claim-row" href={`/admin/${id}`}>{name}</Link></li>)}
        </ul>
      ) : <p className="muted">You don’t manage any companies yet.</p>}
    </PortalShell>
  )
}
