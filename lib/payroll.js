import { isExpenseDate } from './claims'

const payrollIdPattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function isPayrollId(value) {
  return payrollIdPattern.test(value)
}

export function parsePayrollMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return null
  const month = `${value}-01`
  return isExpenseDate(month) ? month : null
}

export function formatPayrollMonth(month) {
  return monthFormat.format(new Date(month))
}

export async function payrollPreview(supabase, employer, month) {
  const batchSize = 500
  const rows = []
  let excludedCount = 0

  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase.from('commuter_elections')
      .select('user_id, benefit_type, employee_cents, employer_memberships!inner(payroll_id, starts_on, ends_on)')
      .eq('employer_id', employer.id).eq('effective_month', month).gt('employee_cents', 0)
      .order('user_id').order('benefit_type').range(offset, offset + batchSize - 1)
    if (error) throw new Error('Could not load payroll elections.')

    for (const election of data) {
      const { payroll_id: payrollId, starts_on: start, ends_on: end } = election.employer_memberships
      if (!employer[`${election.benefit_type}_enabled`] || start > month || (end && end < month)) {
        excludedCount++
        continue
      }
      rows.push({
        employeeId: election.user_id,
        benefit: election.benefit_type,
        cents: election.employee_cents,
        payrollId,
      })
    }
    if (data.length < batchSize) break
  }

  const totals = { transit: 0, parking: 0 }
  const employees = new Set()
  const missingIds = new Set()
  for (const row of rows) {
    totals[row.benefit] += row.cents
    employees.add(row.employeeId)
    if (!row.payrollId) missingIds.add(row.employeeId)
  }
  return { rows, totals, employeeCount: employees.size, missingIdCount: missingIds.size, excludedCount }
}

export function payrollCsv(month, rows) {
  const lines = rows.map(({ payrollId, benefit, cents }) => {
    if (!isPayrollId(payrollId ?? '') || !['transit', 'parking'].includes(benefit)
        || !Number.isSafeInteger(cents) || cents <= 0) throw new Error('Invalid payroll row.')
    return `${month.slice(0, 7)},${payrollId},${benefit},${(cents / 100).toFixed(2)}`
  })
  return ['benefit_month,payroll_id,benefit,employee_deduction_usd', ...lines, ''].join('\r\n')
}
