import { requireEmployer } from '../../../../../lib/employer'
import { parsePayrollMonth, payrollCsv, payrollPreview } from '../../../../../lib/payroll'

const noCache = { 'Cache-Control': 'private, no-store' }

export async function GET(request, { params }) {
  const { id } = await params
  const { employer, supabase } = await requireEmployer(id)
  const month = parsePayrollMonth(request.nextUrl.searchParams.get('month'))
  if (!month) return new Response('Choose a valid benefit month.', { status: 400, headers: noCache })

  try {
    const preview = await payrollPreview(supabase, employer, month)
    if (preview.rows.length === 0) {
      return new Response('No deductions to export for this benefit month.', { status: 409, headers: noCache })
    }
    if (preview.missingIdCount) {
      return new Response('Add payroll IDs to all employees with deductions before exporting.', { status: 409, headers: noCache })
    }
    return new Response(payrollCsv(month, preview.rows), {
      headers: {
        ...noCache,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="payroll-preview-${month.slice(0, 7)}.csv"`,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response('Could not export payroll preview.', { status: 502, headers: noCache })
  }
}
