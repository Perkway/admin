import Link from 'next/link'
import { notFound } from 'next/navigation'
import { claimIdPattern } from '../../../../../lib/claims'
import { loadBenefitBalances } from '../../../../../lib/benefit-balances'
import { formatCents } from '../../../../../lib/commuter-benefits'
import { requireEmployer } from '../../../../../lib/employer'
import { saveEmployeeDetails } from '../../../../elections/actions'
import PortalShell from '../../../../portal-shell'
import EmployeeDetailsForm from './employee-details-form'

export default async function EmployeeDetailsPage({ params }) {
  const { id, employeeId } = await params
  if (!claimIdPattern.test(employeeId)) notFound()
  const { employer, supabase } = await requireEmployer(id)
  const { data: membership, error } = await supabase.rpc('employer_employee_directory', {
    p_employer_id: id,
    p_employee_id: employeeId,
  }).maybeSingle()
  if (error) throw new Error('Could not load employee details.')
  if (!membership) notFound()

  const [balances, { data: totals, error: totalsError }] = await Promise.all([
    loadBenefitBalances(supabase, employeeId, id),
    supabase.rpc('employer_employee_benefit_totals', { p_employer_id: id, p_employee_id: employeeId }),
  ])

  return (
    <PortalShell portal="employer" current="employees">
      <Link className="balance-back" href={`/admin/employees?company=${id}`}>← Employees</Link>
      <h1>{membership.employee_name || membership.employee_email || 'Employee details'}</h1>
      <p className="muted">{employer.name}</p>
      <section aria-labelledby="employee-benefit-balances">
        <h2 id="employee-benefit-balances">Benefit balances</h2>
        {totalsError || balances.error ? <p className="error" role="alert">Could not load benefit balances.</p> : (
          <>
            <p className="muted">Based on transactions recorded for this employer.</p>
            <div className="balance-grid">
              {balances.benefits.map(({ id: benefit, name, accounts: [account] }) => {
                const summary = totals.find((row) => row.benefit_type === benefit)
                return (
                  <section className="balance-card" key={benefit}>
                    <h3>{name}</h3>
                    <dl className="account-details">
                      <dt>Available balance</dt>
                      <dd>{account ? formatCents(account.available_cents) : 'No available balance'}</dd>
                      {account?.held_cents > 0 && <>
                        <dt>Pending</dt>
                        <dd>{formatCents(account.held_cents)}</dd>
                      </>}
                      <dt>Lifetime funded</dt>
                      <dd>{formatCents(summary?.lifetime_funded_cents ?? 0)}</dd>
                      <dt>Lifetime spend</dt>
                      <dd>{formatCents(summary?.lifetime_spend_cents ?? 0)}</dd>
                    </dl>
                  </section>
                )
              })}
            </div>
          </>
        )}
      </section>
      <section className="settings-card" aria-labelledby="employment-details">
        <h2 id="employment-details">Enrollment</h2>
        <dl className="account-details">
          {membership.employee_name && membership.employee_email && <>
            <dt>Email</dt>
            <dd>{membership.employee_email}</dd>
          </>}
          <dt>Employee account ID</dt>
          <dd>{employeeId}</dd>
        </dl>
        <EmployeeDetailsForm
          save={saveEmployeeDetails.bind(null, id, employeeId)}
          payrollId={membership.payroll_id}
          startsOn={membership.starts_on}
          endsOn={membership.ends_on}
        />
      </section>
    </PortalShell>
  )
}
