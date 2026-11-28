'use client'

import { useActionState } from 'react'
import { savePayrollId } from '../../elections/actions'

export default function PayrollIdForm({ employer, employee, payrollId }) {
  const [state, save, pending] = useActionState(savePayrollId, null)
  return (
    <details className="roster-payroll">
      <summary>{payrollId ? `Payroll ID: ${payrollId}` : 'Add payroll ID'}</summary>
      <form action={save} className="amount-form">
        <input name="employer" type="hidden" value={employer} />
        <input name="employee" type="hidden" value={employee} />
        <label htmlFor={`payroll-${employee}`}>Payroll ID</label>
        <input id={`payroll-${employee}`} name="payrollId" defaultValue={payrollId ?? ''} maxLength={64}
          pattern="[A-Za-z0-9][A-Za-z0-9_.\\-]{0,63}" />
        {state?.error && <p className="error" role="alert">{state.error}</p>}
        {state?.message && <p className="muted" role="status">{state.message}</p>}
        <button className="secondary" disabled={pending}>{pending ? 'Saving…' : 'Save payroll ID'}</button>
      </form>
    </details>
  )
}
