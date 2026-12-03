# ADR-0040: Audit module fed from outbox events

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** Product owner

## Context

M4c adds the audit log (MVP scope A5, ADR-0036). Administrative changes happen in several modules (Access, Messaging,
later World and guest links). Modules must not touch each other's tables, and an entry must not be lost when a change
commits but the process crashes. Access has no domain events or outbox yet; Messaging publishes through the
transactional outbox (ADR-0018). Presence data is never audited (ADR-0012).

## Decision

- We add an **Audit** bounded context with its own append-only table. It subscribes to the domain events that other
  modules publish through their transactional outbox and turns the administrative ones into audit entries.
- **Access gets an outbox** and publishes events for its changes (roles, Owners, custom roles, groups). Events that
  feed the audit log carry an `actorId`.
- Entries store IDs only; names are resolved when reading (P-59).
- Append-only is enforced in the application: there is no use case to change or delete an entry, except the purge
  after the retention period (P-61).

## Alternatives considered

| Option                                  | Why not                                                            |
| --------------------------------------- | ------------------------------------------------------------------ |
| Use cases call an Audit `record()` port | An entry can be lost on a crash, and every module depends on Audit |
| Each module keeps its own audit table   | Breaks the rule that modules never touch each other's tables       |
| Database trigger or hash chain          | Self-hosting operators own the database either way                 |

## Consequences

- Positive: a committed change keeps its entry; modules stay unaware of Audit.
- Negative: entries appear with the outbox's delay, and every audited module needs an outbox and an `actorId` on its
  events (Messaging's `ChannelChanged` and `MessageDeleted` lack it today).
- Follow-ups: M4b-3, M4d and M5 publish their own administrative events the same way.
