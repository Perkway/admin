import { randomUUID } from 'node:crypto'
import Link from 'next/link'
import PortalShell from '../../portal-shell'
import { requireUser } from '../../../lib/supabase'
import ClaimForm from './claim-form'

export default async function NewClaim() {
  await requireUser()
  return (
    <PortalShell current="claims">
      <Link className="balance-back" href="/claims">← All claims</Link>
      <h1>Submit a claim</h1>
      <div className="balance-card claim-panel">
        <ClaimForm submissionId={randomUUID()} />
      </div>
    </PortalShell>
  )
}
