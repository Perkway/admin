import { claimIdPattern } from '../../../../lib/claims'
import { isAdmin, requireUser, serverSupabase, serviceSupabase } from '../../../../lib/supabase'

export async function GET(_request, { params }) {
  const { id } = await params
  if (!claimIdPattern.test(id)) return new Response('Document not found', { status: 404 })
  const user = await requireUser()
  const platform = isAdmin(user) ? serviceSupabase() : null
  const supabase = platform ?? await serverSupabase()
  const claimQuery = supabase.from('commuter_claims')
    .select('document_path, document_name').eq('id', id)
  if (!platform) claimQuery.eq('user_id', user.id)
  const { data: claim, error } = await claimQuery.maybeSingle()
  if (error) return new Response('Could not load document', { status: 502 })
  if (!claim?.document_path) return new Response('Document not found', { status: 404 })

  const { data: file, error: downloadError } = await supabase.storage.from('claim-documents').download(claim.document_path)
  if (downloadError) return new Response('Could not download document', { status: 502 })

  const name = encodeURIComponent(claim.document_name.toWellFormed())
    .replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
  return new Response(file.stream(), {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${name}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
