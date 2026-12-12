# Flipper

Flipper is a Next.js application for finding profitable Albion Online Black
Market trades. Vercel is the deployment target for the web app. The existing
managed Supabase project provides Auth, tokens, orders, row-level access, and
scheduled cleanup. The public origin is
`https://flipper.mattiaswiberg.com`.

## Development

Copy `.env.example` to `.env.local` and configure local Supabase values.

```sh
npm ci
npm run dev
```

The development server runs at `http://localhost:3000`.

### Browser smoke tests

Run the same Chromium suite used by the **Chromium Smoke** PR check.

```sh
npm ci
npx playwright install --only-shell chromium
npm run test:smoke
```

The suite builds and serves the production app on `127.0.0.1:3100` with
test-only Supabase values and analytics disabled. It checks the landing page,
sign-in form, and signed-out redirect from `/authenticated/deals` without
contacting the live deployment. Failed tests retain a Playwright trace under
`test-results/`, which GitHub Actions uploads as `chromium-smoke-traces`.

## Deployment

Use the existing `flipper-v2` Vercel project. See the
[Vercel runbook](docs/vercel.md) for environment variables, staging a release,
public DNS, and rollback. Auth and ingestion behavior are documented in
[Auth](docs/auth.md) and [Ingestion](docs/ingestion.md).

Run the public checks against the canonical domain after a rollout.

```sh
npm run verify:deployment
```

The [release gate](docs/release-gate.md) also checks the production build,
authenticated workflows, and ingestion. See [Operations](docs/operations.md)
for the release and recovery checklist.

## Analytics

Flipper can send product analytics to the existing
[Umami service](docs/umami.md). Configure
`NEXT_PUBLIC_UMAMI_SCRIPT_URL` and `NEXT_PUBLIC_UMAMI_WEBSITE_ID` together
before building. Leaving both unset disables the tracker.
