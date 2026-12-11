# Host the Flipper web app on Vercel

Vercel is the production deployment target for the Flipper Next.js web app.
This supersedes the Dokploy web hosting decision in
[ADR 0001](0001-self-host-web-and-observability-plane.md). The web app keeps
`https://flipper.mattiaswiberg.com` as its public origin and uses the existing
managed Supabase project. Umami remains available as an optional analytics
service with its own deployment and data.

See the [Vercel runbook](../vercel.md) for release and recovery steps.
