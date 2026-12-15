# Flipper Operations Context

This context defines the language for operating Flipper on Vercel and its supporting observability services. The managed Supabase project remains an external authoritative dependency.

## Language

**Flipper**:
The web service for Albion Online market-order ingestion and authenticated deal discovery.

**Web-and-observability plane**:
The production services that run Flipper on Vercel and collect product analytics and operational telemetry. It excludes the external Supabase project.
_Avoid_: self-hosted Flipper, when referring to the plane rather than the web service alone

**Release**:
A versioned, deployable revision of the Flipper web service.

**Deployment**:
Making a release available in the production environment.

**Known-good release**:
A release that has passed the required production workflow and operational checks.

**Rollback**:
Restoring the previous known-good release after a deployment fails or causes unacceptable behavior.

**Production-ready**:
The state in which the required deployment, workflow, observability, persistence, and recovery checks have passed. A successful build alone is not production-ready.

**Health**:
The web service's ability to return a stable unauthenticated process response without requiring Supabase, Auth, market-order data, or observability services.
_Avoid_: dependency readiness, when referring to this process-level contract

**Ingestion**:
Receiving, validating, normalizing, and persisting market-order data submitted by the Albion Data Client.
_Avoid_: import, sync, when referring to the market-order endpoint

**Development recorder**:
A local-only facility that captures raw market-order requests for development and replay. It is not part of production ingestion.

**Product analytics**:
Page views and explicitly defined non-sensitive events collected for the
production product surface. It excludes identity, credentials, and request
payloads; the contract lives in `analytics-policy.js`.
_Avoid_: telemetry, when referring to product analytics

**Umami**:
The self-hosted product-analytics service and its dedicated PostgreSQL
database. It is part of the web-and-observability plane and is separate from
the Flipper web service and the existing Supabase project.

**Observability**:
The product analytics, traces, and error information used to understand how Flipper behaves in production.

**Operator surface**:
A dashboard or endpoint intended for operators and protected from ordinary public users.

**Restore rehearsal**:
A deliberate recovery exercise that restores representative observability data
and verifies the restored counts against the backup reference. Verifying
usability in a temporary Umami instance is an optional step.

**Deployment smoke test**:
An environment-gated black-box check of a deployed Flipper release, including its public, Auth, and ingestion behavior.

**Release gate**:
A required check whose evidence must pass before a release can become a known-good release.

**Operator checklist**:
The infrastructure and provider checks that require access to the production environment and cannot be proven by repository tests alone.

**Public origin**:
The canonical HTTPS address through which users reach Flipper and to which user-facing links and Auth callback destinations return: `https://flipper.mattiaswiberg.com`.

**Auth callback**:
The route that exchanges a Supabase authorization code for a session and returns the user to a safe local destination within Flipper.
_Avoid_: open redirect, when referring to this constrained Auth flow

**Operator**:
The person responsible for deploying, monitoring, backing up, restoring, and rolling back the web-and-observability plane.

**Black Market**:
The Caerleon NPC market (location ID `3003`) whose buy orders are the intended demand side of a deal.
_Avoid_: Caerleon, when referring to this location

**City market**:
A player market in a city (Thetford, Lymhurst, Bridgewatch, Martlock, Fort Sterling, Caerleon, or Brecilien) whose sell orders are the supply side of a deal.

**Supported route**:
The pairing deal discovery is meant to consider: a city-market sell order matched with a Black Market buy order. Deal matching does not enforce this yet; see issue #132.

**Potential deal**:
A sell order and buy order for the same item group that pass the user's filters, with their per-unit profit after the pair's required upgrades. A pair yields at most one potential deal; deal discovery does not enforce this yet, see issue #134.
_Avoid_: candidate, match, when referring to a pair before allocation

**Deal**:
A potential deal chosen during allocation, with the amount traded.

**Allocation**:
Choosing which potential deals to take and how much of each, given that every order's amount can be used only once.

**Required upgrades**:
The quality reroll and enchantment upgrade a sell order's item needs before the buy order accepts it: at least the buy order's quality and exactly its enchantment.

**Direct match**:
A potential deal with no required upgrades.

**Quality reroll**:
Rerolling an item's quality at the Repair Station until it reaches at least a target quality. A reroll never lowers quality.
_Avoid_: quality upgrade

**Enchantment upgrade**:
Raising an item's enchantment level at the Artifact Foundry with runes, souls, or relics of the item's tier. It keeps the item's quality.

**Supabase project**:
The existing authoritative service for Flipper authentication, tokens, orders, row-level access, and scheduled cleanup in this rollout.
_Avoid_: self-hosted database, when referring to the first rollout's data and Auth service
