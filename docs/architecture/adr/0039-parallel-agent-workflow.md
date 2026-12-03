# ADR-0039: Parallel work with role agents

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** Product owner

## Context

Most of TeamTown is written with Claude Code, one task at a time. Several streams are independent of each other
(M4b-3 and M4c specs, the M5 office editor, parts of M6), so working on them one after another wastes time. Parallel
agents need clear roles, must not step on each other's files, must keep `main` green (CLAUDE.md), and must never decide
product questions themselves (golden rule 1).

## Decision

- We define **role agents** as project files in `.claude/agents/`, checked in so contributors can use them too:
  `spec-writer`, `server-dev`, `web-dev`, `reviewer`, `qa` and `ops`.
- A **lead** session (the person's own Claude Code session) splits work into streams, starts the agents and is the only
  one talking to the product owner.
- Every agent that writes works in **a git worktree of its own** on a short-lived branch (Claude Code:
  `isolation: worktree`).
- Agents **merge themselves**: rebase onto `origin/main`, run `pnpm check`, run `/pr-review` and fix its Must fix
  findings, then push the branch to `main` as a fast-forward (`git push origin HEAD:main`). If the push is rejected, they
  rebase and check again. They never force-push.
- **Product questions are bundled.** An agent that hits an open question stops that part, writes the question with
  options and a recommendation into its result (specs: their own "Open questions" section) and reports back. The lead
  numbers them (`P-NN`), adds them to `docs/product/open-questions.md` and asks the owner in one batch.
- **Shared status files have one writer:** only the lead edits `docs/product/open-questions.md`,
  `docs/product/roadmap.md`, the status line in `CLAUDE.md` and the ADR index, so parallel branches don't collide.

## Alternatives considered

| Option                             | Why not                                                              |
| ---------------------------------- | -------------------------------------------------------------------- |
| Agents only in `~/.claude/agents`  | Contributors wouldn't share the roles, and they wouldn't be reviewed |
| No fixed agents, ad-hoc prompts    | Rules would be restated, and forgotten, for every task               |
| The lead merges every branch       | Safer for `main`, but the lead becomes the bottleneck                |
| A GitHub pull request per stream   | More overhead than the owner's fast-forward workflow needs           |
| Each question to the owner at once | Constant interruptions, and related questions get answered apart     |

## Consequences

- Positive: independent streams run at the same time, with the project rules written down once per role.
- Negative: two agents can push to `main` close together; the rebase-and-recheck rule keeps it a fast-forward, but a
  green branch can still meet a semantic conflict, and CI on `main` is the last guard.
- Negative: every worktree needs its own `pnpm install`, and agents running tests in parallel share the machine
  (Testcontainers, ports of `pnpm dev`): `qa` runs end-to-end tests only when no other agent uses the dev stack.
- Follow-ups: the workflow is described in `docs/engineering/workflow.md`.
