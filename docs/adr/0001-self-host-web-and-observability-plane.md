# Self-Host the Web and Observability Plane First

The web hosting decision was superseded by [ADR 0003](0003-vercel-web-hosting.md).
The [historical runbook](https://github.com/mattias-wiberg/flipper-v2/blob/f1bb4c8f0e065d2d3a4d28236026d4178f7a61b0/docs/dokploy.md)
records the Dokploy rollout.

The first self-hosting release will operate Flipper's web-and-observability plane under Dokploy while the existing Supabase project remains authoritative for Auth, tokens, orders, row-level access, and cleanup. We choose this boundary over migrating Supabase at the same time to limit migration and rollback risk; Supabase self-hosting is a separate future migration.
