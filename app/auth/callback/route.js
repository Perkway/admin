import { NextResponse } from 'next/server'
import { serverSupabase } from '../../../lib/supabase'

export async function GET(request) {
  const code = request.nextUrl.searchParams.get('code')
  if (code) {
    const supabase = await serverSupabase({ writable: true })
    const { error, data } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && data.user?.email_confirmed_at) {
      return new NextResponse(null, { status: 303, headers: { Location: '/balances' } })
    }
  }
  return new NextResponse(null, { status: 303, headers: { Location: '/sign-in?confirmation=failed' } })
}
