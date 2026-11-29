import Link from 'next/link'
import PortalShell from '../../portal-shell'
import { requireEmployer } from '../../../lib/employer'

export default async function EmployerOverview({ params }) {
  const { id } = await params
  const { employer } = await requireEmployer(id)

  return (
    <PortalShell portal="employer" current="home">
      <h1>{employer.name}</h1>
      <div className="balance-grid">
        <Link id="employees" className="balance-card balance-link" href={`/admin/employees?company=${id}`}>
          <h2>Employees</h2>
          <p className="muted">Manage enrollment and payroll IDs.</p>
        </Link>
        <Link className="balance-card balance-link" href={`/admin/benefits?company=${id}`}>
          <h2>Benefits</h2>
          <p className="muted">Manage the company plan and monthly elections.</p>
        </Link>
        <Link className="balance-card balance-link" href={`/admin/${id}/payroll`}>
          <h2>Payroll</h2>
          <p className="muted">Preview deductions and export payroll data.</p>
        </Link>
      </div>
    </PortalShell>
  )
}
