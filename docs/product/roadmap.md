# Roadmap

> **Status: order decided 2026-10-29.** Milestone contents may be refined during planning.
> Principle: build a **walking skeleton** through all layers first, then thicken vertically.
> Every milestone ends with something demoable on the showcase instance.

```mermaid
gantt
    dateFormat  X
    axisFormat  M%s
    section Foundation
    M0 Foundation           :m0, 0, 1
    section MVP
    M1 Walking skeleton     :m1, after m0, 1
    M2 Talk                 :m2, after m1, 2
    M3 Write                :m3, after m1, 2
    M4 Govern               :m4, after m3, 1
    M5 Build your office    :m5, after m2, 2
    M6 MVP hardening        :m6, after m5, 1
    section After MVP
    M7+ Delight & reach     :m7, after m6, 3
```

| Milestone                   | Goal                                                 | Content (proposal)                                                                                                                                                                 |
| --------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0 Foundation** ✅        | Repo is ready for contributors                       | Monorepo (pnpm + Turborepo), lint, boundaries and test setup, GitHub Actions, Docker Compose dev stack (Postgres, Keycloak, LiveKit), design tokens, CLAUDE.md, contributing guide |
| **M1 Walking skeleton** ✅  | Log in, see the office, walk, see others             | OIDC login, a hard-coded demo office (two floors, floor switcher), avatar movement (server-authoritative), presence via WebSocket, Electron shell starts the web app               |
| **M2 Talk** ✅              | Proximity audio and room meetings                    | LiveKit integration, proximity groups, room meetings, knock, door states, screen share, direct call                                                                                |
| **M3 Write** ✅             | Channels and DMs                                     | Messaging context, threads, mentions, reactions, room walls, files, search                                                                                                         |
| **M4 Govern** (in progress) | Rights and roles                                     | Scoped RBAC, custom roles, room and channel policies, guest links, audit log                                                                                                       |
| **M5 Build your office**    | Self-service office                                  | Tile-grid editor, furniture catalogue, tracing image, setup wizard                                                                                                                 |
| **M6 MVP hardening**        | Production-ready showcase                            | Demo mode (guest login, demo bots, nightly reset), load test, a11y audit, privacy page, i18n DE complete, backups, website on webhosting, VPS deployment                           |
| **M7+ Delight & reach**     | Selected from the [idea catalogue](brainstorming.md) | e.g. calendar, town hall, emotes, integration bots, mobile companion                                                                                                               |

**M0 notes:** done on 2026-10-30. Moved to M1: Postman collections for the REST API and OpenTelemetry
instrumentation of the server (the observability stack itself is running).

**M1 notes:** done on 2026-10-30 ([feature spec](../features/m1-walking-skeleton.md)), including the items moved
from M0: Postman collection (`postman/`) and OpenTelemetry instrumentation (ADR-0030). Not yet on the showcase
instance; deployment is part of M6.

**M2 notes:** M2a proximity conversations done on 2026-10-30
([feature spec](../features/meetings-proximity-conversations.md)). M2b room calls, door modes and knock done on 2026-10-30
([feature spec](../features/meetings-room-calls-and-knock.md)). M2c part 1, direct calls, done on 2026-10-30
([feature spec](../features/meetings-direct-calls.md)). M2c part 2, camera, done on 2026-10-30
([feature spec](../features/meetings-camera.md)). M2c part 3, screen share, done on 2026-10-30
([feature spec](../features/meetings-screen-share.md)). M2d logged meetings done on 2026-10-30
([feature spec](../features/meetings-logged-meetings.md)). **M2 Talk is complete.**

**M3 notes:** slicing decided on 2026-11-01 (ADR-0033): M3a channels and DMs → M3b threads, mentions, reactions →
M3c room walls → M3d files → M3e search. M3a channels and DMs done on 2026-11-01
([feature spec](../features/messaging-channels-and-dms.md)); the command palette entries follow with the palette.
M3b threads, mentions and reactions done on 2026-11-01 (ADR-0034,
[feature spec](../features/messaging-threads-mentions-reactions.md)); "Go to threads" follows with the palette.
M3c room walls done on 2026-11-02 ([feature spec](../features/messaging-room-walls.md)); the command-palette
entry follows with the palette. M3d files, including pinning and upload malware scanning, specified on 2026-11-02 (P-19–P-26, ADR-0035,
[feature spec](../features/messaging-files.md)); done on 2026-11-04, including P-27 and P-28. M3e search and the first part of the command palette specified on 2026-11-04 (P-29–P-32,
[feature spec](../features/messaging-search.md)) and done on 2026-11-04, including the palette entries M3a–M3c
deferred. **M3 Write is complete.**

**M4 notes:** slicing decided on 2026-11-04 (ADR-0036): M4a Access core → M4b administration → M4c audit log → M4d
guest links. M4a Access core specified and done on 2026-11-04 (P-33–P-35, [feature spec](../features/access-core.md)). M4b slicing decided on 2026-11-04 (ADR-0038): M4b-1 administration → M4b-2 custom roles → M4b-3 policies.
M4b-1 specified and done on 2026-11-04 ([feature spec](../features/access-administration.md)). M4b-2 custom roles
specified and done on 2026-11-12 (P-36–P-39, [feature spec](../features/access-custom-roles.md)). M4b-3 room and channel
policies specified on 2026-12-03 (P-40–P-53, P-105–P-118, P-124–P-126, ADR-0041,
[feature spec](../features/access-policies.md)) and split into M4b-3a host-led and private rooms → M4b-3b channel
policies (alongside 3a) → M4b-3c door mode, audio isolation, capacity, room wall. M4c audit log specified on 2026-12-03
(P-54–P-65, P-119–P-122, ADR-0040, [feature spec](../features/access-audit-log.md)); built after M4b-3 (P-127).

**M5 notes:** overview specified on 2026-12-03 ([draft spec](../features/world-office-editor.md)); slicing decided
(P-66: editor core → tracing image → catalogue → wizard), P-83 and P-84 still open.

**M6 notes:** pulled forward on 2026-12-03 (ADR-0039 agent round): a11y and i18n audit with fixes
([report](../quality/2026-12-a11y-i18n-audit.md)), k6 load tests at 50 people per floor (P-94–P-97, P-104), privacy page
specified as a draft ([spec](../features/privacy-page.md), P-85–P-93 open).

M2 and M3 can be developed in parallel by different contributors because they are separate bounded
contexts ([domain model](../architecture/domain-model.md)).
