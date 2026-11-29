import { redirect } from 'next/navigation'
import { requireEmployee } from '../../lib/portal-access'

export default async function Account() {
  await requireEmployee()
  redirect('/settings')
}
