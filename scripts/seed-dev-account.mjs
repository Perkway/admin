import { createClient } from '@supabase/supabase-js'

const email = 'demo@perkway.test'
const password = 'PerkwayDev-Only-2026!'
const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serverKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

const url = configuredUrl ? new URL(configuredUrl) : null
if (!url || url.origin !== 'http://127.0.0.1:54321' || !serverKey || !publishableKey) {
  throw new Error('Set the local Supabase URL and keys in .env.local before seeding.')
}

const auth = { autoRefreshToken: false, persistSession: false }
const supabase = createClient(url.origin, serverKey, { auth })
const { error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true })
if (error && error.code !== 'email_exists' && error.code !== 'user_already_exists') throw error

const client = createClient(url.origin, publishableKey, { auth })
const { data, error: signInError } = await client.auth.signInWithPassword({ email, password })
if (signInError) throw signInError
if (!data.user?.email_confirmed_at) throw new Error('The development account is unconfirmed.')
await client.auth.signOut({ scope: 'local' })
console.log(`Development account ready: ${email}`)
