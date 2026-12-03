# Development Workflow

Decided: code on **GitHub** under the owner's personal account ([`ehrenberg/teamtown`](https://github.com/ehrenberg/teamtown)), CI/CD with
**GitHub Actions** (ADR-0013), DCO sign-off. Items marked (proposal) are not yet confirmed.

## Branching & commits

- Trunk-based: short-lived branches off `main` (`feat/knock-on-room`, `fix/path-desync`), merged via PR.
  The owner's own work merges into `main` after every finished task, by fast-forward and without a PR; contributions
  from others go through a PR.
- **Conventional Commits:** `feat(meetings): add knock requests`, `fix(world): …`, `docs(adr): …`.
  The scope is the bounded context or package name.
- Pull requests are squash-merged, so the PR title becomes the commit message.
- **DCO sign-off:** every commit carries `Signed-off-by:` (`git commit -s`), per the
  [Developer Certificate of Origin](https://developercertificate.org/). It is checked in CI _(decided)_.

## Pull requests

- Small and focused (guideline: < 400 changed lines excluding generated files).
- The PR template asks for: what and why, screenshots or GIFs for UI, tests, docs and ADR updates,
  i18n (EN + DE), and a privacy impact check ("does this persist or log personal data?").
- At least one approving review (for contributions from others; the owner's own fast-forward merges have no PR).
  CI must be green.

## Review before a PR

The review instance is local and advisory ([ADR-0037](../architecture/adr/0037-pr-review-with-ponytail.md)):

1. Run `/pr-review` in Claude Code on the finished branch. It runs the CI checks, Ponytail's review and the TeamTown
   rules, and ends with a verdict.
2. Fix the **Must fix** findings, and decide on the rest.
3. Note the verdict in the PR description. The human review follows as usual.

Without Claude Code, go through the rules in section 4 of `.claude/skills/pr-review/SKILL.md` by hand.

**Ponytail** is enabled for this repository in `.claude/settings.json`, pinned to a release, at level `lite`: Claude Code
asks once to trust it. To update it, read what the new release's hooks do, change `ref` and commit that. To opt out,
set `"ponytail@ponytail": false` in your `.claude/settings.local.json`.

## Parallel work with agents

Decided in [ADR-0039](../architecture/adr/0039-parallel-agent-workflow.md). Role agents live in `.claude/agents/`:

| Agent         | Does                                                                          |
| ------------- | ----------------------------------------------------------------------------- |
| `spec-writer` | Drafts a feature spec; every undecided point becomes options + recommendation |
| `server-dev`  | Server work in one bounded context, test-driven, from a decided spec          |
| `web-dev`     | Web client work, EN + DE, tokens, a11y, list mode, from a decided spec        |
| `qa`          | End-to-end, contract and load tests; a11y and i18n audits as reports          |
| `ops`         | Compose, CI, website, backups; outward-facing steps only after the owner's go |
| `reviewer`    | Read-only second review of another agent's branch                             |

1. The lead (your own Claude Code session) splits the work into independent streams and starts one agent per stream,
   each in its own git worktree.
2. An agent finishes by rebasing onto `origin/main`, running `pnpm check` and `/pr-review`, and pushing to `main` as a
   fast-forward. A rejected push means rebase and check again; never force-push.
3. Open product questions go back to the lead, who numbers them, adds them to
   [open-questions.md](../product/open-questions.md) and asks the owner in one batch.
4. Only the lead edits the shared status files: `open-questions.md`, `roadmap.md`, the status line in `CLAUDE.md` and the
   ADR index.
5. Only one agent at a time uses the dev stack (`pnpm stack:up`, `pnpm dev`) and its ports.

## Definition of Done

- [ ] Acceptance criteria of the feature spec met
- [ ] Tests at the appropriate level (see testing strategy); all checks green
- [ ] No boundary violations (architecture tests)
- [ ] UI: keyboard-accessible, both languages, uses design tokens, works in list mode
- [ ] Docs updated (feature spec, glossary, ADR if an architecture decision changed)
- [ ] No personal or presence data persisted or logged
- [ ] `/pr-review` ran, and its Must fix findings are resolved

## CI pipeline (GitHub Actions)

Implemented today (`.github/workflows/`):

| Workflow      | Trigger                                     | Jobs                                                                                                                                                                                                |
| ------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`      | Pull request, push to `main`                | One job: install (pnpm, cached) → DCO sign-off (PRs only) → format → lint → typecheck → architecture → tokens → AsyncAPI → tests (unit and integration with Testcontainers) → build → licence check |
| `website.yml` | Push to `main` touching docs or the website | Build the Astro + Starlight website (landing page + docs) and FTP-deploy it to `teamtown.bastianswelt.de` (ADR-0025); without the FTP secrets it only builds                                        |

Planned (with M6 MVP hardening, not implemented yet):

| Trigger        | Jobs                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Push to `main` | E2E (Playwright) → container images to GHCR → deploy to the showcase VPS (proposal: via SSH action)               |
| Tag `v*`       | Release: container images, Electron builds (Windows, macOS, Linux; unsigned at first, ADR-0025) as GitHub Release |

Until then, E2E tests (`pnpm e2e`) and REST contract tests (`pnpm api:test`) run locally against the dev stack.

## Feature workflow

1. Idea in [brainstorming.md](../product/brainstorming.md) → decision by the product owner
2. Feature spec from [docs/features/_template.md](../features/_template.md) (Claude Code: `/feature-spec`)
3. Implementation following the module layout (Claude Code: `/new-module`, `/realtime-message`)
4. `/pr-review`, then a PR with DoD checklist
