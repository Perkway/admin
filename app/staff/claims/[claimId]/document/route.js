import { downloadClaimDocument } from '../../../../../lib/claim-document'
import { requireClaimReviewer } from '../../../../../lib/claim-reviewer'
import { claimIdPattern } from '../../../../../lib/claims'

export async function GET(_request, { params }) {
  const { supabase } = await requireClaimReviewer()
  const { claimId } = await params
  if (!claimIdPattern.test(claimId)) return new Response('Document not found', { status: 404 })
  return downloadClaimDocument(supabase, claimId)
}
