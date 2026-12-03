# Feature: Audit log

- **Status:** Draft (four follow-up questions open, see the end)
- **Brainstorming ID:** A5 Audit log
- **Bounded context(s):** Audit (new), Access, Messaging; later World (M4b-3, M5) and guest links (M4d); web client
- **Milestone:** M4c (ADR-0036)

## Problem / user value

As an Owner or Admin, I want to see who changed which rights and settings, and when, so that I can answer "why does Ben
hold this?" and "who removed that?" and show the works council that administration is traceable, without TeamTown
becoming a tool that watches people.

## Behaviour

Decided (P-54 to P-65 in the [decision log](../product/open-questions.md), and
[ADR-0040](../architecture/adr/0040-audit-module-from-outbox-events.md)):

1. **Admin actions are logged, user movements are not** (A5 in [brainstorming](../product/brainstorming.md),
   [mvp-scope.md](../product/mvp-scope.md)). Presence data is never persisted or logged
   ([ADR-0012](../architecture/adr/0012-presence-privacy-no-history.md)). The log comes before guest links so that
   inviting guests is audited from the start ([ADR-0036](../architecture/adr/0036-govern-milestone-rules.md)).
2. **The rule (P-55):** only actions that need an administrative permission are audited: `town.*`, `*.manage`,
   `room.policy.manage`, `message.delete.any`, `desk.assign`. Never audited: door switches and knocks by people in a
   room (`room.lock`, `room.admit`), calls, meeting logs, sign-ins, and anything a person does to their own things.
3. **What M4c audits (P-54):** Access changes and channel administration done to others.
   - _Access:_ assigning and taking back a role (including Owner), the first Owner, creating, changing and deleting a
     custom role, creating, renaming and deleting a group, adding and removing a group member.
   - _Messaging:_ renaming, archiving and unarchiving a channel, inviting people into a private channel, and deleting
     someone else's message (`message.delete.any`). Adding people to a public channel or a DM needs no administrative
     permission (ADR-0034), so it is not audited (P-55). Removing others from a channel doesn't exist yet; it is
     audited once it does. Room walls renamed or archived by World are not Messaging actions.
   - _Later:_ M4b-3 (room and channel policies), M4d (guest links) and M5 (office editor) add their own events.
4. **An entry** records one change: when, who did it (a person, or "TeamTown" for the first Owner), what was done (an
   action type such as `role.assigned`), and what it was done to (person, group, role, scope, channel, message). It
   stores **IDs only**; names are looked up when reading (P-59). It never records where anyone was, who met whom, or
   any content.
5. **Readers see who did it (P-58):** actor and subjects by name. Private channels appear as "a private channel",
   without their name, and no entry shows message text ([ADR-0026](../architecture/adr/0026-admin-access-and-meeting-logs.md)).
   A person who no longer exists shows as "Former member" / "Ehemaliges Mitglied".
6. **Reading needs `town.audit.read` (P-57)**, held by Owner and Admin and by any custom role that includes it
   ([access-custom-roles.md](access-custom-roles.md)). Reading is not audited (P-64).
7. **The list (P-63)** is a tab "Audit log" in Administration: newest first, paged with "Load more", filterable by
   action type and by person (actor or subject). Each entry reads as a sentence: "Ada made Ben Room Host of Kitchen ·
   3 Dec, 14:05".
8. **CSV export (P-62):** "Download CSV" exports the entries that match the current filter. Details below.
9. **Append-only in the application (P-61):** there is no use case to change or delete an entry; only the purge
   removes entries.
10. **Retention (P-56):** configurable by the Owner, default 365 days. A daily job deletes older entries, like
    `PurgeExpiredMeetingLogs` (ADR-0027). Where the setting lives is Q1.
11. **The log starts empty (P-65):** nothing from before M4c is backfilled.

Proposal:

- Deleting a group or custom role writes one entry; the assignments it removes don't get entries of their own.
- The daily purge writes no entry (it would add one line a day and say nothing new).

### CSV export (P-62)

Proposal unless marked:

- **Permission:** `town.audit.read`, the same as the list (P-57). Exporting is reading and is not audited (P-64; Q4
  asks whether that holds for exports).
- **Scope:** every entry matching the current action and person filter, not only the loaded pages, newest first.
- **Built in the client:** the web client pages through `GET /api/audit/entries` and writes the file. It already has
  the names and the translated sentences, so the server needs no i18n and no name lookup. File name
  `teamtown-audit-YYYY-MM-DD.csv`.
- **Columns**, headers in the reader's UI language:

  | EN            | DE             | Content                                                                          |
  | ------------- | -------------- | -------------------------------------------------------------------------------- |
  | `Time`        | `Zeitpunkt`    | ISO 8601 in the reader's time zone with offset, e.g. `2026-12-03T14:05:00+01:00` |
  | `Actor`       | `Wer`          | Display name, "TeamTown" or "Former member" / "Ehemaliges Mitglied"              |
  | `Action`      | `Aktion`       | The stable action type, e.g. `role.assigned`, untranslated                       |
  | `Description` | `Beschreibung` | The sentence shown in the list, in the reader's language                         |

- **Leavers:** as in the list, "Former member" / "Ehemaliges Mitglied". No IDs in the file, so it carries nothing the
  list doesn't show.
- **Private channels:** "a private channel" / "einem privaten Channel", never the name (ADR-0026). No message text.
- **Encoding:** UTF-8 with a byte-order mark, quoted per RFC 4180; cells starting with `=`, `+`, `-` or `@` get a
  leading `'` so spreadsheets don't run them as formulas. The delimiter is Q3.

## Acceptance criteria

- [ ] Given Ada, an Admin, when she makes Ben Room Host of Kitchen, then the log shows one entry with Ada, Ben, Room
      Host, Kitchen and the time.
- [ ] Given each Access change listed in Behaviour 3, then exactly one entry with the right action type is written.
- [ ] Given the first person signs in and becomes Owner, then the entry's actor is "TeamTown".
- [ ] Given a moderator renames, archives or unarchives a channel, or invites someone into a private channel, then one
      entry is written; given a member adds someone to a public channel, then none is.
- [ ] Given a moderator deletes someone else's message in a private channel, then the entry shows neither the message
      text nor the channel's name; given an author deletes their own message, then no entry is written.
- [ ] Given the server crashes after a role change was committed, then the entry appears after the restart, and only
      once.
- [ ] Given someone walks into a room, switches a door, knocks, joins a call, starts a meeting log or signs in, then no
      entry is written (P-55).
- [ ] Given Ben's account no longer exists, then entries about him show "Former member" in the list and in the CSV.
- [ ] Given a Member, when they call `GET /api/audit/entries`, then it answers `403`, and the tab and the
      Administration entry are not shown.
- [ ] Given a custom role with only `town.audit.read`, then its holder sees Administration with only the "Audit log"
      tab.
- [ ] Given the filter "person: Ben", when Ada downloads the CSV, then it holds every matching entry (across all
      pages) with the four columns, headers in her language, and nothing else.
- [ ] Given an entry older than the retention period, then it is gone after the next daily purge; given a younger one,
      then it stays.
- [ ] Given an empty log, then the tab explains what is and isn't recorded.
- [ ] Opening the log or downloading the CSV writes no entry (P-64).
- [ ] Non-spatial path: the log lives only in Administration, reachable from the top bar and the command palette; there
      is no world part.
- [ ] Accessibility: a table with column headers, filters as labelled controls, "Load more" and "Download CSV" by
      keyboard, entries readable as text.
- [ ] i18n: every action sentence, the CSV headers and all strings exist in English and German, using German **du**.

## Permissions

`town.audit.read` (already in the catalogue, P-57) for reading the list and exporting. No permission writes entries;
only the Audit module does. Administration opens for whoever holds `town.roles.manage` or `town.audit.read`, and each
tab shows only with its permission (proposal). The retention setting's permission is part of Q1.

## Domain changes

Decided in ADR-0040; the shapes are a proposal:

- **New module `audit`** with the append-only `AuditEntry`: `entryId` (the source event's ID, for idempotence),
  `occurredAt`, `actor` (`{ kind: 'person', id }` or `{ kind: 'system' }`), `action`, `subjects` (typed references:
  person, group, role, scope, channel, message), `details` (small JSON, never content or names, see Q2). The module
  has no Presence import (arch rule).
- **Delivery:** Audit subscribes to the Access and Messaging outboxes (ADR-0018). Today's relay deletes a row when it
  dispatches it ("at most once"); for Audit an entry must survive a crash (ADR-0040), so the Audit listener writes the
  entry before the row is deleted, and the insert ignores an `entryId` it already has. Each event needs a stable ID
  for that (proposal: outbox schema + `seq`).
- **Access** gets its own outbox and records: `RoleAssigned`, `RoleRevoked`, `FirstOwnerClaimed`, `RoleCreated`,
  `RoleChanged`, `RoleDeleted`, `GroupCreated`, `GroupRenamed`, `GroupDeleted`, `GroupMemberAdded`,
  `GroupMemberRemoved`. Each carries `actorId` (none for `FirstOwnerClaimed`). These are the events
  [access-administration.md](access-administration.md) deferred to M4c; `CachedAccessPolicy` may listen to them too.
- **Messaging** records, with `actorId`: `ChannelRenamed`, `ChannelArchived`, `ChannelUnarchived`,
  `ChannelMembersInvited` (private channels only), and `MessageDeleted` gains `actorId` and `authorId` (audited when
  they differ). `ChannelChanged` stays for realtime.
- **Purge:** `PurgeExpiredAuditEntries` runs daily and deletes entries older than the retention period.

## API & realtime contracts

Proposal, in `packages/contracts/src/audit/`:

- `GET /api/audit/entries?cursor&limit&action&personId` → `{ entries: AuditEntry[], nextCursor }`, newest first, behind
  `town.audit.read`. `personId` matches actor or subject. `limit` defaults to 50, at most 200. Names come from
  `/api/people`, `/api/floors`, `/api/channels/browse` and the role and group lists, as in Administration; the server
  sends a private channel as `{ kind: 'channel', private: true }`, without its ID.
- `GET /api/access/me` gains `canReadAudit`.
- Error codes: `not-allowed` (403), `invalid-filter` (400).
- The retention setting's endpoint follows Q1.

No realtime messages: the list loads when opened.

## Privacy impact

- **Stored:** who changed which right or setting, about whom, and when, as IDs. Personal data about actor and subject,
  but organisational, not presence. Kept for the retention period (P-56) and listed on the privacy transparency page
  ([privacy-page.md](privacy-page.md), M6).
- **Never stored:** positions, paths, room entries, door switches, knocks, calls, meeting logs, who-met-whom
  (ADR-0012), message text, private channel names (ADR-0026), sign-ins, or who read or exported the log (P-55, P-64).
- **Logged:** the server log (ADR-0030) keeps only the usual request line; entries are not written to Loki.
- **Leavers:** with IDs only (P-59), a removed person shows as "Former member" and nothing needs anonymising (A8).
- **Export:** the CSV is a copy of personal data on the reader's machine; it holds only what the list shows.

## UI / design

A fourth tab "Audit log" in Administration (`AuditLogTable` in the [design system](../design/design-system.md)): a
table with time, actor and the action as a sentence; the action-type and person filters and "Download CSV" above it;
"Load more" below. The empty state says what is and isn't recorded ("We note who changed rights and settings. We
never note where anyone was." / "Wir notieren, wer Rechte und Einstellungen geändert hat. Wo jemand war, notieren wir
nie."). No world representation.

## Dependencies

- **M4b-3 room and channel policies** ([access-policies.md](access-policies.md)): publishes its policy events with
  `actorId` through an outbox; they join the log when M4b-3 lands.
- **M4d guest links** adds its own events (link created, revoked, used).

## Open questions

Raised by the decisions above. Numbered locally; the lead assigns `P-NN`.

**Q1. Where does the retention setting live, and who may change it? (from P-56)**

- A) In Administration, Owners only (`town.owners.manage`), 30–3650 days, and changing it is audited. Matches "the
  Owner configures"; an Admin can't shorten the log about themselves. Needs a small town-settings store.
- B) As A, but with `town.manage` (Owner and Admin). One fewer special case; an Admin could shorten the log.
- C) A server setting `AUDIT_RETENTION_DAYS`, like `MEETING_LOG_RETENTION_DAYS`. Smallest; the operator, not the Owner
  in the app, decides.
- _Recommendation:_ **A**.

**Q2. May entries keep the names of non-person things? (from P-59)**

"IDs only" makes "Ada renamed a group to …" and "Ada deleted the role (deleted)" unreadable, since a deleted or
renamed group, role or channel can't be looked up as it was.

- A) IDs only, strictly. Deleted things show as "a deleted group/role/channel", renames show only the current name.
- B) Store old and new names of groups, roles and public channels in `details`; never person names, never private
  channel names. Readable history; these names are not personal data.
- _Recommendation:_ **B**.

**Q3. Which CSV delimiter? (from P-62)**

- A) Always comma (RFC 4180). Standard; German Excel puts everything into one column unless imported.
- B) By the reader's language: comma in English, semicolon in German. Opens directly in both Excel variants.
- C) Always semicolon. Works in German Excel; unusual elsewhere.
- _Recommendation:_ **B**.

**Q4. Is downloading the CSV audited? (from P-62 and P-64)**

- A) No, it is reading (P-64). Consistent; nobody sees who exported.
- B) Yes, one entry "Ada exported the audit log". A copy of personal data leaves TeamTown, so works councils may want
  to know; it tracks admins a little.
- _Recommendation:_ **A**.
