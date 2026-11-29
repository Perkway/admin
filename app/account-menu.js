'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef } from 'react'
import { signOut } from './sign-in/actions'

export default function AccountMenu({ showSettings }) {
  const dropdown = useRef(null)

  useEffect(() => {
    function dismissOutside(event) {
      if (dropdown.current?.open && !dropdown.current.contains(event.target)) {
        dropdown.current.open = false
      }
    }

    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [])

  return (
    <details
      className="portal-account"
      ref={dropdown}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && dropdown.current.open) {
          dropdown.current.open = false
          dropdown.current.querySelector('summary').focus()
        }
      }}
    >
      <summary>Account <span aria-hidden="true">▾</span></summary>
      <div className="portal-account-panel">
        {showSettings && <Link href="/settings#account-heading" onClick={() => { dropdown.current.open = false }}>
          Account settings
        </Link>}
        <SignOutForm />
      </div>
    </details>
  )
}

export function SignOutForm({ buttonClass }) {
  const [state, submit, pending] = useActionState(signOut, null)
  return (
    <form action={submit}>
      <button className={buttonClass} type="submit" disabled={pending}>{pending ? 'Signing out…' : 'Sign out'}</button>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  )
}
