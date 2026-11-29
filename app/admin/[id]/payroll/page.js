import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../../portal-shell'
import { commuterBenefits, formatCents } from '../../../../lib/commuter-benefits'
import { requireEmployer } from '../../../../lib/employer'
import { formatPayrollMonth, parsePayrollMonth, payrollPreview } from '../../../../lib/payroll'

export default async function Payroll({ params, searchParams }) {
  const { id } = await params
  const { employer, supabase } = await requireEmployer(id)
  const { month: selection } = await searchParams
  const { data: openMonth, error: monthError } = await supabase.rpc('commuter_election_month', {
    cutoff_day: employer.election_cutoff_day,
  })
  if (monthError || !openMonth) throw new Error('Could not determine the election month.')

  const month = selection === undefined ? openMonth : parsePayrollMonth(selection)
  if (!month) notFound()

  const companyPath = `/admin/${id}`
  const exportHref = `${companyPath}/payroll/export?month=${month.slice(0, 7)}`
  let preview
  try {
    preview = await payrollPreview(supabase, employer, month)
  } catch {
    return (
      <PortalShell portal="employer" current="payroll">
        <Link className="balance-back" href={companyPath}>← {employer.name}</Link>
        <h1>Payroll preview</h1>
        <p className="error" role="alert">Could not load payroll elections. Try reloading the page.</p>
      </PortalShell>
    )
  }

  const canExport = preview.rows.length > 0 && preview.missingIdCount === 0
  return (
    <PortalShell portal="employer" current="payroll">
      <Link className="balance-back" href={companyPath}>← {employer.name}</Link>
      <h1>Payroll preview</h1>
      <p className="muted">Review employee deductions before running payroll.</p>
      <form className="amount-form" action={`${companyPath}/payroll`}>
        <label htmlFor="payroll-month">Benefit month</label>
        <input id="payroll-month" name="month" type="month" defaultValue={month.slice(0, 7)} required />
        <button className="secondary">View month</button>
      </form>
      <section className="balance-card transaction-card" aria-labelledby="payroll-preview">
        <h2 id="payroll-preview">{formatPayrollMonth(month)}</h2>
        <p className="muted">{month < openMonth ? 'Election cutoff passed.' : month === openMonth ? 'Elections are open.' : 'Elections aren’t open for this month yet.'}</p>
        <dl className="payroll-totals">
          <div><dt>Employees</dt><dd>{preview.employeeCount}</dd></div>
          {commuterBenefits.map(({ id, name }) => (
            <div key={id}><dt>{name} deductions</dt><dd>{formatCents(preview.totals[id])}</dd></div>
          ))}
          <div><dt>Total deductions</dt><dd>{formatCents(preview.totals.transit + preview.totals.parking)}</dd></div>
        </dl>
        {preview.excludedCount > 0 && <p className="muted">{preview.excludedCount} election(s) excluded under current eligibility or plan settings.</p>}
        {preview.missingIdCount > 0 && (
          <p role="alert" className="error">Set payroll IDs for {preview.missingIdCount} employee(s) in <Link href={`/admin/employees?company=${id}`}>Employees</Link> to export.</p>
        )}
        {canExport && <a className="primary-link" href={exportHref}>Download preview CSV</a>}
        {preview.rows.length === 0 ? <p className="muted">No positive deductions for this benefit month.</p> : (
          <>
            <table>
              <thead><tr><th scope="col">Payroll ID or account</th><th scope="col">Benefit</th><th scope="col">Deduction</th></tr></thead>
              <tbody>{preview.rows.slice(0, 25).map((row) => (
                <tr key={`${row.employeeId}-${row.benefit}`}>
                  <td>{row.payrollId || <><span className="muted">Payroll ID needed</span><br />{row.employeeId}</>}</td>
                  <td>{commuterBenefits.find(({ id }) => id === row.benefit)?.name}</td>
                  <td>{formatCents(row.cents)}</td>
                </tr>
              ))}</tbody>
            </table>
            {preview.rows.length > 25 && <p className="muted">Showing 25 of {preview.rows.length} deductions.</p>}
          </>
        )}
      </section>
    </PortalShell>
  )
}
