# Testing Strategy

> Tooling is decided in [ADR-0021](../architecture/adr/0021-quality-tooling.md). Items still marked (proposal) are open.

```
                ▲  E2E (few)            Playwright: web + Electron, critical journeys
               ▲▲▲ Contract             Zod schemas, AsyncAPI, Postman API collections
             ▲▲▲▲▲ Integration          Module with real PostgreSQL (Testcontainers), LiveKit mocked
          ▲▲▲▲▲▲▲▲ Unit (many)          Domain + application with in-memory adapters (Vitest)
```

| Level                  | What                                                                             | Tooling                                                          |
| ---------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Unit — domain**      | Aggregates, value objects, invariants, `world-core` pathfinding. Fast, no I/O.   | Vitest                                                           |
| **Unit — application** | Use cases with in-memory repositories and a fake `AccessPolicy`                  | Vitest                                                           |
| **Permissions**        | Table-driven matrix: actor × assignment × permission × resource → expected       | Vitest                                                           |
| **Architecture**       | Layer and module boundaries, "Presence has no persistence adapter"               | dependency-cruiser                                               |
| **Integration**        | Repositories, migrations, REST endpoints, realtime gateway with a real WebSocket | Vitest + Testcontainers (PostgreSQL)                             |
| **Contract**           | Realtime messages round-trip through MessagePack + Zod; REST via Postman CLI     | Vitest; Postman CLI collections for the REST API (in `postman/`) |
| **Component**          | UI components, accessibility checks                                              | Testing Library + axe                                            |
| **Visual**             | Design-system components, world snapshots                                        | Storybook + visual regression (proposal)                         |
| **E2E**                | Login → walk → talk → message → knock, in two browsers at once                   | Playwright (also drives Electron)                                |
| **Load**               | N simulated clients walking and chatting on one floor                            | k6                                                               |

## Rules

1. **Domain and world-core logic is test-driven.** No PR adds domain behaviour without tests.
2. **Every bug fix includes a regression test** that fails without the fix.
3. **Tests read like specifications:** `it("rejects entering a locked room without invitation")`.
   Use Arrange-Act-Assert and builders/fixtures (`aRoom().locked().build()`).
4. **No sleeping in tests.** Use an injected `Clock` and fake timers.
5. **Realtime tests** use a test client from `packages/contracts` that speaks the real protocol.
6. CI runs unit, architecture, integration and contract tests on every PR. E2E runs on `main` and nightly (proposal).

## Load tests (k6)

Two k6 scripts in `tests/load/` run against the local dev stack (`pnpm stack:up` + `pnpm dev`). k6 runs from the
Docker image `grafana/k6` (P-94): the pnpm scripts mount the repository read-only and use the host network, so nothing
is installed on the host. Load tests run **by hand only, never in CI** (P-97).

| Command              | What it simulates                                                                                  | Main metrics                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `pnpm load:realtime` | Colleagues connect to `/realtime` (MessagePack, `teamtown.v1`), join a floor, walk every 2 s, ping | `realtime_join_ms`, `realtime_move_ack_ms`, `realtime_ping_rtt_ms` |
| `pnpm load:api`      | List channels, post a message, read the channel, search, once a second per virtual user            | `http_req_duration` per endpoint (`name` tag), `http_req_failed`   |

- **Target (P-95): office size, 50 people per floor.** Both scripts default to 50 virtual users for 1 minute.
  Options go after the command: `pnpm load:realtime -e VUS=20 -e DURATION=2m`. Other variables: `SERVER`,
  `TOKEN_URL`, `FLOOR`, `SESSION_SECONDS`, `MOVE_INTERVAL_MS`, `LOAD_USERS` (`name:password,…`).
- **Thresholds** (p95, all with under 1 % errors), set at about 2–3× what the dev stack measured at 50 people on
  2026-12-03, so machine noise passes and real regressions fail:

  | Metric           | Measured p95 | Threshold |
  | ---------------- | ------------ | --------- |
  | Join a floor     | 117–125 ms   | < 300 ms  |
  | Answer to a move | 22–61 ms     | < 150 ms  |
  | Ping round trip  | 6–15 ms      | < 100 ms  |
  | List channels    | 220–274 ms   | < 600 ms  |
  | List messages    | 219–307 ms   | < 600 ms  |
  | Post a message   | 381–480 ms   | < 1000 ms |
  | Search messages  | 189–216 ms   | < 500 ms  |

  The REST loop is much busier than real chat (each person about 3 requests a second), and a run on a busy machine
  reached 630–1120 ms; measure on a quiet machine.

- Sign-in reuses the Postman approach: password grant on the dev-only client `teamtown-api-tests`. The virtual users
  sign in as the dev realm's load-test people `loadtest-001` … `loadtest-050` (password `loadtest`, P-104).
- Keycloak imports the realm file only into a fresh database, so `pnpm stack:up` then runs
  `scripts/sync-dev-realm-users.mjs`: it creates realm users that are missing in the running dev Keycloak through the
  admin REST API (dev admin credentials). It never changes or deletes existing users and is not part of production.
- k6 can't load `@msgpack/msgpack` (no async generators, no `TextEncoder`), so the realtime script uses a small codec
  in `tests/load/lib/msgpack.js`. A Vitest spec (`pnpm vitest run --project @teamtown/load`) checks it against the
  contracts' codec and Zod schemas, so it keeps speaking the client's protocol.
- `pnpm load:api` posts into a private `load-test-…` channel it creates, then archives and leaves it.
- **Privacy (ADR-0012):** the scripts measure latencies and counts only. They never print, tag or keep positions,
  paths or person IDs.
