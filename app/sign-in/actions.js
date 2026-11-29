'use server'

import { redirect } from 'next/navigation'
import { portalHome } from '../../lib/portal-access'
import { serverSupabase } from '../../lib/supabase'

export async function signIn(_previous, formData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) return { error: 'Enter your email and password.' }

  const supabase = await serverSupabase({ writable: true })
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error?.code === 'email_not_confirmed') {
    return { error: 'Confirm your email using the link in your inbox, then sign in.' }
  }
  if (error || !data.user?.email_confirmed_at) {
    return { error: 'Sign-in failed. Check your email and password and try again.' }
  }

  redirect(await portalHome(supabase, data.user))
}

export async function signUp(_previous, formData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const confirmation = String(formData.get('passwordConfirmation') ?? '')
  if (!email || password.length < 8) {
    return { error: 'Enter your email and a password with at least 8 characters.' }
  }
  if (password !== confirmation) return { error: 'The passwords do not match.' }

  const siteUrl = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : process.env.APP_URL || 'http://localhost:3000'
  const supabase = await serverSupabase({ writable: true })
  const { error, data } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: new URL('/auth/callback', siteUrl).href },
  })
  if (error?.code === 'weak_password') return { error: 'Choose a stronger password.' }
  if (error?.code === 'over_email_send_rate_limit' || error?.status === 429) {
    return { error: 'Too many attempts. Wait a few minutes and try again.' }
  }
  if (error && error.code !== 'user_already_exists') {
    return { error: 'Could not create your account. Try again in a moment.' }
  }
  if (data?.session) {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Email confirmation is unavailable. Contact Perkway support.' }
  }
  return { success: true }
}

export async function signOut() {
  const supabase = await serverSupabase({ writable: true })
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) return { error: 'Could not sign out. Try again.' }
  redirect('/sign-in')
}
