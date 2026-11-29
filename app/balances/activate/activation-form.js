'use client'

import { useActionState } from 'react'
import { acceptBenefitAgreements } from './actions'

export default function ActivationForm({ coreAgreements, additionalAgreements, terms, retry }) {
  const [state, submit, pending] = useActionState(acceptBenefitAgreements, null)

  return (
    <form action={submit} className="amount-form activation-form">
      <input type="hidden" name="terms" value={terms} />
      {!retry && (
        <fieldset className="plan-fieldset">
          <legend>Review and accept the agreements</legend>
          <div className="activation-agreement">
            <ul>
              {coreAgreements.map(({ id, title, url }) => (
                <li key={id}><a href={url} target="_blank" rel="noopener noreferrer">{title}</a></li>
              ))}
            </ul>
            <label className="checkbox-label">
              <input type="checkbox" name="core-agreements" required />
              I agree to the terms listed above
            </label>
          </div>
          {additionalAgreements.map(({ id, title, url }) => (
            <div key={id} className="activation-agreement">
              <a href={url} target="_blank" rel="noopener noreferrer">{title}</a>
              <label className="checkbox-label">
                <input type="checkbox" name={`agreement-${id}`} required />
                I agree to the {title}
              </label>
            </div>
          ))}
        </fieldset>
      )}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button disabled={pending}>{pending ? 'Submitting…' : retry ? 'Retry submission' : 'Accept and continue'}</button>
    </form>
  )
}
