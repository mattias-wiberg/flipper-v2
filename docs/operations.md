# Flipper Operations

Flipper runs on Vercel at `https://flipper.mattiaswiberg.com`. Supabase is the
authoritative service for Auth and orders. Umami runs as a separate Dokploy
Compose service and stores page-view data in its own PostgreSQL database.

| Area                                                | Operator reference              |
| --------------------------------------------------- | ------------------------------- |
| Flipper deployments, environment, DNS, and rollback | [Vercel runbook](vercel.md)     |
| Supabase settings, email, and session verification  | [Auth](auth.md)                 |
| Ingestion and golden replay                         | [Ingestion](ingestion.md)       |
| Automated acceptance evidence                       | [Release gate](release-gate.md) |
| Umami deployments, backup, and restore              | [Umami](umami.md)               |

## Release and Recovery Flow

1. In the operator register, record the known-good Vercel deployment ID and
   commit alongside its accepted release-gate report. Record the current DNS
   target if domain changes are part of the rollout. For an Umami upgrade,
   also record the image pins and the latest verified backup's name, SHA-256,
   creation time, and destination.
2. Run the local release gate and deploy the candidate through the
   [Vercel runbook](vercel.md). Verify the target commit and production
   environment before promotion.
3. On the canonical domain, run the public verification and the deployed
   release gate. Complete the provider checks relevant to the release,
   including DNS and HTTPS, the Supabase callback and email settings for Auth
   changes, and dashboard access for analytics changes. Retain the report
   outside Git and record its verdict with the deployment ID.
4. If the deployed checks reject the release, restore the previous known-good
   deployment in Vercel and repeat verification. For an Umami recovery, use
   [Backup, Restore, and Restore Rehearsal](umami.md#backup-restore-and-restore-rehearsal)
   and rerun the deployed checks after recovery.

## Telemetry Verification

Confirm the home page includes the configured Umami tracker and record a test
page view in the Flipper website in Umami. After an Umami restart or upgrade,
confirm the previous page-view data remains available and a new view is
recorded. The [Umami runbook](umami.md) covers the tracker privacy attributes,
operator access, database volume, and restore rehearsal.
