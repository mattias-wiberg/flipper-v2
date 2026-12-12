# Auth Lifecycle on the Public Origin

The managed Supabase project `tetsknwxsintaitiufgx` provides production Auth.
See [Operations](operations.md) for the release and recovery checklist.

## Origin Contract

Set `NEXT_PUBLIC_SITE_URL` to `https://flipper.mattiaswiberg.com`, the canonical
origin defined in `site-url.config.json`.

Production Auth uses the configured origin:

- User-facing Auth links and canonical metadata resolve on the configured
  origin. Production never derives its origin from `Host`,
  `X-Forwarded-Host`, `X-Forwarded-Proto`, or `Origin` request headers; only
  local development derives `http://localhost:3000` (or the configured local
  value) from the local request.
- Sign-up verification sends `emailRedirectTo`
  `https://flipper.mattiaswiberg.com/auth/callback`
  (`app/actions.ts` `signUpAction`).
- Password recovery sends
  `https://flipper.mattiaswiberg.com/auth/callback?redirect_to=%2Fauthenticated%2Freset-password`
  (`app/actions.ts` `forgotPasswordAction`).
- `/auth/callback` exchanges the authorization code and returns only to safe
  local paths on the configured origin: `/authenticated/deals` by default and
  `/authenticated/reset-password` for recovery. Every hostile `redirect_to`
  is confined to the configured origin (`utils/auth.ts` `getSafeRedirectPath`,
  `getSafeRedirectUrl`): literal escapes (absolute URLs, scheme downgrade,
  protocol-relative and double-backslash forms, untrusted or look-alike hosts)
  and forms that URL normalization collapses into protocol-relative `//host`
  paths (dot-segment/empty-segment escapes such as `/.//host`, `/%2e//host`,
  `/x/..//host`) fall back to `/authenticated/deals`, while all forms that
  normalize to same-origin results (encoded slashes, encoded traversal
  segments, encoded backslashes, literal single-backslash dot-segment forms)
  are preserved as on-origin paths. Both helpers re-validate the normalized
  path and the resolved URL origin, so no input produces an off-origin
  redirect. Both the fallback target and the preserved on-origin results are
  pinned exactly by the Jest suites; the live hostile `redirect_to` HTTP
  checks exercised the no-valid-code error path.
- The session proxy (`utils/supabase/middleware.ts`) redirects unauthenticated
  `/authenticated/*` access to `/log-in` on the configured origin, redirects
  authenticated users away from `/`, `/log-in`, and `/sign-up` to
  `/authenticated/deals`, and refreshes expiring session cookies on both
  redirect and pass-through responses.

## Supabase Auth Provider Configuration

Configure in the existing Supabase project's Auth settings (Dashboard
`https://supabase.com/dashboard/project/tetsknwxsintaitiufgx/auth/configuration`,
or the equivalent Management API call). The expected state:

| Setting            | Required value                                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site URL           | `https://flipper.mattiaswiberg.com` |
| Redirect allowlist | `https://flipper.mattiaswiberg.com/`, `https://flipper.mattiaswiberg.com/**` |
| Email SMTP         | A working SMTP provider so verification and recovery messages are delivered                                                                                          |
| Email templates    | `emails/*.html` with absolute asset URLs on the canonical origin |

The allowlist covers verification at `/auth/callback` and recovery at
`/auth/callback?redirect_to=...`. Removal of the legacy beta allowlist entries
is tracked in [issue #97](https://github.com/mattias-wiberg/flipper-v2/issues/97).

## Preview Auth check

The **Preview Auth** workflow runs from protected `main` and opens a reviewed
Vercel Preview in Chromium. A maintainer dispatches it with the PR number, full
head SHA, and deployment ID. The environment reviewer checks those inputs
against the reviewed PR and the Vercel deployment. A new commit or deployment
needs fresh approval. The workflow rechecks the approved tuple before signup.

1. Configure the GitHub environment `preview-auth` to allow only `main`.
   Require a maintainer reviewer and disable administrator bypass. Use the same
   branch restriction on `preview-auth-cleanup` and let
   the scheduled job run without manual review.
2. Verify that PR Preview builds lack the production ingestion service-role
   key. For the approved branch, set `FLIPPER_PREVIEW_AUTH=1` in Vercel Preview
   and expose Vercel's system variables. Use the generated deployment URL from
   that build.
3. Add that exact HTTPS `/auth/callback` URL to the Flipper project's Supabase
   redirect allowlist and set `PREVIEW_AUTH_APPROVED_CALLBACK` to the same URL
   in the `preview-auth` environment. Remove the entry when the deployment is
   retired. The Supabase Site URL stays canonical.
4. Configure the verified receiving subdomain as `PREVIEW_AUTH_EMAIL_DOMAIN`
   and the exact Resend sender value as `PREVIEW_AUTH_EMAIL_FROM`. Set
   `VERCEL_TEAM_ID` and `VERCEL_PROJECT_ID` as environment variables. Store the
   deployment lookup credential as `VERCEL_TOKEN` and the Receiving API key
   as `PREVIEW_AUTH_RESEND_KEY`. A protected Preview can use a runner-held
   `PREVIEW_AUTH_VERCEL_BYPASS` value if the project keeps its automation
   bypass secrets outside untrusted builds. Vercel can inject one of these
   secrets as a system environment variable. Verify the project's behavior
   before enabling this option.
5. In both environments configure the same receiving domain and the same
   `PREVIEW_AUTH_SIGNING_KEY` secret (32 random bytes encoded as lowercase hex).
   Store the Flipper project's server-only Auth Admin credential as
   `PREVIEW_AUTH_SUPABASE_KEY`. Approval and cleanup happen in trusted jobs on
   `main`, and the keys stay out of Vercel Preview. Keep the signing key
   available until all addresses it signed have been cleaned up.

Each approved run submits one signup with a fresh address. Check the shared
email allowance before dispatching or retrying. The workflow polls only for that
recipient and records neither email bodies nor browser diagnostics.

The run tries to delete its account after closing Chromium. Hourly cleanup
verifies the address signature and creation window, waits for the one-hour
expiry, and looks up the current account ID at deletion time. To verify
interruption recovery with owner authorization, interrupt a controlled run once
signup creates the test account and verify that the scheduled job removes it
after expiry. Use the job's deletion count and an exact-address lookup to
record the outcome without logging the address, account ID, or session.

## Historical Beta Verification (2026-10-08)

These checks passed against the former Dokploy beta deployment. The operator
checklist below applies to the current release.

- `npx tsc --noEmit`, `npx jest --runInBand` (22 suites, 115 tests), the focused
  Prettier check on changed files, and the production `npm run build` with the
  canonical build input all pass.
- Focused Jest coverage: `utils/auth.test.ts` (password-recovery `redirect_to`
  handling and hostile inputs at the configured beta origin, including
  normalization escapes, forwarded-header origin selection in production,
  local-origin derivation in development),
  `app/auth/callback/route.test.ts` (callback redirect targets for safe and
  hostile `redirect_to` values, failed and missing code exchanges, forwarded
  proxy headers in production), `utils/supabase/middleware.test.ts`
  (unauthenticated protected-route redirect to the configured origin, cookie
  session refresh on the proxy response, authenticated redirect to deal
  discovery from the auth surfaces, public pass-through, and the exception
  fallback to the login redirect), and `app/actions.test.ts` (recovery and
  verification callback URL construction on the beta origin, password update
  on the reset surface, failed sign-in, sign-out to the login page).
- Live browser checks (Playwright) on `https://beta.flipper.mattiaswiberg.com`
  at desktop (1280x800) and mobile (375x812) viewports: `/log-in`, `/sign-up`,
  and `/forgot-password` render and fit the mobile layout; keyboard-only Tab
  traversal and Enter submission work on every form; client-side validation
  (`Passwords don't match`, native email validation) blocks bad input without a
  server request; a wrong-password sign-in round-trips to
  `/log-in?error=Invalid%20login%20credentials` and renders the `role=alert`
  message; unauthenticated `/authenticated/deals` lands on `/log-in`; zero
  browser console errors.
- Live HTTP checks: `/auth/callback` with missing code, invalid code, and
  hostile `redirect_to` inputs (absolute URL, protocol-relative, encoded
  traversal, encoded backslashes) always redirects to
  `https://beta.flipper.mattiaswiberg.com/log-in?error=...`; `/authenticated/*`
  redirects to `https://beta.flipper.mattiaswiberg.com/log-in`; forwarded
  `X-Forwarded-Host`/`X-Forwarded-Proto` values never change any redirect or
  canonical target; served `/log-in`, `/sign-up`, and `/forgot-password` pages
  declare canonical links on the beta origin.

## Live Auth Lifecycle Evidence (2026-10-08, controlled test identity)

Run against the production deployment with operator authorization to create
exactly one throwaway account (`flipper-smoke-…@ilkovbi.resend.app`) through
the live sign-up form, with its mailbox in the controlled Resend test inbox.
Credentials are held out of band and are never committed or documented.

- Sign-up and verification: the sign-up form rendered its success state and
  the verification email ("Confirm Your New Account") was delivered via SMTP
  to the controlled inbox at `2026-10-08T11:21:33Z`. Its link shape is
  `https://tetsknwxsintaitiufgx.supabase.co/auth/v1/verify?token=…&type=signup&redirect_to=https://beta.flipper.mattiaswiberg.com/auth/callback`
  — the callback target is the beta origin's bare `/auth/callback`, not the
  apex, not localhost. Following the link returned through
  `/auth/callback` to `https://beta.flipper.mattiaswiberg.com/authenticated/deals`
  (signed-in deals surface). No untrusted origin appeared anywhere in the
  chain. This is also the end-to-end proof that the Supabase redirect
  allowlist accepts the beta callback URL: the delivered link's `redirect_to`
  was honored rather than falling back to the Site URL.
- Sign-in: signing in at `/log-in` reached `/authenticated/deals`, and the
  cookie session round-trips through the proxy across full reloads of
  protected routes (the `getClaims`/cookie-copy session seam runs on every
  request and is covered by the middleware tests). A refresh past the
  access-token TTL is time-gated and remains an operator check below.
- Password recovery: the recovery request rendered its success state and the
  "Reset Your Password" email arrived at `2026-10-08T11:26:53Z` with link
  shape
  `https://tetsknwxsintaitiufgx.supabase.co/auth/v1/verify?token=…&type=recovery&redirect_to=`(URL-encoded)`https://beta.flipper.mattiaswiberg.com/auth/callback?redirect_to=%2Fauthenticated%2Freset-password`.
  Following the link landed on
  `https://beta.flipper.mattiaswiberg.com/authenticated/reset-password`,
  submitting the new password rendered `Password updated`, and signing in
  with the updated credential reached `/authenticated/deals`. This
  end-to-end proves the recovery `redirect_to` is accepted by the allowlist
  and the callback returns only to the safe local reset surface.
- Sign-out: the account menu's Log out cleared the session and left the
  authenticated surface. On the deployed release at the time (which predated
  this change) the landing page after sign-out was the public home page `/`; this
  change routes client sign-out to `/log-in` (`context/AuthContext.tsx`),
  matching the server-side `signOutAction` and the acceptance criterion. The
  2026-10-22 release gate (`deployed.auth-signout`, candidate `main@108de6c`)
  re-checked this against beta and passed: the session was cleared and the
  landing page was `/log-in`. This check is done.
- Observation (cosmetic, operator-owned): the Supabase-hosted email
  templates still reference apex asset URLs
  (`https://flipper.mattiaswiberg.com/favicon.ico`, the `…//documentation`
  footer link) while the repository `emails/*.html` pin the beta origin. The
  Auth callback link itself was correct for the beta release.

## Operator Checklist

1. In Supabase Auth URL Configuration, confirm the Site URL and callback
   allowlist cover the canonical origin. Confirm that SMTP is configured.
2. Session refresh past the access-token TTL: leave the verified account
   signed in and idle past the Supabase access-token TTL (default one hour),
   then reload a protected route. Expected: the session refreshes behind the
   proxy without a new login and protected routes stay protected.
3. Email delivery: request a verification or recovery message and confirm it
   arrives in a controlled mailbox. The gate's `deployed.password-reset-email`
   stays optional because it needs a mailbox adapter.
4. Confirm the hosted email templates use the canonical asset and documentation
   URLs from `emails/*.html`.
