export async function downloadClaimDocument(supabase, id, employeeId) {
  const claimQuery = supabase.from('commuter_claims')
    .select('document_path, document_name').eq('id', id)
  if (employeeId) claimQuery.eq('user_id', employeeId)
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
