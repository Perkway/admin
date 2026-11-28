'use client'

import { useActionState } from 'react'
import { commuterBenefits } from '../../lib/commuter-benefits'
import { updateContribution, updateEmployerMatch } from './actions'

export default function AmountForm({ benefit, cents, employer = false }) {
  const [state, submit, pending] = useActionState(employer ? updateEmployerMatch : updateContribution, null)

  return (
    <form action={submit} className="amount-form">
      {employer ? (
        <>
          <label htmlFor="match-account">Account ID from Settings</label>
          <input id="match-account" name="account" required />
          <label htmlFor="match-benefit">Benefit</label>
          <select id="match-benefit" name="benefit">
            {commuterBenefits.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </>
      ) : <input type="hidden" name="benefit" value={benefit} />}
      <label htmlFor={employer ? 'match-amount' : 'contribution-amount'}>
        {employer ? 'Employer match (USD)' : 'Your contribution (USD)'}
      </label>
      <input id={employer ? 'match-amount' : 'contribution-amount'} name="amount"
        type="number" min="0" max="21474836.47" step="0.01" inputMode="decimal"
        defaultValue={cents == null ? '' : (cents / 100).toFixed(2)} required />
      {state?.error && <p role="alert" className="error">{state.error}</p>}
      {state?.message && <p role="status" className="muted">{state.message}</p>}
      <button disabled={pending}>{pending ? 'Saving…' : employer ? 'Save employer match' : 'Save contribution'}</button>
    </form>
  )
}
