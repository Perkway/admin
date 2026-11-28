'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { signIn, signUp } from './actions'

export default function AuthForm({ createAccount = false }) {
  const [state, submit, pending] = useActionState(createAccount ? signUp : signIn, null)
  if (state?.success) {
    return (
      <div className="auth-notice" role="status">
        <strong>Check your email</strong>
        <p>If you’re creating a new account, open the confirmation link in this browser. If you already have an account, you can sign in.</p>
        <Link href="/sign-in">Go to sign in</Link>
      </div>
    )
  }

  return (
    <form action={submit}>
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="username" required />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password"
        autoComplete={createAccount ? 'new-password' : 'current-password'}
        minLength={createAccount ? 8 : undefined}
        aria-describedby={createAccount ? 'password-hint' : undefined} required />
      {createAccount && (
        <>
          <p className="field-hint" id="password-hint">Use at least 8 characters.</p>
          <label htmlFor="passwordConfirmation">Confirm password</label>
          <input id="passwordConfirmation" name="passwordConfirmation" type="password"
            autoComplete="new-password" minLength={8} required />
        </>
      )}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button disabled={pending}>
        {createAccount ? (pending ? 'Creating account…' : 'Create account') : (pending ? 'Signing in…' : 'Sign in')}
      </button>
    </form>
  )
}
