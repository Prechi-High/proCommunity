# Supabase Auth email templates (Unmask)

Branded HTML lives in `supabase/templates/`. The logo is served from production at:

`https://unmaskers.live/email/unmask-logo.jpg` (file: `public/email/unmask-logo.jpg`).

Auth templates are **not** deployable via SQL or the Database MCP. Apply them in the Supabase Dashboard (or Management API) after the web app with the logo is deployed.

## Dashboard steps (project `aqdptcuwpneuyzjavjak`)

1. Open [Supabase Dashboard](https://supabase.com/dashboard/project/aqdptcuwpneuyzjavjak/auth/templates).
2. Go to **Authentication → Email Templates**.
3. For each row below, set **Subject** and paste the **Body** from the matching file (HTML only, no markdown).

| Dashboard template | Subject line (suggested) | Body file |
| --- | --- | --- |
| Confirm signup | `Your Unmask verification code` | `supabase/templates/confirm-signup.html` |
| Magic link | `Your Unmask sign-in link` | `supabase/templates/magic-link.html` |
| Reset password | `Reset your Unmask password` | `supabase/templates/recovery.html` |
| Change email address | `Confirm your new Unmask email` | `supabase/templates/email-change.html` |
| Invite user | `You're invited to Unmask` | `supabase/templates/invite.html` |

### Signup OTP requirement

The app verifies signup with a **6-digit code** (`authClient.verifySignupEmailCode`). The **Confirm signup** template **must** include `{{ .Token }}` (see `confirm-signup.html`). Without it, Supabase sends a link-only email and signup verification in the app will fail.

### Optional Auth settings

Under **Authentication → Providers → Email**, ensure email confirmations are enabled as required for your flow.

## CLI / API

The Supabase CLI does not sync Auth email template bodies to hosted projects in this repo’s workflow. To automate updates you would need the [Management API](https://supabase.com/docs/reference/api/introduction) `PATCH /v1/projects/{ref}/config/auth` with the template fields—out of scope unless you add a scripted deploy.

## Verify after apply

1. Deploy `master` so `public/email/unmask-logo.jpg` is on Vercel.
2. Send a test signup from staging/production and confirm the logo loads and the email shows the 6-digit code.
3. Re-register with an existing email and confirm the app shows the duplicate-account message (no silent OTP step).