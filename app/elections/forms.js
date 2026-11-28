'use client'

import { useActionState } from 'react'
import { commuterBenefits } from '../../lib/commuter-benefits'
import { createEmployer, saveElection, saveEmployerPlan, saveEnrollment } from './actions'

function FormFeedback({ state }) {
  return (
    <>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.message && <p className="muted" role="status">{state.message}</p>}
    </>
  )
}

export function ElectionForm({ employer, employee, employees, month, benefit, cents }) {
  const [state, submit, pending] = useActionState(saveElection, null)
  const field = benefit ? `${employer.id}-${benefit}` : 'employer-election'

  return (
    <form className="amount-form" action={submit}>
      <input name="employer" type="hidden" value={employer.id} />
      <input name="month" type="hidden" value={month} />
      {employees ? (
        <>
          <label htmlFor={`${field}-employee`}>Employee account</label>
          <select id={`${field}-employee`} name="employee" required defaultValue="">
            <option value="" disabled>Select an employee</option>
            {employees.map(({ user_id }) => <option key={user_id} value={user_id}>{user_id}</option>)}
          </select>
          <label htmlFor={`${field}-benefit`}>Benefit</label>
          <select id={`${field}-benefit`} name="benefit" required>
            {commuterBenefits.filter(({ id }) => employer[`${id}_enabled`]).map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </>
      ) : (
        <>
          <input name="employee" type="hidden" value={employee} />
          <input name="benefit" type="hidden" value={benefit} />
        </>
      )}
      <label htmlFor={`${field}-amount`}>Employee contribution (USD)</label>
      <input id={`${field}-amount`} name="amount" type="number" min="0" max="21474836.47" step="0.01"
        defaultValue={cents == null ? '' : (cents / 100).toFixed(2)} required />
      <FormFeedback state={state} />
      <button disabled={pending}>{pending ? 'Saving…' : 'Save election'}</button>
    </form>
  )
}

export function EmployerPlanForm({ employer }) {
  const [state, submit, pending] = useActionState(saveEmployerPlan, null)
  return (
    <form className="amount-form" action={submit}>
      <input name="employer" type="hidden" value={employer.id} />
      <label htmlFor="plan-name">Company name</label>
      <input id="plan-name" name="name" defaultValue={employer.name} maxLength={120} required />
      {commuterBenefits.map(({ id, name }) => (
        <fieldset key={id} className="plan-fieldset">
          <legend>{name}</legend>
          <label className="checkbox-label"><input type="checkbox" name={`${id}Enabled`} defaultChecked={employer[`${id}_enabled`]} /> Offer benefit</label>
          <label htmlFor={`${id}-plan-match`}>Employer match (USD)</label>
          <input id={`${id}-plan-match`} name={`${id}Match`} type="number" min="0" max="21474836.47" step="0.01"
            defaultValue={(employer[`${id}_match_cents`] / 100).toFixed(2)} required />
        </fieldset>
      ))}
      <FormFeedback state={state} />
      <button disabled={pending}>{pending ? 'Saving…' : 'Save plan'}</button>
    </form>
  )
}

export function EnrollmentForm({ employer }) {
  const [state, submit, pending] = useActionState(saveEnrollment, null)
  return (
    <form className="amount-form" action={submit}>
      <input name="employer" type="hidden" value={employer} />
      <label htmlFor="enrollment-account">Employee account ID</label>
      <input id="enrollment-account" name="employee" required />
      <label htmlFor="enrollment-start">Eligible from</label>
      <input id="enrollment-start" name="startsOn" type="date" required />
      <label htmlFor="enrollment-end">Eligible through (optional)</label>
      <input id="enrollment-end" name="endsOn" type="date" />
      <FormFeedback state={state} />
      <button disabled={pending}>{pending ? 'Saving…' : 'Save eligibility'}</button>
    </form>
  )
}

export function CreateEmployerForm() {
  const [state, submit, pending] = useActionState(createEmployer, null)
  return (
    <form className="amount-form" action={submit}>
      <label htmlFor="company-name">Company name</label>
      <input id="company-name" name="name" maxLength={120} required />
      <label htmlFor="company-admin">Administrator account ID</label>
      <input id="company-admin" name="admin" required />
      <FormFeedback state={state} />
      <button disabled={pending}>{pending ? 'Creating…' : 'Create company'}</button>
    </form>
  )
}
