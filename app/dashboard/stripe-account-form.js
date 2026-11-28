'use client'

import { useActionState } from 'react'
import { linkStripeAccount } from './stripe-account-actions'

export default function StripeAccountForm() {
  const [state, submit, pending] = useActionState(linkStripeAccount, null)

  return (
    <form action={submit} className="amount-form">
      <label htmlFor="stripe-employee">Perkway account ID</label>
      <input id="stripe-employee" name="employee" required />
      <label htmlFor="stripe-connected-account">Stripe connected account ID</label>
      <input id="stripe-connected-account" name="connectedAccount" placeholder="acct_…" maxLength={133} required />
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.message && <p className="muted" role="status">{state.message}</p>}
      <button disabled={pending}>{pending ? 'Verifying…' : 'Link connected account'}</button>
    </form>
  )
}
