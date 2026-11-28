'use client'

import { useActionState, useState } from 'react'
import { reviewClaim } from '../actions'

export default function ReviewForm({ claim }) {
  const [decision, setDecision] = useState('')
  const [note, setNote] = useState('')
  const [state, action, pending] = useActionState(reviewClaim, null)

  return (
    <form className="amount-form claim-form" action={action}>
      <input type="hidden" name="claim" value={claim} />
      <label htmlFor="claim-decision">Decision</label>
      <select id="claim-decision" name="decision" value={decision} onChange={(event) => setDecision(event.target.value)} required>
        <option value="" disabled>Choose a decision</option>
        <option value="approved">Approve</option>
        <option value="denied">Deny</option>
      </select>
      <label htmlFor="review-note">{decision === 'denied' ? 'Reason for denial' : 'Note to employee (optional)'}</label>
      <textarea id="review-note" name="note" rows={3} maxLength={1000} value={note}
        onChange={(event) => setNote(event.target.value)} required={decision === 'denied'} />
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.message && <p className="muted" role="status">{state.message}</p>}
      <button disabled={pending}>{pending ? 'Saving…' : 'Save decision'}</button>
    </form>
  )
}
