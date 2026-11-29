import Link from 'next/link'
import PortalShell from '../portal-shell'
import { commuterBenefits, formatCents } from '../../lib/commuter-benefits'
import { requireEmployee } from '../../lib/portal-access'
import { serverSupabase } from '../../lib/supabase'
import { ElectionForm } from './forms'

const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export default async function Elections() {
  const user = await requireEmployee()
  const supabase = await serverSupabase()
  const { data: memberships, error } = await supabase.from('employer_memberships')
    .select('starts_on, ends_on, employers(*)').eq('user_id', user.id)
  const plans = await Promise.all((memberships ?? []).map(async (membership) => {
    const employer = membership.employers
    const { data: month, error: monthError } = await supabase.rpc('commuter_election_month', { cutoff_day: employer.election_cutoff_day })
    if (monthError) return { employer, error: true }
    const eligible = membership.starts_on <= month && (!membership.ends_on || membership.ends_on >= month)
    if (!eligible) return { employer, month, eligible }
    const { data, error } = await supabase.from('commuter_elections')
      .select('benefit_type, employee_cents').eq('employer_id', employer.id)
      .eq('user_id', user.id).eq('effective_month', month)
    return { employer, month, eligible, elections: data ?? [], error }
  }))

  return (
    <PortalShell current="home">
      <Link className="balance-back" href="/balances">← All balances</Link>
      <h1>Monthly elections</h1>
      {error && <p className="error" role="alert">Could not load elections.</p>}
      {!error && plans.length === 0 && <p className="muted">Your employer needs to enroll you before you can make monthly elections.</p>}
      {plans.map(({ employer, month, eligible, elections, error }) => (
        <section className="balance-card transaction-card" key={employer.id}>
          <h2>{employer.name}{month ? ` · ${monthName.format(new Date(month))}` : ''}</h2>
          {error ? <p className="error" role="alert">Could not load this plan.</p> : !eligible ? (
            <p className="muted">You’re ineligible for this election month.</p>
          ) : (
            <>
              <p className="muted">Monthly cutoff is day {employer.election_cutoff_day} at the end of the day Pacific time. Enter $0 to pause for this month.</p>
              <div className="balance-grid">
                {commuterBenefits.filter(({ id }) => employer[`${id}_enabled`]).map(({ id, name }) => {
                  const amount = elections.find(({ benefit_type }) => id === benefit_type)?.employee_cents
                  return (
                    <section className="balance-card" key={id}>
                      <h3>{name}</h3>
                      <p>Employer match {formatCents(employer[`${id}_match_cents`])}</p>
                      <ElectionForm key={`${month}-${amount}`} employer={employer} employee={user.id} month={month} benefit={id} cents={amount} />
                    </section>
                  )
                })}
              </div>
              {!employer.transit_enabled && !employer.parking_enabled && <p className="muted">Your employer hasn’t enabled a benefit for this plan.</p>}
            </>
          )}
        </section>
      ))}
    </PortalShell>
  )
}
