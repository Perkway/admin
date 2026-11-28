import Link from 'next/link'
import styles from './landing.module.css'

export const metadata = {
  title: 'Perkway | Commuter and parking benefits',
  description: 'Perkway helps employers offer commuter benefits and gives employees one place to manage transit, parking, and reimbursement claims.',
}

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.wordmark}>
          <span className={styles.brandIcon} aria-hidden="true"><i /><i /></span>
          Perkway
        </Link>
        <nav className={styles.navigation} aria-label="Main navigation">
          <a href="#benefits" className={styles.benefitsLink}>Benefits</a>
          <Link href="/sign-in" className={styles.signIn}>Sign in</Link>
          <Link href="/sign-up" className={styles.navButton}>Create account</Link>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <p className={styles.eyebrow}>TRANSIT + PARKING BENEFITS</p>
          <h1 id="hero-title">Commuter benefits, <em>made simple.</em></h1>
          <p className={styles.intro}>Set up commuter benefits for your team. Give employees one place to manage contributions, track balances, and submit claims for their trip to work.</p>
          <div className={styles.heroActions}>
            <Link href="/sign-up" className={styles.primaryButton}>Create an account <span aria-hidden="true">↗</span></Link>
            <a href="#benefits" className={styles.textLink}>Explore benefits <span aria-hidden="true">↓</span></a>
          </div>
        </section>

        <section id="benefits" className={styles.benefits} aria-labelledby="benefits-title">
          <h2 id="benefits-title">What you can do with Perkway</h2>
          <div className={styles.cards}>
            <article>
              <h3>Transit</h3>
              <p>Manage your monthly transit contribution and see your balance and activity in one place.</p>
            </article>
            <article>
              <h3>Parking</h3>
              <p>Set a separate contribution for eligible parking expenses and track your parking balance.</p>
            </article>
            <article>
              <h3>Reimbursements</h3>
              <p>Submit a claim with a receipt and check its review status from your account.</p>
            </article>
          </div>
        </section>
      </main>
    </div>
  )
}
