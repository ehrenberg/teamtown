# Feature: Privacy page ("What TeamTown stores about you")

- **Status:** Draft
- **Brainstorming ID:** P4 Do-not-track promise
- **Bounded context(s):** none on the server in the proposed form (web client and website content); People and
  Meetings only if Q8 option B is chosen
- **Milestone:** M6 MVP hardening (privacy page), pulled forward

## Problem / user value

As a person working in TeamTown, I want to read in plain words what TeamTown stores about me and what it never
stores, so that I can trust that the office is not a surveillance tool. As a works council or data protection officer,
I want one exact list of the stored data, so that I can assess the instance. As an operator, I want to know which
privacy information I still have to provide myself.

Decided basis: the MVP includes the "privacy transparency page (P4)" ([mvp-scope.md](../product/mvp-scope.md)); the
roadmap lists "privacy page" under M6 ([roadmap.md](../product/roadmap.md)); principle 5 of
[privacy-and-security.md](../architecture/privacy-and-security.md) says: "An in-app page 'What TeamTown stores about
you' lists exactly what is persisted."

## Two different texts

This spec separates two things that are easy to mix up:

| Text                                                    | Written by                                 | Content                                                                                                                            | Status                                                                                  |
| ------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **(a) Privacy statement** of the product                | The TeamTown project                       | Facts about the software: what it stores, for how long, what it never stores, no telemetry. The same for every instance.           | In scope of this spec; the in-app page is decided (P4), its exact form is a proposal    |
| **(b) Privacy notice** of an instance (GDPR Art. 13/14) | The operator (controller) of each instance | Controller, contact, purposes, legal bases, recipients, hosting, retention of the operator's own systems, rights of data subjects. | Not product text. TeamTown can only link to it; everything about it is an open question |

The privacy statement is **not** a GDPR privacy notice and must say so. Whether TeamTown's facts are enough for an
operator's notice, and which legal basis applies, is for the operator and their lawyer or data protection officer to
decide, not for this project. The showcase instance at `demo.teamtown.bastianswelt.de` is one such instance; its
operator is the product owner. The website already links the owner's legal pages (N-08,
[`apps/website/src/legal.ts`](../../apps/website/src/legal.ts)).

## Data inventory (facts, as of 2026-12-03)

This is what the server and clients store today, read from the MikroORM migrations and code. The page's content
(a) is built from this list; it must be updated when a migration adds personal data (see acceptance criteria).

### Stored in PostgreSQL

| Category                      | What is stored                                                                                                                         | Retention today                                                                                                               | Source                                                                                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Person profile                | ID, OIDC subject, display name (synced from the sign-in), avatar colour, created/updated time                                          | No deletion yet; leaver deletion and export are planned, not built (privacy-and-security.md §2)                               | [`people-initial.migration.ts`](../../apps/server/src/modules/people/infrastructure/persistence/migrations/people-initial.migration.ts), [`resolve-person.ts`](../../apps/server/src/modules/people/application/resolve-person.ts)                                                         |
| Channels and DMs              | Kind, name, creator, archive time, created time; DMs are keyed by the pair of people                                                   | Until deleted; no retention policy yet (A8 planned)                                                                           | [`messaging-initial.migration.ts`](../../apps/server/src/modules/messaging/infrastructure/persistence/migrations/messaging-initial.migration.ts)                                                                                                                                           |
| Memberships and read markers  | Who is in which channel, joined time, the last message read and its time                                                               | As long as the membership                                                                                                     | same file, table `membership`                                                                                                                                                                                                                                                              |
| Messages                      | Author, body, posted/edited time, thread link, mentions, pin flag, full-text search vector; edits overwrite the body (no edit history) | Until deleted. A deleted message keeps a tombstone (ID, author, times) with body, mentions, reactions and attachments removed | same file; [`messaging-threads.migration.ts`](../../apps/server/src/modules/messaging/infrastructure/persistence/migrations/messaging-threads.migration.ts), [`message.ts`](../../apps/server/src/modules/messaging/domain/message.ts) `delete`                                            |
| Reactions                     | Emoji, person, time                                                                                                                    | Until removed or the message is deleted                                                                                       | `messaging-threads.migration.ts`, table `reaction`                                                                                                                                                                                                                                         |
| Followed threads              | Who follows which thread, and their read marker in it                                                                                  | As long as the thread exists                                                                                                  | `messaging-threads.migration.ts`, table `thread_follow`                                                                                                                                                                                                                                    |
| Attachments                   | File name, type, size, preview kind per message                                                                                        | Deleted immediately with the message (P-21)                                                                                   | [`messaging-files.migration.ts`](../../apps/server/src/modules/messaging/infrastructure/persistence/migrations/messaging-files.migration.ts)                                                                                                                                               |
| Uploads                       | Uploader, file name, type, size, storage key, status, created and expiry time                                                          | Unclaimed uploads are purged after 24 hours (P-22)                                                                            | [`files-initial.migration.ts`](../../apps/server/src/modules/files/infrastructure/persistence/migrations/files-initial.migration.ts), [`purge-expired-uploads.ts`](../../apps/server/src/modules/files/application/purge-expired-uploads.ts)                                               |
| Logged meetings (opt-in only) | Room, title, host, consents (person + time), start and end                                                                             | Deleted by a daily job after `MEETING_LOG_RETENTION_DAYS` (default 90, ADR-0027); hosts can delete earlier                    | [`meetings-initial.migration.ts`](../../apps/server/src/modules/meetings/infrastructure/persistence/migrations/meetings-initial.migration.ts), [`app-config.ts`](../../apps/server/src/platform/config/app-config.ts)                                                                      |
| Roles, groups, custom roles   | Role assignments (person or group, role, scope), groups and their members, custom role definitions, who claimed first Owner and when   | Until changed by an admin                                                                                                     | [`access-initial.migration.ts`](../../apps/server/src/modules/access/infrastructure/persistence/migrations/access-initial.migration.ts), [`access-custom-roles.migration.ts`](../../apps/server/src/modules/access/infrastructure/persistence/migrations/access-custom-roles.migration.ts) |
| Floor plans                   | Floors, rooms, doors, furniture (no personal data)                                                                                     | Until changed                                                                                                                 | [`world-initial.migration.ts`](../../apps/server/src/modules/world/infrastructure/persistence/migrations/world-initial.migration.ts)                                                                                                                                                       |
| Outbox                        | Domain events (can contain a message body) between commit and dispatch                                                                 | Deleted as soon as dispatched, normally within seconds                                                                        | [`outbox.ts`](../../apps/server/src/platform/outbox/outbox.ts)                                                                                                                                                                                                                             |

### Stored outside PostgreSQL

| Category           | What                                                                                                                                     | Retention                                                        | Source                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| File bytes         | Uploaded files on the `files` volume (S3 optional, ADR-0017)                                                                             | Like uploads and attachments above                               | [`local-file-storage.adapter.ts`](../../apps/server/src/modules/files/infrastructure/local-file-storage.adapter.ts)                |
| Malware scan       | File bytes are streamed to ClamAV once at upload; no scan history is kept                                                                | Transient                                                        | ADR-0035, [`clamav-scanner.adapter.ts`](../../apps/server/src/modules/files/infrastructure/clamav-scanner.adapter.ts)              |
| Server logs        | JSON logs: request ID, method, path without query (paths can contain resource IDs), status, duration; tokens and auth headers redacted   | Showcase: 7 days in Loki (N-04); elsewhere the operator's choice | ADR-0030, [`logging.module.ts`](../../apps/server/src/platform/logging/logging.module.ts)                                          |
| Traces and metrics | Spans per route and realtime command, instance-wide counters; client address, user agent, positions and message content are filtered out | Showcase: traces 7 days, metrics 30 days (N-04)                  | ADR-0030, [`telemetry-privacy.ts`](../../apps/server/src/platform/telemetry/telemetry-privacy.ts)                                  |
| Sign-in account    | Keycloak holds username, email, name, credentials and sessions. TeamTown itself stores no password                                       | Keycloak's and the operator's settings                           | ADR-0010, [`realm-teamtown.json`](../../docker/keycloak/realm-teamtown.json)                                                       |
| Browser storage    | OIDC session in `sessionStorage` (gone when the tab closes); the microphone default in `localStorage`                                    | Session / until cleared                                          | [`oidc-auth-client.ts`](../../apps/web/src/auth/oidc-auth-client.ts), [`media-store.ts`](../../apps/web/src/stores/media-store.ts) |
| Backups            | Must cover PostgreSQL and the `files` volume; not built yet (M6)                                                                         | Not decided                                                      | [deployment.md](../architecture/deployment.md)                                                                                     |

### Never stored (decided)

- Positions, paths, room entries, who met whom, conversations, status and visibility: memory only, never persisted,
  logged or exported; the Presence module has no persistence adapter (ADR-0012).
- No attendance or movement analytics per person (ADR-0012, privacy-and-security.md §1).
- No call audio, video or screen content: calls are not recorded; only a logged meeting stores metadata, after consent
  (ADR-0026, ADR-0027).
- No telemetry to the project or third parties, not even opt-in (ADR-0024).
- Admins can't read private content; no role grants it and there is no break-glass (ADR-0026).
- No knock history: knocks expire in memory
  ([`expire-knocks.ts`](../../apps/server/src/modules/meetings/application/expire-knocks.ts)).

## Behaviour

All of this is a **proposal** unless linked to a decision.

- An in-app page "What TeamTown stores about you" (decided by P4) shows the privacy statement (a): three short
  sections "What is stored", "What is never stored" and "Your instance", in plain words built from the inventory
  above. No legal language.
- "Your instance" says who runs the instance and links the operator's privacy notice (b) if one is configured
  (Q2). Without one, it says that the operator provides it and shows nothing invented.
- Values that differ per instance (meeting-log retention, whether uploads are scanned, log retention) are shown
  as described in Q8.
- The page states what is not built yet (data export, deletion of leavers, message retention policies) instead of
  leaving it out.
- The page has no state and writes nothing.

## Acceptance criteria

- [ ] Given a signed-in person, when they open "What TeamTown stores about you" from the menu, then they see what
      is stored, what is never stored, and their instance's section.
- [ ] Given an operator who configured a privacy notice, when a person opens the page, then it links that notice;
      given none, then the page says the operator provides it and links nothing.
- [ ] Given a pull request that adds a migration with personal data, when it is reviewed, then the data inventory in
      this spec and the page text are updated in the same pull request (checklist item for `/pr-review`, proposal).
- [ ] The page text claims nothing that the inventory does not back (review against this spec).
- [ ] Non-spatial path: the page is a plain document view, reachable from the menu and via a command palette entry
      "Privacy" / "Datenschutz"; it does not involve the world.
- [ ] Accessibility: real headings and lists, reachable and readable by keyboard and screen reader, works at 200 %
      zoom and with reduced motion.
- [ ] i18n: all text in EN and DE ("du"), no hard-coded strings; voice warm and clear, no jokes about privacy
      (brand guide §6).

## Permissions

No new permission (proposal). Every signed-in person may read the page, guests included. Whether it is readable before
sign-in is Q6.

## Domain changes

None for the static page. Q8 option B needs a read-only query of instance settings; no new aggregate.

## API & realtime contracts

None for the static page. Q8 option B: one read-only REST endpoint, e.g. `GET /api/privacy/instance` returning
`{ meetingLogRetentionDays, malwareScanEnabled, privacyNoticeUrl }` (proposal; contract in `packages/contracts`).
No realtime messages.

## Privacy impact

The page stores nothing and logs nothing beyond the normal request log. It touches no presence data. Its risk is
being wrong: a page that understates what is stored breaks the promise it exists for, hence the inventory and the
review checklist.

## UI / design

- A document view in the app shell with the design system's typography and tokens; no world representation.
- One Lucide icon per section, always next to a text heading.
- Entry points: the person menu and the command palette (proposal); sign-in screen per Q6.

## Open questions

Each with options, trade-offs and a recommendation. Numbered locally; the lead assigns `P-NN`.

**Q1. Where does the privacy statement (a) live?** The in-app page is decided (P4); the question is whether it also
lives elsewhere.

- A. In-app only. One place, but people can't read it before they have an account, and evaluators can't read it at all.
- B. In-app and a page on the website (`teamtown.bastianswelt.de`), the website version in the docs. Readable by
  evaluators and works councils before installing; two texts to keep in sync.
- C. B, but both rendered from one source (e.g. a Markdown file in `docs/` that the web client also imports). No
  drift; ties the web client's build to the docs and needs the DE text in `docs/` too.
- **Recommendation:** B for M6, with the inventory in this spec as the single fact base; C only if drift shows up.

**Q2. How is the instance privacy notice (b) provided?**

- A. Operator sets a URL (e.g. `PRIVACY_NOTICE_URL`); the page and sign-in link it. Smallest; the operator hosts the
  text wherever they like.
- B. Operator provides a Markdown file that TeamTown renders in-app. Everything in one place; TeamTown then renders
  legal text it doesn't control, and needs a DE and an EN file.
- C. Nothing in TeamTown; operators handle it outside. No work; people may not find the notice.
- **Recommendation:** A.

**Q3. Does TeamTown ship anything for operators' notices?**

- A. Only the facts: a "data processed by TeamTown" page in the operator docs (the inventory above, per component:
  server, Keycloak, LiveKit, ClamAV, observability). No legal text; operators and their lawyers write the notice.
- B. A and a checklist of points a notice usually covers (controller, purposes, legal bases, recipients,
  retention, rights). Helpful; must be clearly marked as not legal advice.
- C. A fill-in template notice in DE and EN. Most convenient; it is legal text the project would be seen as
  vouching for, and it needs a lawyer's review and upkeep.
- **Recommendation:** A, with B if the owner wants it. C only with a lawyer; this spec does not decide it.

**Q4. Who writes the notice for the showcase instance `demo.teamtown.bastianswelt.de`?** The owner is its operator.

- A. The owner extends the existing `bastianswelt.de/datenschutz` (N-08) with a section for the demo. One legal page
  for all the owner's sites.
- B. A separate notice for the demo, linked from the demo and the website.
- C. As A or B, written with a lawyer or a privacy-notice generator. Legally safer, costs time or money.
- **Recommendation:** A, and the owner decides whether to involve a lawyer (C). Agents don't draft it.

**Q5. Languages of the showcase notice.** The in-app page is EN + DE (golden rule 5, ADR-0016); the operator's
notice is not product UI.

- A. German only. Matches the existing `/datenschutz`; international visitors can't read it.
- B. German, plus an English translation marked as a courtesy. Reaches all visitors; which version is binding is a
  legal question for the owner.
- **Recommendation:** B, with the binding version decided by the owner.

**Q6. Visibility before and at sign-in.**

- A. Link only inside the app (menu, command palette).
- B. A also: a link on the app's start screen before sign-in and on the Keycloak login page (needs a login theme or
  realm setting). The page is public, so information comes before data is collected.
- C. B, plus a click-through acknowledgement on first sign-in. Proof that people saw it; more friction, and whether an
  acknowledgement is needed or helps legally is for the operator's lawyer (an information duty is not consent).
- **Recommendation:** B.

**Q7. Demo-mode specifics on the showcase.** Demo mode (guest login, demo bots, nightly reset) is decided but has
no spec yet ([deployment.md](../architecture/deployment.md)).

- A. The demo's facts (guest accounts, nightly reset of all demo data, bots are not people) go only into the operator
  notice (Q4).
- B. A, plus a short demo banner or section on the in-app page: "This is a demo. Everything is deleted every night."
- C. Postpone until the demo-mode spec, which must then also answer: does the reset cover Keycloak guest accounts,
  the `files` volume, logs and backups; are logged meetings and uploads enabled in the demo at all.
- **Recommendation:** B for the page, and C's questions go into the demo-mode spec. The promise "deleted every night"
  may only be shown once the reset provably covers all stores.

**Q8. Instance values on the page.** Some facts depend on the instance (meeting-log retention, malware scan on or
off, log retention, S3 or volume).

- A. Static text with the defaults ("90 days unless your admin changed it"). No server work; can be wrong for an
  instance.
- B. A small read-only endpoint returns the server's own values (meeting-log retention, scan enabled, notice URL);
  log retention stays static because the server doesn't know it. Exact where it matters; one endpoint and contract.
- **Recommendation:** B, since the page promises to list exactly what is stored (privacy-and-security.md §1.5).

**Q9. Gaps the page would have to disclose today.** The inventory shows stores without deletion: person profiles
(no leaver deletion), message tombstones (author and times stay after deletion), read markers, and no message
retention. These are planned (A8, A9, data export) but not scheduled.

- A. Disclose them as they are, and ship the page.
- B. Build leaver deletion and export first, then ship the page.
- C. A now, and the owner schedules A8/A9 and export into a milestone.
- **Recommendation:** C. The page should never wait for features, and it must never hide a gap.
