import Link from 'next/link'
import AuthForm from '../sign-in/form'

export default function SignUpPage() {
  return (
    <main className="auth">
      <section className="card" aria-labelledby="sign-up-title">
        <Link href="/" className="brand portal-brand"><span className="mark" aria-hidden="true">P</span> Perkway</Link>
        <h1 id="sign-up-title">Create an account</h1>
        <p className="muted">Use your email address to get started with Perkway.</p>
        <AuthForm createAccount />
        <p className="auth-switch">Already have an account? <Link href="/sign-in">Sign in</Link></p>
      </section>
    </main>
  )
}
