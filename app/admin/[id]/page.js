import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../portal-shell'
import { claimIdPattern, formatExpenseDate } from '../../../lib/claims'
import { commuterBenefits, formatCents } from '../../../lib/commuter-benefits'
import { requireUser, serverSupabase } from '../../../lib/supabase'
import { ElectionForm, EmployerPlanForm, EnrollmentForm } from '../../elections/forms'

const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export default async function Employer({ params }) {
  const { id } = await params
  if (!claimIdPattern.test(id)) notFound()
  const user = await requireUser()
  const supabase = await serverSupabase()
  const { data: membership } = await supabase.from('employer_admins')
    .select('employers(*)').eq('employer_id', id).eq('user_id', user.id).maybeSingle()
  if (!membership?.employers) notFound()
  const employer = membership.employers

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
    <PortalShell>
      <Link className="balance-back" href="/admin">← Companies</Link>
      <h1>{employer.name}</h1>
      <div className="balance-grid">
        <section className="balance-card">
          <h2>Company plan</h2>
          <EmployerPlanForm employer={employer} />
        </section>
        <section className="balance-card">
          <h2>Employee eligibility</h2>
          <EnrollmentForm employer={id} />
        </section>
      </div>
      <section className="balance-card transaction-card">
        <h2>Employees</h2>
        {roster.error ? <p className="error" role="alert">Could not load employees.</p> : employees.length ? (
          <ul className="claim-list bank-list">
            {employees.map(({ user_id, starts_on, ends_on }) => (
              <li key={user_id}><span>{user_id}</span><span className="muted">{formatExpenseDate(starts_on)}{ends_on ? ` – ${formatExpenseDate(ends_on)}` : ' onward'}</span></li>
            ))}
          </ul>
        ) : <p className="muted">No employees enrolled.</p>}
      </section>
      <section className="balance-card transaction-card">
        <h2>{month ? monthName.format(new Date(month)) + ' elections' : 'Monthly elections'}</h2>
        {nextMonth.error || election?.error ? <p className="error" role="alert">Could not load monthly elections.</p> : (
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
    </PortalShell>
  )
}
