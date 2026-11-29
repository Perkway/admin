'use client'

import { useActionState, useState } from 'react'

export default function EmployeeDetailsForm({ save, payrollId, startsOn, endsOn }) {
  const [state, submit, pending] = useActionState(save, null)
  const [payroll, setPayroll] = useState(payrollId ?? '')
  const [start, setStart] = useState(startsOn)
  const [end, setEnd] = useState(endsOn ?? '')

  return (
    <form action={submit} className="amount-form">
      <label htmlFor="employee-payroll-id">Payroll ID</label>
      <input id="employee-payroll-id" name="payrollId" value={payroll} maxLength={64}
        onChange={(event) => setPayroll(event.target.value)} />
      <label htmlFor="employee-eligible-from">Eligible from</label>
      <input id="employee-eligible-from" name="startsOn" type="date" value={start}
        onChange={(event) => setStart(event.target.value)} required />
      <label htmlFor="employee-eligible-through">Eligible through (optional)</label>
      <input id="employee-eligible-through" name="endsOn" type="date" value={end} min={start}
        onChange={(event) => setEnd(event.target.value)} />
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.message && <p className="muted" role="status">{state.message}</p>}
      <button disabled={pending}>{pending ? 'Saving…' : 'Save details'}</button>
    </form>
  )
}
