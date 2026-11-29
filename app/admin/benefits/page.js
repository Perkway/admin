import { commuterBenefits, formatCents } from '../../../lib/commuter-benefits'
import { requireEmployer } from '../../../lib/employer'
import { formatPayrollMonth } from '../../../lib/payroll'
import { ElectionForm, EmployerPlanForm } from '../../elections/forms'
import EmployerSection from '../employer-section'

async function employerBenefits({ id }) {
  const { employer, supabase } = await requireEmployer(id)
  const [roster, nextMonth] = await Promise.all([
    supabase.from('employer_memberships').select('user_id, starts_on, ends_on').eq('employer_id', id).order('user_id'),
    supabase.rpc('commuter_election_month', { cutoff_day: employer.election_cutoff_day }),
  ])
  const month = nextMonth.data
  const employees = roster.data ?? []
  const eligible = month ? employees.filter(({ starts_on, ends_on }) => starts_on <= month && (!ends_on || ends_on >= month)) : []
  const election = month ? await supabase.from('commuter_elections').select('user_id, benefit_type, employee_cents')
    .eq('employer_id', id).eq('effective_month', month).order('user_id').order('benefit_type') : null

  return (
    <>
      <section className="balance-card transaction-card">
        <h2>Company plan</h2>
        <EmployerPlanForm employer={employer} />
      </section>
      <section className="balance-card transaction-card">
        <h2>{month ? formatPayrollMonth(month) + ' elections' : 'Monthly elections'}</h2>
        {roster.error || nextMonth.error || election?.error ? <p className="error" role="alert">Could not load monthly elections.</p> : (
          <>
            {election?.data?.length ? (
              <table><thead><tr><th scope="col">Employee account</th><th scope="col">Benefit</th><th scope="col">Contribution</th></tr></thead>
                <tbody>{election.data.map((row) => (
                  <tr key={`${row.user_id}-${row.benefit_type}`}>
                    <td>{row.user_id}</td><td>{commuterBenefits.find(({ id }) => id === row.benefit_type)?.name}</td><td>{formatCents(row.employee_cents)}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <p className="muted">No elections saved for this month.</p>}
            {eligible.length > 0 && (employer.transit_enabled || employer.parking_enabled) &&
              <ElectionForm employer={employer} employees={eligible} month={month} />}
          </>
        )}
      </section>
    </>
  )
}

export default function BenefitsPage({ searchParams }) {
  return <EmployerSection section="benefits" title="Benefits" searchParams={searchParams} render={employerBenefits} />
}
