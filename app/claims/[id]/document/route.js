import { downloadClaimDocument } from '../../../../lib/claim-document'
import { claimIdPattern } from '../../../../lib/claims'
import { requireEmployee } from '../../../../lib/portal-access'
import { serverSupabase } from '../../../../lib/supabase'

export async function GET(_request, { params }) {
  const supabase = await serverSupabase()
  const user = await requireEmployee(supabase)
  const { id } = await params
  if (!claimIdPattern.test(id)) return new Response('Document not found', { status: 404 })
  return downloadClaimDocument(supabase, id, user.id)
}
