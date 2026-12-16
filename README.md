# Flipper

Flipper is a Next.js application for finding profitable Albion Online Black
Market trades. Vercel is the deployment target for the web app. The existing
managed Supabase project provides Auth, tokens, orders, row-level access, and
scheduled cleanup. The public origin is
`https://flipper.mattiaswiberg.com`.

## Development

Copy `.env.example` to `.env.local` and configure local Supabase values.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

The development server runs at `http://localhost:3000`.

## Pull request checks

Pull requests targeting `main` run Lint, TypeScript, and Jest as separate GitHub
Actions checks. To run the same checks locally with Node.js 22.13 or newer:

```sh
pnpm install --frozen-lockfile
pnpm run lint
pnpm run typecheck
pnpm test
```

Lint uses Next.js's Core Web Vitals and TypeScript ESLint presets. The presets
use TypeScript 6's JavaScript API, while the TypeScript check generates Next.js
route types and runs the TypeScript 7 compiler. Jest runs the full suite.
These checks need no Supabase instance or production credentials.

### Browser smoke tests

Start Docker and run the same Chromium suite used by the **Chromium Smoke** PR
check. The test uses ports 3100, 55321, and 55322.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --only-shell chromium
pnpm run test:smoke
```

Each run starts a fresh local Supabase stack, applies the checked-in migrations,
and creates a test user with two market orders. The suite builds into
`.next-smoke/` and serves the app on `127.0.0.1:3100` with local Supabase keys
and analytics disabled. Chromium checks the landing page, the sign-in form,
the signed-out deals redirect, and that the seeded deal appears after signing in.
The runner removes its Supabase stack and data when the suite exits. Failed
browser tests retain a trace under `test-results/`, which GitHub Actions uploads
as `chromium-smoke-traces`.

### Golden ingestion and deal calculation

With Docker running, fetch the two Git LFS fixtures and run the golden check.
It uses the same disposable Supabase runner as the browser smoke suite and
serves the app on port 3120. Chromium is unnecessary for this check.

```sh
git lfs pull --include="mocker/data/marketorders.*"
pnpm run test:golden
```

The **Golden Ingestion and Deals** PR check runs independently of Chromium.
It reports HTTP replay, persisted-order comparison, and deal calculation as
separate steps. See the [golden replay documentation](mocker/README.md#golden-replay)
for the expected results.

## Deployment

Use the existing `flipper-v2` Vercel project. See the
[Vercel runbook](docs/vercel.md) for environment variables, staging a release,
public DNS, and rollback. Auth and ingestion behavior are documented in
[Auth](docs/auth.md) and [Ingestion](docs/ingestion.md).

Run the public checks against the canonical domain after a rollout.

```sh
pnpm run verify:deployment
```

The [release gate](docs/release-gate.md) also checks the production build,
authenticated workflows, and ingestion. See [Operations](docs/operations.md)
for the release and recovery checklist.

## Analytics

Flipper can send product analytics to the existing
[Umami service](docs/umami.md). Configure
`NEXT_PUBLIC_UMAMI_SCRIPT_URL` and `NEXT_PUBLIC_UMAMI_WEBSITE_ID` together
before building. Leaving both unset disables the tracker.
