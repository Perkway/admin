# Perkway Admin

Next.js account and admin portal backed by Supabase Auth.

1. Run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase publishable key and set `PERKWAY_ADMIN_EMAILS` to the comma-separated email addresses that can access the admin dashboard. Leave the allowlist empty to disable admin access.
3. In Supabase Authentication, enable the Email provider, allow sign-ups and require email confirmation. Keep the default signup confirmation link template for the PKCE callback.
4. Add `http://localhost:3000/auth/callback` to the Supabase redirect allowlist. Users should open the confirmation link in the browser where they signed up.
5. Run `npm run dev` and open http://localhost:3000.

On Vercel, use the Next.js framework preset. Set the Supabase URL and publishable key, `APP_URL` to the production origin, and the admin allowlist as needed. Set the Supabase Site URL to the production origin and allowlist its exact `/auth/callback` URL. For preview sign-up, allowlist the preview callback URL as well. Configure custom SMTP in Supabase to send confirmation emails to public users.

Run `npm run build` to verify the production build locally.

## Employee benefit activation

Apply the Supabase migrations, then set `PERKWAY_ACTIVATION_TERMS` in the Vercel environment after the program and its employee-facing agreements have been reviewed. The flow uses an existing employee-linked US individual Accounts v2 profile with `money_manager` configured, Perkway collecting requirements, and Stripe Dashboard access disabled. Set `STRIPE_SECRET_KEY` to the matching platform and mode and configure `SUPABASE_SECRET_KEY` for the same environment. Vercel supplies the client IP used for the acceptance receipt.

Set `PERKWAY_ACTIVATION_TERMS` to a JSON object in this format. Replace the example platform and URLs with the ones approved for the program. Include any additional card agreements or disclosures in the approved flow. Use stable URLs for the exact versions presented to employees and increment `version` whenever the agreement set or content changes.

```json
{
  "platformId": "acct_example",
  "mode": "test",
  "version": "2026-11-28",
  "agreements": [
    {"id": "stripe-services", "title": "Stripe Services Agreement", "url": "https://example.com/legal/stripe-services-v1"},
    {"id": "connected-account", "title": "Stripe Connected Account Agreement", "url": "https://example.com/legal/connected-account-v1"},
    {"id": "financial-account", "title": "Financial Account Accountholder Terms", "url": "https://example.com/legal/financial-account-v1"}
  ]
}
```

Eligible employees with pending agreements land on `/balances/activate` after sign-in or email confirmation. The employee portal stays behind onboarding until submission succeeds. Supabase records each employee's consent and the server reports the Connect and financial account attestations with Accounts v2. Submission confirms agreement acceptance only. Account approval, funding and card issuance happen separately.

The acceptance form groups the three core agreements together. Additional program agreements each have their own confirmation. In the dev project, set `PERKWAY_DEV_ONBOARDING_EMAIL` to a single confirmed test account email to show **Finish setup** while its sandbox account or agreements are being configured. The page links to the published terms while acceptance is pending. Leave this setting empty outside dev.

## Benefit ledger

Apply the migrations locally, then run `psql -v ON_ERROR_STOP=1 -f scripts/check-benefit-ledger.sql` against that database. The script simulates funding and card events and rolls back its fixtures.

The ledger separates accounts by employer, employee, benefit code, and currency. This slice uses USD. Transit and Parking plan versions follow the existing employer switches. To configure another balance, insert a `benefit_catalog` row and an enabled `employer_benefit_plans` version. The balance pages pick it up automatically. Payroll elections and claims currently cover only Transit and Parking.

The service role calls `apply_benefit_ledger_event` with a stable event ID, namespaced by source and mode. Funding creates the account and posts an available credit. Authorization reserves funds, capture posts spend against the hold, and release frees the specified amount. Refunds reference the original capture's event ID. Prior activity stays in the transaction history. Opening balances require explicit, confirmed funding entries. This slice uses simulated events. Card webhook and live funding integration are pending.

## Local development account

Run `supabase init` and `supabase start` for a local Supabase instance. Set `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and use the local publishable and secret keys printed by `supabase status`. Store the secret key as `SUPABASE_SECRET_KEY` in the ignored `.env.local` file.

Run `npm run seed:dev-account`. The command creates and verifies a confirmed regular account using `demo@perkway.test` and `PerkwayDev-Only-2026!`. The seed command only connects to the local Supabase endpoint.
