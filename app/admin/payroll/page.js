import { redirect } from 'next/navigation'
import EmployerSection from '../employer-section'

function openPayroll({ id }) {
  redirect(`/admin/${id}/payroll`)
}

export default function AdminPayrollPage({ searchParams }) {
  return <EmployerSection section="payroll" title="Payroll" searchParams={searchParams} render={openPayroll} />
}
