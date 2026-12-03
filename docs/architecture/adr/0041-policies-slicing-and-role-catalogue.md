# ADR-0041: Policies (M4b-3): slicing and changes to the built-in roles

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** Product owner

## Context

The owner widened M4b-3 (P-40–P-53): besides host-led rooms it now has private rooms with knocking, announcement
channels with upload and pin switches, default door mode, audio isolation, capacity and a room wall switch. That is too
big for one slice. Some answers also change the built-in role catalogue decided with ADR-0036 (P-33), and widen who
counts as a host compared with ADR-0038.

## Decision

- **Slicing:** M4b-3a host-led and private rooms, the Rooms tab in Administration and the room policy API → M4b-3b
  channel policies (announcement channels, upload and pin switches), which touches only Messaging and may run alongside
  → M4b-3c default door mode, audio isolation, capacity and the room wall switch (P-118).
- **Room Host** gains `room.policy.manage` (P-43) and `room.enter` (P-105). **Channel Moderator** gains
  `message.post.announcement` (P-112). Built-in roles change in code; copies made earlier keep their permissions, and
  the release notes say so (P-116).
- **Hosts of a host-led room** are all who hold `room.lock` or `room.admit` through a role assigned at the room or its
  floor, custom roles included; town-scope assignments don't count (P-44). This refines ADR-0038's "Room Hosts".

## Alternatives considered

| Option                                 | Why not                                                         |
| -------------------------------------- | --------------------------------------------------------------- |
| One M4b-3 slice                        | Too big to review and test                                      |
| Two slices (rooms, then channels)      | Leaves the largest slice as big as before                       |
| A new built-in "Room Member" role      | One more role to explain; custom roles cover it                 |
| Updating earlier copies of Room Host   | Copies don't record their origin; would need new data           |
| Only the built-in Room Host role hosts | Custom roles at the room or floor could not run a host-led room |

## Consequences

- Existing towns' Room Hosts and Channel Moderators get more rights on upgrade without an admin action.
- `docs/architecture/permissions.md` §3 follows this ADR.
- M5's editor shows default door mode and audio isolation read-only (P-78).
