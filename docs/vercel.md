# Vercel deployment

Use the existing Next.js project `flipper-v2` under
`mattiaswibergs-projects`. Build from the repository root with `pnpm run build`
on Node.js 22.x. The production branch is `main`.

## Environment

| Variable                                                       | Value                                                                |
| -------------------------------------------------------------- | -------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                         | `https://flipper.mattiaswiberg.com`, matching `site-url.config.json` |
| `NEXT_PUBLIC_SUPABASE_URL`                                     | URL of the existing managed Supabase project                         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                | Public anon key for that project                                     |
| `SUPABASE_SERVICE_ROLE_KEY`                                    | Server-only service-role key for market-order ingestion              |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional analytics configuration. Set both or leave both unset.      |

Set these in the Vercel project before building. Preview builds also require
the canonical `NEXT_PUBLIC_SITE_URL`. For an approved Auth check, opt in a
selected Preview branch with `FLIPPER_PREVIEW_AUTH=1` and use the exact generated
deployment URL. [Preview Auth setup](auth.md#preview-auth-check) covers
deployment approval, the Supabase callback, and cleanup.

With the deployment variables exported locally, run
`pnpm run verify:env -- --build` to check the build inputs. Omit `-- --build`
when checking the running deployment's variable set, including the server key.

See [Auth provider configuration](auth.md#supabase-auth-provider-configuration)
for the managed Supabase Site URL and callback allowlist.

## Release and DNS

1. For automatic deployments, confirm that Vercel is linked to
   `mattias-wiberg/flipper-v2` and that the Vercel GitHub App has access to
   that repository. To stage an existing revision manually, use
   `vercel deploy --prod --skip-domain` from a clean checkout linked to
   the existing project.
2. Verify the staged deployment at its Vercel URL. Run
   `pnpm run verify:deployment` with `DEPLOYMENT_BASE_URL` set to that URL
   when it is publicly reachable. A protected deployment requires an
   authorized session to check it. Verify the home page and
   `/api/health` before promoting.
3. Promote the staged deployment with `vercel promote <deployment-url>`.
4. Run `pnpm run verify:deployment` against the public domain. Use the
   [release gate](release-gate.md) with a designated test account and token to
   verify sign-in, session refresh, and ingestion on the canonical origin.

Spaceship manages DNS for `mattiaswiberg.com`. The `flipper` CNAME points to
`3494aaa2b2faa2e2.vercel-dns-017.com`. If the domain configuration changes,
use the target shown in Vercel and verify the resulting DNS and HTTPS status.

For an application regression, restore the previous known-good deployment in
Vercel and repeat verification against the public domain.
