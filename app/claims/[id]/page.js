import Link from 'next/link'
import { notFound } from 'next/navigation'
import PortalShell from '../../portal-shell'
import { claimIdPattern } from '../../../lib/claims'
import { requireEmployee } from '../../../lib/portal-access'
import { serverSupabase } from '../../../lib/supabase'
import ClaimSummary, { claimDetailColumns } from '../claim-summary'

export default async function ClaimDetails({ params }) {
  const { id } = await params
  if (!claimIdPattern.test(id)) notFound()
  const supabase = await serverSupabase()
  const user = await requireEmployee(supabase)
  const { data: claim, error } = await supabase.from('commuter_claims')
    .select(claimDetailColumns)
    .eq('id', id).eq('user_id', user.id).maybeSingle()
  if (!error && !claim) notFound()

  return (
    <PortalShell current="claims">
      <Link className="balance-back" href="/claims">← All claims</Link>
      <h1>Claim details</h1>
      {error ? <p className="error" role="alert">Could not load this claim. Try reloading the page.</p>
        : <ClaimSummary claim={claim} />}
    </PortalShell>
  )
}
