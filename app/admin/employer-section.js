import Link from 'next/link'
import { notFound } from 'next/navigation'
import { managedEmployers } from '../../lib/employer'
import PortalShell from '../portal-shell'

export default async function EmployerSection({ section, title, searchParams, render }) {
  const { employers, platformAdmin } = await managedEmployers()
  const { company } = await searchParams
  const selected = company === undefined && employers.length === 1
    ? employers[0]
    : employers.find(({ id }) => id === company)
  if (company !== undefined && !selected) notFound()

  const content = selected ? await render(selected) : null
  return (
    <PortalShell portal={selected || !platformAdmin ? 'employer' : 'platform'} current={section}>
      <h1>{title}</h1>
      {selected && <>
        <p><Link href={`/admin/${selected.id}`}>{selected.name}</Link></p>
        {employers.length > 1 && <p><Link href={`/admin/${section}`}>Switch company</Link></p>}
        {content}
      </>}
      {!selected && (employers.length ? (
        <ul className="claim-list">
          {employers.map(({ id, name }) => (
            <li key={id}><Link className="claim-row" href={`/admin/${section}?company=${id}`}>{name}</Link></li>
          ))}
        </ul>
      ) : <p className="muted">You don’t manage any companies yet.</p>)}
    </PortalShell>
  )
}
