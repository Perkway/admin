# Perkway Admin

Next.js account and admin portal backed by Supabase Auth.

1. Run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase publishable key and set `PERKWAY_ADMIN_EMAILS` to the comma-separated email addresses that can access the admin dashboard. Leave the allowlist empty to disable admin access.
3. In Supabase Authentication, enable the Email provider, allow sign-ups and require email confirmation. Keep the default signup confirmation link template for the PKCE callback.
4. Add `http://localhost:3000/auth/callback` to the Supabase redirect allowlist. Users should open the confirmation link in the browser where they signed up.
5. Run `npm run dev` and open http://localhost:3000.

On Vercel, use the Next.js framework preset. Set the Supabase URL and publishable key, `APP_URL` to the production origin, and the admin allowlist as needed. Set the Supabase Site URL to the production origin and allowlist its exact `/auth/callback` URL. For preview sign-up, allowlist the preview callback URL as well. Configure custom SMTP in Supabase to send confirmation emails to public users.

Run `npm run build` to verify the production build locally.
