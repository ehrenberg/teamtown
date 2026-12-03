# Feature: Build your office (M5 overview)

- **Status:** Draft
- **Brainstorming ID:** A1 Office editor (tile grid), A7 Setup wizard
- **Bounded context(s):** World, Presence, Access, Files, Messaging (room walls), web client
- **Milestone:** M5 Build your office (roadmap; MVP scope "Editor" and A7)

This is the milestone overview. Like M3 (ADR-0033) and M4 (ADR-0036, ADR-0038), M5 first needs a slicing decision;
each slice then gets its own spec. Everything not backed by a link below is a **(proposal)** or an open question.

## Problem / user value

As an Owner or Editor, I want to rebuild our real office in TeamTown myself, from our floor plan, so that colleagues
find the rooms where they expect them. As the person installing TeamTown, I want a guided first start, so that a fresh
instance is usable in minutes (MVP target < 15 min, proposal in `mvp-scope.md`). As a member, I want the office to
change under me without losing my call or my place.

## Current state

- **Decided:** an in-app editor on the isometric tile grid: paint floors, draw walls on tile edges, place doors, define
  rooms, place furniture from a catalogue, an uploaded floor-plan image as tracing layer, draft and published versions
  ([ADR-0014](../architecture/adr/0014-office-editor-tile-grid.md)). Several floors per office (P-09). The seed files
  use the same format the editor will write ([ADR-0029](../architecture/adr/0029-walking-skeleton.md)). Orthographic
  iso camera, glTF assets ([ADR-0006](../architecture/adr/0006-rendering-threejs-r3f.md)); `.blend`/`.glb` in Git LFS
  (O-05). Furniture, 3D art and brand artwork are CC BY-SA 4.0 (ADR-0029).
- **Demo office:** two floors (ground floor 48 × 34 tiles with five rooms and 104 furniture items, upper floor
  40 × 30 with two rooms) in `apps/server/seeds/floors/*.json`. `ImportSeedFloorPlans` imports them on startup only if
  the floor doesn't exist yet, so later edits survive restarts.
- **World module:** one row per floor in `world.floor_plan` (`floorId`, `name`, `level`, `version`, `plan` as JSONB,
  `publishedAt`). There is **no draft yet** and no version history. `FloorPlan` checks the invariants: valid grid,
  unique IDs, furniture inside the floor, spawn points walkable, every room reachable, door modes only where they can be
  enforced. Floor areas and rooms are **unions of rectangles**; walls are axis-aligned segments on grid lines; doors are
  openings on a tile side. Room changes between two versions already produce `RoomCreated`, `RoomRenamed` and
  `RoomDeleted`, which create, rename and archive room walls (P-18). REST: `GET /api/floors`, `GET /api/floors/{id}/plan`.
- **`packages/world-core`:** grid, walls, pathfinding, reachability, rooms and the **furniture catalogue: 20 items**
  defined in code (footprint, walkable). The web client draws them from **primitives** (`furniture-models.tsx`); the
  only `.glb` so far is the avatar. The art direction proposes ~30 items, budgets and naming
  ([world-art-direction.md](../design/world-art-direction.md) §5–6).
- **Presence:** reads published floors through `FloorQueries` and builds a `FloorInstance` per floor. It has no way yet
  to swap a running floor. [world-and-realtime.md](../architecture/world-and-realtime.md) §6 describes the intended
  flow: edit a draft, publish a new immutable version, clients receive `FloorPlanPublished` and hot-swap, avatars on
  blocked tiles move to the nearest walkable tile.
- **Access:** `world.edit` exists; the built-in **Editor** role holds it and can be assigned for the town or a floor.
  Owner and Admin hold it at town scope. `room.policy.manage` is reserved for M4b-3 (ADR-0038).
- **First Owner:** the first person to sign in becomes the Owner, no configuration
  ([ADR-0036](../architecture/adr/0036-govern-milestone-rules.md)); a wrong one can be corrected by another Owner
  ([ADR-0038](../architecture/adr/0038-administration-rules.md)).
- **Design system** names the components: `ToolPalette`, `CatalogueGrid`, `PropertiesPanel`, `PublishBar` and
  `SetupWizard` steps ([design-system.md](../design/design-system.md)).

## The parts

1. **Tile-grid editor (A1).** Draft per floor, tools for floor areas, walls (solid, glass, accent), doors, rooms
   (name, kind, areas), spawn points and furniture (place, rotate, delete), validation with plain messages, publish.
2. **Furniture catalogue.** From today's 20 primitive items to the ~30 items of the art direction, as low-poly models
   with names in EN + DE and a `CatalogueGrid` to pick from.
3. **Tracing image.** Upload the real floor plan, place it under the grid, set its scale and opacity, trace over it.
   Only editors see it.
4. **Setup wizard (A7).** First start: town basics → office (template, blank or traced) → invite people. Brainstorming
   lists "create admin" as the first step; with ADR-0036 the first sign-in already is the Owner.

## Constraints

- **Privacy (ADR-0012).** The editor works on geometry only. Publishing may tell the editor _how many_ people are on a
  floor right now, never who or where, and nothing about it is stored or logged. No heatmaps, no "most used rooms".
- **Spatial is optional (golden rule 3).** The editor is itself spatial, so it needs a keyboard and screen-reader path
  (Q18). The wizard must be completable without drawing (template or blank floor).
- **EN + DE.** All tool names, catalogue items, validation messages and wizard steps in both languages, German "du".
  Errors plain (brand guide §6), e.g. "The kitchen can't be reached from any spawn point."
- **Module boundaries.** World owns drafts, versions, catalogue references and publishing; Presence reacts to
  `FloorPlanPublished`; Messaging and Access react to room and floor events. The renderer only shows store state.
- **Room IDs are stable** across versions: room walls, room-scoped role assignments and host-led rooms (M4b-3) hang on
  them (proposal; renaming keeps the ID, as `RoomRenamed` already assumes).
- **Budgets** of world-and-realtime §2 and art direction §5 (≤ 600 triangles per item, ≤ 150k per floor).

## Dependencies on M4

- `world.edit` and the Editor role (M4a) and the admin view (M4b-1) exist, so M5 needs no new Access groundwork unless
  Q13 adds permissions.
- M4b-3 room policies ([draft spec](access-policies.md)) decide which room settings belong to `room.policy.manage`; the
  editor's room properties must not overlap them (Q13).
- M4c audit log ([draft spec](access-audit-log.md)): publishing a floor plan and changing floors are administrative actions; if M4c ships first, they are
  audited from the start (proposal).
- The wizard builds on the first-Owner rule (Q15).

## Acceptance criteria

Written per slice once Q1 is decided. Cross-cutting, for every slice (proposal):

- [ ] Given a draft, when it is saved, then nobody outside the editor sees any change until it is published.
- [ ] Given an invalid draft, when it is published, then publishing is refused with a plain message that names the
      problem and, where possible, highlights it.
- [ ] Given people on a floor, when a new version is published, then they stay connected and end up on walkable tiles.
- [ ] Non-spatial path: every editor action and the whole wizard can be done by keyboard (see Q18).
- [ ] Accessibility: tools, catalogue and properties are labelled; the cursor tile and its contents are announced.
- [ ] i18n: EN + DE for every string, including catalogue names and validation messages.

## Permissions

`world.edit` (decided catalogue, `permissions.md`) at town or floor scope. Which actions need town scope, whether
publishing is separate and where room properties end are Q13. The wizard is the Owner's (Q15).

## Domain changes (proposal, depends on Q2–Q4, Q7, Q11)

- `FloorPlanDraft` next to the published `FloorPlan`; drafts may break reachability and other publish invariants.
- Published versions become rows of their own (immutable), the current one marked live.
- Events: `FloorPlanPublished{floorId, version}` (already in the domain model), `FloorCreated`, `FloorDeleted`; the room
  events stay as they are.
- Presence: `FloorInstance` swaps its grid and room map and relocates avatars on blocked tiles.

## API & realtime contracts (proposal)

- REST on the World module: read/save/discard a floor's draft, publish it, create/rename/reorder/delete floors,
  upload/position/remove a tracing image (via Files, Q10).
- Realtime: `FloorPlanPublished{floorId, version}` to everyone on that floor and `FloorListChanged` for the floor
  switcher; clients reload the plan over REST.

## Privacy impact

Floor plans, furniture and the tracing image are configuration, not personal data. The tracing image may show a real
building; it is visible to editors only (proposal). The people count at publish is computed live and dropped.
Nothing from presence is stored (ADR-0012).

## UI / design

Editor: `ToolPalette`, `CatalogueGrid`, `PropertiesPanel`, `PublishBar` (design-system.md); where it opens is Q6.
Wizard: `SetupWizard` steps. Mockups follow per slice; `/ui-review` before each UI PR.

## Open questions

Numbered locally; the lead assigns `P-NN`. Each recommendation is a **proposal**.

### Q1 Slicing of M5

| Option                                                                                                          | Trade-off                                                                                  |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **A** M5a editor core (on today's 20 items) → M5b tracing image → M5c catalogue → M5d wizard                    | Real offices can be built after M5a; the wizard comes last and composes finished parts     |
| **B** M5a wizard (template or blank) → M5b editor → M5c tracing image → M5d catalogue                           | Fresh installs get a guided start early, but the wizard's "draw your office" step is empty |
| **C** M5a drafts and publishing without UI (JSON import) → M5b editor UI → M5c catalogue + tracing → M5d wizard | Safest server first, but M5a shows nothing to users                                        |
| **D** Two slices: M5a editor + tracing image, M5b catalogue + wizard                                            | Fewer steps, but each is large to review and test                                          |

**Recommendation: A.** Modelling the catalogue can run in parallel from the start; only its integration is M5c.

### Q2 Data model for drafts and versions

| Option                                                                                                                            | Trade-off                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **A** One draft per floor as a JSONB document, saved whole; publish copies it into a new immutable version row; old versions kept | Smallest step from today's JSONB; the client holds the editing state; history allows rollback later |
| **B** Server-side editor commands (`PlaceWall`, `PaintRoom`, …), each validated (world-and-realtime §6 wording)                   | Fine-grained validation and audit, but many endpoints and a round-trip per stroke                   |
| **C** Event-sourced edit log per draft                                                                                            | Full history and undo for free, but a new pattern nowhere else in the codebase                      |

**Recommendation: A**, structural checks on save (contract), full `FloorPlan` invariants on publish.

### Q3 Area representation

| Option                                                                  | Trade-off                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **A** Keep unions of rectangles (today's format); tools drag rectangles | No migration, compact; L-shapes need two rectangles, which the tool can hide |
| **B** Tile sets (per tile or run-length) for floor areas and rooms      | Free painting with a brush, but a format migration and larger documents      |
| **C** Polygons on grid points                                           | Natural for real outlines, but needs rasterising for pathfinding             |

**Recommendation: A.**

### Q4 Fresh installs and the demo office

| Option                                                                                                                                                                    | Trade-off                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **A** Unchanged: seeds imported if missing, then edited like any floor                                                                                                    | Nothing to migrate; every company starts with our demo office and must rebuild it          |
| **B** Seeds become a **template**: fresh installs start empty and the wizard offers "demo office" or "blank"; existing instances keep their floors as published version 1 | Clean start for companies, demo still one click away; seed import moves behind the wizard  |
| **C** Demo office only in demo mode (flag), never on other installs                                                                                                       | Clean, but self-hosters lose the quick look and the wizard needs a blank-floor path anyway |

**Recommendation: B.** The showcase's nightly reset (M6) re-imports the template.

### Q5 Publishing while people are on the floor

| Option                                                                                                                                            | Trade-off                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **A** Hot-swap at once (world-and-realtime §6); avatars on blocked tiles move to the nearest walkable tile; a toast says "The office was updated" | Simple, nobody is disconnected; room calls of changed rooms may jump |
| **B** As A, plus a confirmation for the editor with the live number of people on the floor (no names, not stored)                                 | Editor can wait for a quiet moment; stays within ADR-0012            |
| **C** Floor closed while publishing: everyone moved to another floor first                                                                        | Clean state, but disruptive, and impossible on a single-floor office |
| **D** Publish queued until the floor is empty                                                                                                     | No disruption, but may never happen in a busy office                 |

**Recommendation: B.**

### Q6 Where the editor opens

| Option                                                                                                         | Trade-off                                                                       |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **A** Full-screen view above the office, like Administration (ADR-0038), with its own canvas showing the draft | Consistent, no router, office stays connected behind it; two canvases in memory |
| **B** In-world mode: the same canvas switches from the live floor to the draft                                 | One renderer, but live avatars and draft mix up, and leaving must restore state |
| **C** A page or window of its own                                                                              | Clear separation, but a router or Electron window (rejected for the admin view) |

**Recommendation: A.**

### Q7 Deleting rooms and floors

| Option                                                                                                                                                                                                              | Trade-off                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **A** Publish summary lists consequences ("Room Elbe: wall archived, 2 role assignments removed"); after confirming, Access drops assignments of the room or floor, people on a deleted floor move to another floor | Clear, nothing dangles; needs new events consumed by Access                     |
| **B** Assignments stay orphaned and grant nothing                                                                                                                                                                   | No new consumer, but the admin view shows assignments to rooms that don't exist |
| **C** Refuse the publish while a room or floor still has assignments                                                                                                                                                | Safe, but the editor may lack the rights to remove them                         |

**Recommendation: A.** The last floor can't be deleted (proposal).

### Q8 Furniture models and assets

| Option                                                                                                          | Trade-off                                                                           |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **A** Keep primitives in React code, extend to ~30 items                                                        | No assets, no LFS traffic; limited look, art direction §5 (glTF) not met            |
| **B** Blender Python scripts in `tools/blender/` generate `.glb` (like the avatar, ADR-0029); `.glb` in Git LFS | Reviewable as code, consistent style; modelling in code is slower for organic items |
| **C** Hand-modelled `.blend` + exported `.glb`, both in Git LFS (art direction §5)                              | Best look; needs a modeller, binary diffs, more LFS storage and CI bandwidth        |
| **D** Adapt a CC0 kit (e.g. Kenney) to the palette                                                              | Fast, licence-compatible with CC BY-SA; style and triangle budget need rework       |

**Recommendation: B**, primitives stay as fallback; cache LFS objects in CI to stay within GitHub's LFS quota.

### Q9 Where the catalogue is defined

| Option                                                                                  | Trade-off                                                                  |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **A** In code in `world-core` (today), extended by category, variants and a "desk" flag | One source for server and client, versioned with the code; no custom items |
| **B** A JSON manifest shipped with the assets                                           | Easier for artists, but needs validation and loading on both sides         |
| **C** In the database, admins upload their own models                                   | Flexible, but uploads of 3D files, scanning and moderation (close to I5)   |

**Recommendation: A.** Colour variants as separate items (proposal).

### Q10 Tracing image storage

| Option                                                                                                                              | Trade-off                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **A** Through the Files module's public API (`FileStorage` port, volume or S3, ClamAV scan, ADR-0017/0035), referenced by the draft | Reuses storage, limits and scanning; needs a non-message purpose in Files |
| **B** World stores the image itself (table or own folder)                                                                           | Self-contained, but duplicates storage, size limits and scanning          |
| **C** Kept only in the editor's browser, never uploaded                                                                             | No storage at all, but other editors and devices don't see it             |

**Recommendation: A.** PNG/JPEG/WebP only, size limit as for uploads, visible to editors only; scale set by a reference
line of known length (proposal).

### Q11 Multi-floor editing

| Option                                                                                                                    | Trade-off                                                                   |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **A** One floor at a time; a floor list in the editor to add, rename, reorder and delete; each floor published on its own | Small drafts, matches per-floor Presence; cross-floor changes come in steps |
| **B** One office-wide draft, all floors published together                                                                | Consistent multi-floor changes, but large drafts and wide hot-swaps         |
| **C** Only existing floors can be edited; floors are added through the wizard                                             | Smallest, but no new floors after setup                                     |

**Recommendation: A.**

### Q12 Undo

| Option                                                                                       | Trade-off                                                  |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **A** Client-side undo/redo per editing session (Ctrl+Z, Ctrl+Shift+Z), plus "discard draft" | Simple, works with Q2 A; history is lost on reload         |
| **B** Server-side draft revisions                                                            | Undo across sessions and devices, but storage and more API |
| **C** No undo, only "discard draft"                                                          | Smallest, but painful for any real editing                 |

**Recommendation: A.**

### Q13 Who may edit and publish

| Option                                                                                                                                                                                                                                                                                                                        | Trade-off                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **A** `world.edit` covers geometry, furniture, room name and kind, the room's default door mode and audio isolation (floor plan properties today), and publishing; adding and deleting floors needs it at town scope; the host-led switch stays in Administration with `room.policy.manage` and shows read-only in the editor | No new permission; matches the recommendations of the [M4b-3 spec](access-policies.md) (its Q12 a, Q14 a) |
| **B** As A, but default door mode and audio isolation move to `room.policy.manage` too (editor shows them read-only)                                                                                                                                                                                                          | All room policies in one place, but the M4b-3 spec (its Q14 b) would have to take them on                 |
| **C** New `world.publish`: Editors prepare drafts, Owner/Admin publish                                                                                                                                                                                                                                                        | Review step for big offices, but a catalogue change and slower for small teams                            |

**Recommendation: A.** The answer must match what the owner decides on the M4b-3 questions.

### Q14 Two editors on the same floor

| Option                                                                                                     | Trade-off                                      |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| **A** One shared draft with optimistic concurrency: a stale save is refused (`409`) and the editor reloads | Simple and safe; rare lost work, shown plainly |
| **B** A draft lock held by one editor, released on leave or timeout                                        | No conflicts, but stale locks need handling    |
| **C** Real-time co-editing                                                                                 | Nice, but large (sync, conflict resolution)    |

**Recommendation: A.**

### Q15 Setup wizard and the first Owner

| Option                                                                                                                                                                         | Trade-off                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| **A** The first Owner (ADR-0036) gets the wizard on first sign-in until setup is done; skippable and resumable from the admin view; others meanwhile see whatever is published | Keeps "no configuration"; "create admin" is the sign-in itself; the wrong-Owner risk of ADR-0036 stays |
| **B** Wizard before any sign-in, unlocked by a setup token printed in the server log                                                                                           | Closes the wrong-Owner gap, but reverses ADR-0036 (needs an ADR) and adds a step                       |
| **C** No wizard, a "Get your town ready" checklist in the admin view                                                                                                           | Smallest, but A7 is in the MVP scope                                                                   |

**Recommendation: A.**

### Q16 Wizard: how the office starts

| Option                                                                                                                                      | Trade-off                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **A** Choice of demo template, blank floor by real size in metres (0.5 m tiles, outer walls drawn) or tracing image, then "open the editor" | Covers every start; blank and template need no drawing (non-spatial path) |
| **B** Size presets (small, medium, large) only                                                                                              | Fewest inputs, but rarely matches the real office                         |
| **C** Template only; everything else in the editor later                                                                                    | Smallest wizard, but "pick office size" from A7 is dropped                |

**Recommendation: A**, with a maximum floor size (proposal: 160 × 160 tiles, 80 m) to keep the triangle budget.

### Q17 Wizard: "invite people"

| Option                                                                                          | Trade-off                                                                        |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **A** Show the sign-in link to copy and a short note on creating accounts in the login provider | No new feature; honest about Keycloak owning accounts                            |
| **B** TeamTown invite links that open Keycloak self-registration                                | Smoother for teams, but a new feature with Keycloak configuration and abuse risk |
| **C** Drop the step from the MVP wizard                                                         | Smallest, but leaves the Owner without a next step                               |

**Recommendation: A.**

### Q18 Keyboard and screen-reader path of the editor

| Option                                                                                                                                                                                                 | Trade-off                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| **A** A keyboard grid cursor (arrows move, tool keys, Enter places, R rotates, Delete removes) plus an "Objects" list of rooms, doors and furniture with editable fields; the cursor tile is announced | Meets golden rule 3; more work in every tool slice                            |
| **B** Only the object list and forms; drawing needs a pointer                                                                                                                                          | Less work, but walls and areas can't be drawn without a mouse                 |
| **C** The editor is an exception; the wizard's template and blank paths are the non-spatial way                                                                                                        | Least work, but an exception to golden rule 3 the owner must grant explicitly |

**Recommendation: A.**

### Q19 Desks

The domain model has `Desk`, and `desk.claim` and `desk.assign` exist, but S4 "Own desk" isn't in the MVP scope.

| Option                                                                    | Trade-off                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------- |
| **A** Out of M5: desks are furniture like any other                       | Smallest; desk assignment can mark existing desks later |
| **B** The editor marks desks and Admins assign them (`desk.assign`) in M5 | Ready for spawning at one's desk, but scope beyond MVP  |

**Recommendation: A.**
