import Link from 'next/link'
import AuthForm from './form'

export default async function SignInPage({ searchParams }) {
  const { confirmation } = await searchParams
  return (
    <main className="auth">
      <section className="card" aria-labelledby="sign-in-title">
        <Link href="/" className="brand portal-brand"><span className="mark" aria-hidden="true">P</span> Perkway</Link>
        <h1 id="sign-in-title">Welcome back</h1>
        <p className="muted">Sign in to your Perkway account.</p>
        {confirmation === 'failed' && (
          <p className="auth-notice" role="alert">The confirmation link could not sign you in. Try signing in here if you already confirmed your email.</p>
        )}
        <AuthForm />
        <p className="auth-switch">New to Perkway? <Link href="/sign-up">Create an account</Link></p>
      </section>
    </main>
  )
}
