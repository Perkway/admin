'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { loadStripe } from '@stripe/stripe-js/pure'
import { disconnectBank, startBankLink } from './actions'

export default function BankControls({ publishableKey, accounts }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState(null)

  async function run(action) {
    setPending(true)
    setStatus(null)
    try {
      setStatus(await action())
      router.refresh()
    } catch {
      setStatus({ error: 'Bank account settings could not be updated. Try again.' })
    } finally {
      setPending(false)
    }
  }

  async function link() {
    const stripe = await loadStripe(publishableKey)
    if (!stripe) return { error: 'Could not load Stripe. Try again.' }
    const session = await startBankLink()
    if (session.error) return session
    const result = await stripe.collectFinancialConnectionsAccounts({ clientSecret: session.clientSecret })
    if (result.error) return { error: 'Bank linking did not complete.' }
    return { message: 'Bank account linked.' }
  }

  return (
    <>
      {accounts.length > 0 ? (
        <ul className="claim-list bank-list">
          {accounts.map((account) => (
            <li key={account.id}>
              <div>
                <strong>{account.institution}</strong>
                <p className="muted">{account.name}{account.last4 && ` •••• ${account.last4}`}{account.status === 'inactive' && ' · Inactive'}</p>
              </div>
              <button className="secondary" disabled={pending} onClick={() => {
                if (window.confirm('Disconnect this bank account from Perkway?')) run(() => disconnectBank(account.id))
              }}>Disconnect</button>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No bank accounts linked.</p>}
      {status?.error && <p className="error" role="alert">{status.error}</p>}
      {status?.message && <p className="muted" role="status">{status.message}</p>}
      <button disabled={pending} onClick={() => run(link)}>{pending ? 'Working…' : 'Link a bank account'}</button>
    </>
  )
}
