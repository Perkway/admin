'use client'

import { useActionState, useState } from 'react'
import { commuterBenefits } from '../../../lib/commuter-benefits'
import { submitClaim } from '../actions'

export default function ClaimForm({ submissionId }) {
  const [state, submit, pending] = useActionState(submitClaim, null)

  const [values, setValues] = useState({ benefit: '', expenseDate: '', merchant: '', amount: '', notes: '' })
  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }
  return (
    <form action={submit} className="amount-form claim-form">
      <input type="hidden" name="submissionId" value={submissionId} />
      <label htmlFor="claim-benefit">Benefit</label>
      <select id="claim-benefit" name="benefit" value={values.benefit} onChange={updateField} required>
        <option value="" disabled>Select a benefit</option>
        {commuterBenefits.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
      <label htmlFor="claim-date">Expense date</label>
      <input id="claim-date" name="expenseDate" value={values.expenseDate} onChange={updateField} type="date" required />
      <label htmlFor="claim-merchant">Merchant or provider</label>
      <input id="claim-merchant" name="merchant" value={values.merchant} onChange={updateField} maxLength={120} required />
      <label htmlFor="claim-amount">Amount (USD)</label>
      <input id="claim-amount" name="amount" value={values.amount} onChange={updateField} type="number" inputMode="decimal" min="0.01" max="21474836.47" step="0.01" required />
      <label htmlFor="claim-notes">Notes (optional)</label>
      <textarea id="claim-notes" name="notes" value={values.notes} onChange={updateField} rows={3} maxLength={1000} />
      <label htmlFor="claim-document">Receipt or supporting document (optional)</label>
      <input id="claim-document" name="document" type="file" accept="application/pdf,image/jpeg,image/png" aria-describedby="claim-document-hint" />
      <p id="claim-document-hint" className="muted">PDF, JPG, or PNG. Maximum 3 MB.</p>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button disabled={pending}>{pending ? 'Submitting…' : 'Submit claim'}</button>
    </form>
  )
}
