# Feature: Audit log

- **Status:** Draft
- **Brainstorming ID:** A5 Audit log
- **Bounded context(s):** Audit (new), Access, Messaging; later World (M4b-3, M5) and guest links (M4d); web client
- **Milestone:** M4c (ADR-0036)

## Problem / user value

As an Owner or Admin, I want to see who changed which rights and settings, and when, so that I can answer "why does Ben
hold this?" and "who removed that?" and show the works council that administration is traceable, without TeamTown
becoming a tool that watches people.

## Behaviour

Decided:

- **Admin actions are logged, user movements are not** (A5 in [brainstorming](../product/brainstorming.md), MVP scope
  in [mvp-scope.md](../product/mvp-scope.md)). Presence data is never persisted or logged
  ([ADR-0012](../architecture/adr/0012-presence-privacy-no-history.md)).
- **It comes before guest links** so that inviting guests is audited from the start
  ([ADR-0036](../architecture/adr/0036-govern-milestone-rules.md)).
- **Reading needs `town.audit.read`** ([permissions.md](../architecture/permissions.md) §2), which Owner and Admin
  hold; custom roles may include it ([access-custom-roles.md](access-custom-roles.md)).
- **Admins don't read private content** ([ADR-0026](../architecture/adr/0026-admin-access-and-meeting-logs.md)): no
  entry carries message text, and private channels appear without their name, as in Administration.
- **Audit is its own context** with an append-only log in PostgreSQL that World, Access and Messaging feed with their
  admin events ([domain-model.md](../architecture/domain-model.md) §2–3; a first design, so how is Q7).

Proposal (depends on the open questions below):

1. **An audit entry** records one administrative change: when it happened, who did it (a person, or "TeamTown" for
   automatic changes such as the first Owner or a retention purge), what was done (an action type such as
   `role.assigned`), and what it was done to (person, group, role, scope). It never records where anyone was, who met
   whom, or any content.
2. **Audited actions** are those that need an administrative permission (Q1, Q2). The first set comes from Access:
   assigning and taking back roles (including Owner), the first Owner, creating, changing and deleting custom roles,
   creating, renaming and deleting groups, and adding and removing group members.
3. **Policy changes** from M4b-3 (room and channel policies, host-led rooms) are audited once they exist. That spec is
   being written in parallel; this spec only needs them to publish a domain event with the actor. Guest links (M4d)
   and the office editor (M5) do the same.
4. **The list** is a tab "Audit log" in Administration (Q10): newest first, paged, filterable by action type and by
   person. Each entry reads as a sentence: "Ada made Ben Room Host of Kitchen · 3 Dec, 14:05".
5. **Entries can't be changed or deleted** by anyone in the app. Only the retention rule removes them (Q3, Q8).
6. **Nothing is backfilled**: the log starts empty when M4c is installed (Q12).

## Acceptance criteria

- [ ] Given Ada, an Admin, when she makes Ben Room Host of a room, then the audit log shows one entry with Ada as actor, Ben,
      Room Host and the room, and the time.
- [ ] Given the server crashes after a role change was committed, then the entry still appears after the restart, and
      only once.
- [ ] Given a moderator deletes someone's message in a private channel (if Q1 includes it), then the entry shows
      neither the message text nor the channel's name.
- [ ] Given a Member, when they call the audit API, then it answers `403`, and the tab is not shown.
- [ ] Given someone walks into a room, switches a door, knocks, joins a call or signs in, then no audit entry is
      written (Q2).
- [ ] Given an entry older than the retention period (Q3), then it is gone after the next purge.
- [ ] Non-spatial path: the log lives only in Administration and is reachable from the top bar and the command palette;
      there is no world part.
- [ ] Accessibility: a table with column headers, filters as labelled controls, paging by keyboard, entries readable as
      text.
- [ ] i18n: every action type and all strings exist in English and German, using German **du**.

## Permissions

`town.audit.read` (already in the catalogue) for reading. No permission writes entries; only the system does. Whether
this stays with Owner and Admin is Q4.

## Domain changes

Proposal, subject to Q7:

- **New module `audit`** with the aggregate-less, append-only `AuditEntry`: `entryId` (the source event's ID, for
  idempotence), `occurredAt`, `actor` (`{ kind: 'person', id }` or `{ kind: 'system' }`), `action`, `subjects` (typed
  references: person, group, role, scope), `details` (small JSON, never content). No presence data; the arch rules
  forbid the module from importing Presence.
- **Access** records domain events and gets an outbox table of its own (ADR-0018), as Messaging and World have:
  `RoleAssigned`, `RoleRevoked`, `RoleCreated`, `RoleChanged`, `RoleDeleted`, `GroupCreated`, `GroupRenamed`,
  `GroupDeleted`, `GroupMemberAdded`, `GroupMemberRemoved`, `FirstOwnerClaimed`. Each carries its `actorId`. These are
  the events [access-administration.md](access-administration.md) deferred to M4c.
- **Messaging** events used for the log (if Q1 includes them) gain an `actorId`; today `ChannelChanged` and
  `MessageDeleted` don't carry one.
- **World** `RoomPolicyChanged` (M4b-3) carries an `actorId`.
- A scheduled purge deletes entries past retention, like `PurgeExpiredMeetingLogs` (ADR-0027).

## API & realtime contracts

Proposal, in `packages/contracts/src/audit/`, behind `town.audit.read`:

- `GET /api/audit/entries?cursor&action&personId` → `{ entries: AuditEntry[], nextCursor }`, newest first. `personId`
  matches actor or subject. Names are resolved by the client from `/api/people` and friends, as in Administration.
- Error codes: `not-allowed` (403).
- `GET /api/access/me` gains `canReadAudit`.

No realtime messages: the list loads when opened.

## Privacy impact

- **Stored:** who changed which right or setting, about whom, and when. This is personal data about the actor and the
  subject, but organisational, not presence. It needs a retention period (Q3) and a place on the privacy transparency
  page (P4, M6).
- **Never stored:** positions, paths, room entries, door switches by people inside a room, knocks, calls, meeting logs
  or who-met-whom (ADR-0012), message text or private channel names (ADR-0026), sign-ins (Q2).
- **Logged:** the server log (ADR-0030) keeps only the usual request line; entries are not written to Loki.
- **Leavers:** with IDs only (Q6), a removed person shows as "Former member" and nothing else needs anonymising (A8).

## UI / design

A fourth tab "Audit log" in Administration (`AuditLogTable` in the [design system](../design/design-system.md)): a
table with time, actor, action as a sentence, filters above it, "Load more" below. An empty state explains what is and
isn't recorded ("We note who changed rights and settings. We never note where anyone was."). No world representation.

## Dependencies

- **M4b-3 room and channel policies** (specced in parallel): must publish `RoomPolicyChanged` and the channel policy
  equivalent with `actorId`, so M4c can audit them. If M4c ships first, those events join when M4b-3 lands.
- **M4d guest links** adds its own events (link created, revoked, used) to this log.

## Open questions

Numbered locally; the lead assigns `P-NN`.

**Q1. Which actions does M4c audit?**

- A) Access only (roles, Owners, custom roles, groups). Smallest; leaves moderation untraceable.
- B) A + channel administration done to others: rename, archive, member changes by someone else, deleting someone
  else's message (`message.delete.any`). Covers the "who removed that?" case; needs `actorId` on Messaging events.
- C) B + world: rooms created, renamed, deleted, policies (M4b-3), floor plan published (M5), meeting-log retention
  setting. Most complete; much of it arrives in later slices anyway.
- _Recommendation:_ **B** now, and every later slice (M4b-3, M4d, M5) adds its own events, so C grows naturally.

**Q2. What is deliberately never audited?**

- A) Only actions that need an administrative permission (`town.*`, `*.manage`, `room.policy.manage`,
  `message.delete.any`, `desk.assign`). Door switches and knocks by people in a room (`room.lock`, `room.admit`), calls,
  meeting logs and sign-ins are out.
- B) A + door mode changes. Traceable doors, but it records who was in a room when, which ADR-0012 forbids.
- C) A + sign-ins. Common in security logs, but it is attendance tracking; Keycloak already keeps login events for the
  operator if wanted.
- _Recommendation:_ **A**, written into the spec as a rule.

**Q3. How long are entries kept?**

- A) Forever. Simplest and complete; conflicts with data minimisation.
- B) Configurable by the Owner, default 365 days, purged daily like meeting logs (ADR-0027). Matches existing practice;
  one more setting.
- C) Fixed 365 days. No setting; some organisations need longer or shorter.
- _Recommendation:_ **B**.

**Q4. Who may read the log?**

- A) `town.audit.read` as catalogued: Owner and Admin, plus anyone with a custom role holding it. No change.
- B) Owners only. Admins can't see what other Admins did to them; changes ADR-0038's "Admin holds everything but
  `town.owners.manage`".
- _Recommendation:_ **A**.

**Q5. Do readers see who did it?**

- A) Yes, actor and subject by name (private channels stay nameless). Useful for accountability; works councils usually
  require it.
- B) Actor pseudonymised for Admins, named for Owners. Less exposure, but "who removed that?" gets no answer.
- _Recommendation:_ **A**.

**Q6. Are names stored in the entry or looked up?**

- A) IDs only, names resolved when reading. A leaver shows as "Former member"; nothing to anonymise later (A8).
- B) A copy of the names at the time. Readable after someone left or was renamed, but copies personal data.
- _Recommendation:_ **A**.

**Q7. How do entries get into the log?**

- A) A new Audit module consumes domain events from each module's outbox (ADR-0018); Access gets an outbox. One entry
  per committed change, even after a crash; follows the domain model's context map.
- B) Use cases call an Audit `record()` port synchronously. Simple, but a second write outside the source transaction
  can be lost, and modules depend on Audit.
- C) Each module keeps its own audit table, and Audit only reads them. Breaks "never touch another module's tables".
- _Recommendation:_ **A**. If chosen, it may merit an ADR (new module, Access outbox).

**Q8. How strictly is "append-only" enforced?**

- A) In the application: no update or delete use case, only the purge. Enough against mistakes; an operator with
  database access can still change rows.
- B) A + a database trigger that refuses `UPDATE` and allows `DELETE` only for the purge. Little effort, stops
  accidental edits.
- C) A hash chain over entries. Detects tampering; more code, and the purge must re-anchor the chain.
- _Recommendation:_ **A**; self-hosted operators own the database either way.

**Q9. Can the log be exported?**

- A) Not in M4c; the REST API is the machine path. Revisit with data export (A8).
- B) CSV download of the current filter. Handy for works councils; small effort, one more personal-data export.
- _Recommendation:_ **A**.

**Q10. Where is the list, and how can it be filtered?**

- A) A tab in Administration, newest first, filters by action type and person. Fits ADR-0038's view; small.
- B) As A, plus a date range and a scope filter (room, channel). Easier in large towns; more UI.
- C) A separate view. Duplicates Administration's frame.
- _Recommendation:_ **A**, with B's filters when a town asks for them.

**Q11. Is reading the log itself audited?**

- A) No. Reading changes nothing, and logging it would track admins' activity.
- B) Yes, one entry per opening. Shows who looked; adds noise.
- _Recommendation:_ **A**.

**Q12. What about changes made before M4c?**

- A) Start empty. Honest and simple; existing assignments have no history.
- B) Write one "existed when the log started" entry per assignment. A baseline, but with a made-up actor and time.
- _Recommendation:_ **A**.
