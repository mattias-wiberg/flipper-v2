# Software factory plan

How Flipper turns ideas into merged code using GitHub as the factory floor, with any agent harness (Claude Code, Codex, GitHub Copilot or others) doing the work locally.

Status: agreed plan, not built yet. Each numbered item under [Build order](#build-order) becomes its own PR.

## Principles

- **GitHub is the factory.** Issues are the work queue, labels are the state machine, the PR is the unit of delivery, and the ruleset decides what merges. No separate orchestrator or dashboard.
- **A shared contract at the edges, free choice in the middle.** Everything a change must pass through (issue forms, labels, git hooks, PR template, required checks) is shared. The harness that does the work in between is each person's choice.
- **Humans start every stage.** Nothing dispatches work automatically. A person clicks the issue footer link or opens the issue in their harness. This is a deliberate checkpoint.
- **Enforce outcomes, not process.** No harness can be forced to run a skill. Every PR can be forced through the same gates.
- **Run each harness where its UI already works; isolate the services, not the agent.**

## The loop

| Stage | Who | What happens | Left on GitHub |
|---|---|---|---|
| 1. Intake | Human talks to an agent (`intake` skill), or anyone fills an issue form | Agent sorts bug / feature / chore, searches related and duplicate issues, reads the code, CONTEXT.md and ADRs, reproduces bugs, checks features fit the domain | Issue in the form's structure, footer link, `needs-triage` |
| 2. Triage | **Human decides**, agent drafts (`triage`) | Label chosen. Big items go through `to-spec` then `to-tickets` or a wayfinder map. Schema and API decisions are settled in the spec | Label, agent brief, sub-issues and `blocked_by` |
| 3. Pick and claim | **Human** | Take the top unblocked item from Project #9, assign yourself, open it in your harness | Assignee (the claim) |
| 4. Implement | Agent in any harness, as hands-off as the person likes | `implement` (single ticket) or `implement-spec` (whole feature on one integration branch, one PR), using `tdd` and `code-review`. The work order, not the skill, requires a new branch and a PR; issues close only when the PR merges | Branch, then PR with `Closes #N` |
| 5. Checks | GitHub runs them; agent fixes until green | Required checks, CodeRabbit, Vercel preview | Green PR; board moves to "In review" |
| 6. Review and merge | **Human**, ideally not the session driver | Review intent, evidence and risk, not every line. Comments go back to the same local session | Merge closes the issue; board moves to "Done" |
| 7. Retro | **Human**, weekly | Run `retro` on the weekly retro issue; fixes land as PRs to skills, AGENTS.md, CONTEXT.md, checks | `retro-action` sub-issues |

The `to-spec` conversation counts as the triage gate: `to-spec` labels specs `ready-for-agent` directly, and the human is present in that conversation.

### Label to skill (the portable work order)

| Label | Next skill |
|---|---|
| `needs-triage` | `triage` |
| `ready-for-agent`, no sub-issues | `implement` |
| `ready-for-agent`, has sub-issues (a spec) | `implement-spec` |
| `ready-for-human` | `implement`, paired with a person |
| `wayfinder:map` | `wayfinder` |
| `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`, `wayfinder:task` | `wayfinder`, given the parent map and this ticket |
| `retro` | `retro` |

Labels alone cannot tell a single ticket from a spec, so the link also checks for sub-issues.

Any harness can act on it: "Follow `.agents/skills/<skill>/SKILL.md` for mattias-wiberg/flipper-v2#<n>. Work on a new branch, open a PR that closes the issue(s), and close nothing directly: issues close when the PR merges." The PR clause matters because `implement` commits to the current branch without opening a PR, and `implement-spec` closes tickets directly unless a PR is asked for.

## Decisions

### Intake

- GitHub issue forms (`.github/ISSUE_TEMPLATE/bug.yml`, `feature.yml`) with required fields, and `blank_issues_enabled: false`. Humans define these; they are the deterministic part.
- New repo-owned `intake` skill fills **the same fields** by reading those form files, so the web form and the agent produce the same structure. Repo-owned (not from `skills-lock.json`) so `skills update` never overwrites it.
- Issues submitted straight through a form get the footer from a small workflow on `issues: opened` that appends it with the new issue number (same footer as `docs/agents/issue-tracker.md`; skips bodies that already have it).
- After creating the issue, `intake` offers to continue straight into `triage` in the same session; the human still picks the label.

### Review

- The careful human reading happens at triage, on the acceptance criteria and spec, where text is short.
- **PR template builds on the `pr` skill's outline:**
  - Summary: diagram, diff sketch or tree. Mermaid when a flow (sequence), state (state diagram) or schema (`erDiagram`, always for migrations) changes; skip for small changes.
  - Evidence: one row per acceptance criterion, each with the test, golden-replay step or preview screenshot that proves it.
  - Merge Danger: one-way or two-way door, blast radius. A one-way door matches `risk:high`.
  - Additions: `Closes #N`, Decisions (choices made and alternatives rejected), Where to look (one to three places), Friction (fixed headings, see Retro).
- **Risk is a label**, set by `actions/labeler` from paths: `risk:high` for `supabase/migrations`, RLS, auth, the ingestion API, `.github/`, `.agents/skills`. High risk: read those files. Otherwise: check evidence and the Vercel preview. A "Review queue" view on Project #9 filters on it.
- **No size limit.** Ship complete features in one PR via `implement-spec` to avoid migration churn. Reviewers step through the per-ticket merges on the integration branch. `implement-spec-stack` (stacked PRs) stays opt-in.
- Line-level checking is the machines' job: required checks, CodeRabbit, `code-review`.
- Approval stays with a human. The ruleset requires 0 approvals, so never enable auto-merge on agent PRs.

### Retro

- Agent fills the PR's **Friction** section while it is fresh, under fixed headings matching the `retro` skill: navigation, automated checks, coding standards, tool use, information access, skill instructions. Empty is fine.
- Weekly scheduled workflow (like `update-agent-skills.yml`, no AI) collects non-empty Friction sections from that week's merged PRs, grouped by heading, into one issue labelled `retro`. That issue is the meeting agenda.
- Agreed actions become sub-issues labelled `retro-action`. A **Retro view** on Project #9 (board, filtered on `retro` and `retro-action`, grouped by Status) shows progress across weeks.
- The PR template also carries a retro link as a backup.
- Rejected: commenting on every closed item (noise).

### Shared instructions and skills

- **AGENTS.md is the one instruction file.** Any harness-specific file is a one-line pointer to it, never a copy.
- **Skills live in `.agents/skills`**, pinned by `skills-lock.json` and updated weekly.
- **Gap to fix:** Claude Code does not load `.agents/skills`; Claude users get these skills from a personal plugin that can drift from the pinned commit. Install the skills for Claude Code too (`.claude/skills`) via the `skills` CLI and commit them. The exact CLI flag still needs checking.
- Repo-owned skills use neutral wording ("follow `.agents/skills/tdd/SKILL.md`"), not "call the Skill tool".
- `pr` refers to `GLOSSARY.md`; in this repo the glossary is CONTEXT.md.
- To verify: `implement-spec` relies on parallel subagents and worktrees. Confirm Codex and Copilot can follow it.

### Per-harness links (`claude-links` repo)

Every link pre-fills the same prompt without sending it, so the human click stays the checkpoint. The page picks the skill from the issue's labels and sub-issues (see the label table) and remembers the last harness used.

| Harness | Link |
|---|---|
| Claude | `claude://` (existing) |
| Codex | `codex://new?prompt=…&path=…&originUrl=…` (reported handler registration problems on Windows) |
| Copilot app | `https://github.com/copilot/app/launch?open=<encoded ghapp://session/new?repo=mattias-wiberg/flipper-v2&mode=interactive&prompt=…>` |
| Anything else | Copy-prompt button |

Also map `retro` to `/retro`.

### Board

Enable Project #9's built-in workflows only: auto-add from this repo, linked PR to "In review", closed or merged to "Done", auto-archive. The assignee means "in progress". No scripted board moves (a user-owned project would need a separate token).

### Development environment

- **Harnesses run where their UI works.** Editor-based agents (Copilot Chat, Cursor, the Claude Code extension) and CLIs work in the devcontainer. Desktop apps (Claude, Codex, Copilot) run on the host in a worktree.
- **Devcontainer is the shared toolchain:** Node 22, `gh`, Git LFS, `pnpm install --frozen-lockfile` and Playwright Chromium on create. The Supabase CLI comes from npm (devDependency). **Uses the host's Docker** (docker-outside-of-docker): shared image cache, no privileged container.
- **Per-session Supabase via one script**, generalised from `tests/smoke/run.mjs` (unique `project_id`, own config and `--workdir`, slim service set):
  - project ID from the worktree name
  - a free port block picked at start
  - writes `.env.local` with that stack's keys and two URLs: the browser-facing `NEXT_PUBLIC_SUPABASE_URL` (`http://localhost:<port>`, since the stack's ports are published on the host and the browser runs there) and a server-side URL for the app server (`http://host.docker.internal:<port>` when run from the devcontainer, else the same localhost URL). Today one variable serves both, so server code needs a server-only override that falls back to `NEXT_PUBLIC_SUPABASE_URL`
  - the devcontainer adds `--add-host=host.docker.internal:host-gateway` to `runArgs`, because Docker Engine on Linux does not define that name
  - a `stop` command
  - slim stack: Postgres, Auth, REST gateway; add Studio or Mailpit on request
- **Supported setups (README):** Windows uses WSL2 with Docker Desktop's WSL2 backend, cloned into the WSL filesystem or a container volume. macOS uses Docker Desktop or similar. Linux uses Docker Engine. Host-mode prerequisites: Node 22, Docker, Git LFS.
- Not a sandbox: with host Docker the container can drive the host's Docker. Keep production secrets out of sessions.
- **Rejected for now:** one shared Postgres with a database per session. Auth and REST still run per database, the `pg_cron` migration only works in one database per server, roles and the JWT secret are server-wide, and `supabase db reset` resets the whole stack.
- **Parked:** Docker Sandboxes (`sbx`). Revisit if unattended sandboxing becomes a need. Concerns: per-sandbox image pulls, young product with breaking changes, SSH-only editor access, Claude Desktop credential leakage into the sandbox, vendor tie-in.

## Build order

1. **Prototype first:** run the slim Supabase stack through the host's Docker from inside a devcontainer and confirm no failing bind mounts. Measure memory per stack.
2. `docs/agents/workflow.md`: the loop, label-to-skill table, human gates, `to-spec` as triage gate, CONTEXT.md as glossary.
3. Issue forms, the footer workflow and the `intake` skill.
4. PR template (on `pr`'s outline), risk labeler, "Review queue" view.
5. Weekly friction collector workflow and the Retro view.
6. Per-session Supabase script, devcontainer, supported setups in the README.
7. Skills install for Claude Code.
8. Git hooks for fast local feedback (CI stays the real gate).
9. In `claude-links`: per-harness buttons, copy-prompt fallback, remembered harness, `retro` mapping.

## Open questions

- Does Codex's link send the prompt automatically today?
- Can Codex and Copilot run `implement-spec`'s subagent steps?
- Which `skills` CLI flag installs into `.claude/skills`?
- Where is the local `claude-links` checkout, or should that work run in the cloud?
