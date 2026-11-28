import Link from 'next/link'
import AccountMenu from './account-menu'

export default function PortalShell({ current, children }) {
  return (
    <div className="dashboard portal">
      <header>
        <Link href="/balances" className="brand portal-brand">
          <span className="mark" aria-hidden="true">P</span> Perkway
        </Link>
        <nav aria-label="Main navigation" className="portal-nav">
          <Link href="/balances" aria-current={current === 'home' ? 'page' : undefined}>Balances</Link>
          <Link href="/claims" aria-current={current === 'claims' ? 'page' : undefined}>Claims</Link>
          <Link href="/settings" aria-current={current === 'settings' ? 'page' : undefined}>Settings</Link>
        </nav>
        <AccountMenu />
      </header>
      <main>{children}</main>
    </div>
  )
}
