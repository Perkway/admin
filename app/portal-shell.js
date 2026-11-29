import Link from 'next/link'
import AccountMenu from './account-menu'

export default function PortalShell({ current, portal = 'employee', children }) {
  const home = {
    employee: '/balances',
    employer: '/admin',
    platform: '/dashboard',
    activation: '/balances/activate',
  }[portal]

  return (
    <div className="dashboard portal">
      <header>
        <Link href={home} className="brand portal-brand">
          <span className="mark" aria-hidden="true">P</span> Perkway
        </Link>
        {portal !== 'activation' && <nav aria-label="Main navigation" className="portal-nav">
          {portal === 'employee' && <>
            <Link href="/balances" aria-current={current === 'home' ? 'page' : undefined}>Balances</Link>
            <Link href="/claims" aria-current={current === 'claims' ? 'page' : undefined}>Claims</Link>
            <Link href="/settings" aria-current={current === 'settings' ? 'page' : undefined}>Settings</Link>
          </>}
          {portal === 'employer' && <>
            <Link href="/admin" aria-current={current === 'home' ? 'page' : undefined}>Overview</Link>
            <Link href="/admin/employees" aria-current={current === 'employees' ? 'page' : undefined}>Employees</Link>
            <Link href="/admin/benefits" aria-current={current === 'benefits' ? 'page' : undefined}>Benefits</Link>
            <Link href="/admin/payroll" aria-current={current === 'payroll' ? 'page' : undefined}>Payroll</Link>
          </>}
          {portal === 'platform' && <>
            <Link href="/dashboard" aria-current={current === 'home' ? 'page' : undefined}>Dashboard</Link>
            <Link href="/staff/claims" aria-current={current === 'claims' ? 'page' : undefined}>Claim reviews</Link>
            <Link href="/admin" aria-current={current === 'employers' ? 'page' : undefined}>Employers</Link>
          </>}
        </nav>}
        <AccountMenu showSettings={portal === 'employee'} />
      </header>
      <main>{children}</main>
    </div>
  )
}
