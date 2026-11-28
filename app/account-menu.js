'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { signOut } from './sign-in/actions'

export default function AccountMenu() {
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
        <Link href="/settings#account-heading" onClick={() => { dropdown.current.open = false }}>
          Account settings
        </Link>
        <form action={signOut}>
          <button type="submit">Sign out</button>
        </form>
      </div>
    </details>
  )
}
