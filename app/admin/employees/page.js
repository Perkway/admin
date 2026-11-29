import Link from 'next/link'
import { formatExpenseDate } from '../../../lib/claims'
import { requireEmployer } from '../../../lib/employer'
import { EnrollmentForm } from '../../elections/forms'
import EmployerSection from '../employer-section'

async function employeeRoster({ id }) {
  const { supabase } = await requireEmployer(id)
  const roster = await supabase.rpc('employer_employee_directory', { p_employer_id: id })
    .order('employee_email').order('user_id')
  const employees = roster.data ?? []
  return (
    <>
      <section className="balance-card transaction-card">
        <h2>Employee eligibility</h2>
        <EnrollmentForm employer={id} />
      </section>
      <section className="balance-card transaction-card">
        <h2 id="employees">Employees</h2>
        {roster.error ? <p className="error" role="alert">Could not load employees.</p> : employees.length ? (
          <ul className="claim-list">
            {employees.map(({ user_id, starts_on, ends_on, payroll_id, employee_name, employee_email }) => (
              <li key={user_id}>
                <Link className="claim-row" href={`/admin/${id}/employees/${user_id}`}>
                  <span>
                    <strong>{employee_name || employee_email || user_id}</strong>
                    {employee_name && employee_email && <span className="muted">{employee_email}</span>}
                    <span className="muted">
                      {payroll_id && `Payroll ID ${payroll_id} · `}
                      {formatExpenseDate(starts_on)}{ends_on ? ` – ${formatExpenseDate(ends_on)}` : ' onward'}
                    </span>
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No employees enrolled.</p>}
      </section>
    </>
  )
}

export default function EmployeesPage({ searchParams }) {
  return <EmployerSection section="employees" title="Employees" searchParams={searchParams} render={employeeRoster} />
}
