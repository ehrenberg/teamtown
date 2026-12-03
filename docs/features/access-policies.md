# Feature: Room and channel policies

- **Status:** Draft
- **Brainstorming ID:** A2 Room policies
- **Bounded context(s):** Access, World, Presence, Meetings, Messaging (depends on Q1), web client
- **Milestone:** M4b-3 (ADR-0011, ADR-0036, ADR-0038)

## Problem / user value

As an Owner or Admin, I want to say that only the hosts of a room work its door, so that a board room or an
interview room isn't opened by whoever happens to sit inside. Today every Member holds `room.lock` and `room.admit`
(ADR-0036), and ADR-0011 has no deny to take them away for one room. As a member, I want rooms without a policy to
keep working as they do today.

## Behaviour

Decided (ADR-0038, ADR-0011):

1. **Host-led rooms.** A switch per room stops the inheritance of `room.lock` and `room.admit`. In a host-led room
   only Room Hosts assigned at the room or its floor switch the door and answer knocks. It works like "private stops
   inheritance" and adds no deny: the reason someone may still work the door is always an assignment at the room or
   its floor.
2. **Private stops inheritance.** A private resource stops the inheritance of access permissions (`*.read`,
   `room.enter`); only assignments at the resource grant them. For channels this is in place since M4a
   (`holds` in `access/domain/evaluate.ts`). Whether rooms get a private switch is Q2.
3. **Warning.** A host-led room without a host has nobody to work its door, so the UI warns about it. How is Q7.
4. **Everything else stays.** Being inside the room is still required to switch the door or answer a knock (unless
   Q6 changes it). The door returns to the floor plan's mode when the room empties. `meeting.log.start` is not part
   of the switch (Q13); `call.mute.others` and `call.remove.others` aren't Member's anyway.

_Proposal_, depending on the open questions:

5. **Evaluation.** The room's `ScopeRef` carries `hostLed`, as it already carries `private` for channels. For
   `room.lock` and `room.admit` in a host-led room, `holds` looks only at assignments at the room and its floor, so
   Member (town), and Owner and Admin at town scope, no longer count there (Q5). Presence and Meetings pass the flag
   when they ask.
6. **Changing a policy** applies to the next action at once (Q11): someone inside who lost the right sees the door
   switch and the admit buttons disappear; open knocks stay until a host answers or they expire.

## Acceptance criteria

_Proposal; final once the open questions are answered._

- [ ] Given a room that isn't host-led, then everyone inside switches its door and answers knocks as today.
- [ ] Given a host-led room and a Member inside without an assignment there, when they switch the door or answer a
      knock through the API, then it is refused (`not-allowed`), and the controls aren't shown to them.
- [ ] Given a host-led room and a person holding Room Host at that room or its floor, when they are inside, then they
      switch the door and answer knocks.
- [ ] Given a host-led room and someone holding Room Host only at town scope, then they can't work its door (Q5).
- [ ] Given a person without the right to set policies (Q4), then the policy API answers `403`.
- [ ] Given an admin switching on host-led for a room nobody hosts, then they are warned, in plain words (Q7).
- [ ] Given an instance upgraded to this slice, then no room is host-led and nobody can do less than before (Q10).
- [ ] Non-spatial path: policies are set without the world (Q8); the "Rooms on this floor" list shows a host-led
      room as such (icon **and** label), and the door switch and knock tray follow the person's rights there too.
- [ ] Accessibility: the switch is a labelled checkbox or switch with a description; the warning is announced.
- [ ] i18n: all new strings in English and German, using German **du**.

## Permissions

- **Checked again, with a new rule:** `room.lock` and `room.admit` stop inheriting from the town in a host-led room.
- **Setting a policy:** `room.policy.manage` exists in the catalogue and only Owner and Admin hold it today. Whether
  it is the right gate, and what gates channel policies, is Q4.
- No new permission is needed for host-led rooms. Channel policies may use `message.post.announcement` (Q1).

## Domain changes

_Proposal_ (Q9 decides where the policy lives):

- **World:** `Room` gains `hostLed: boolean`, as the domain model plans (`Room` holds the room's policy, apart from
  the geometry of `FloorPlan`), and publishes `RoomPolicyChanged`. Default `false` (Q10).
- **Access:** `ScopeRef` of kind `room` gains `hostLed?: boolean`; `holds` limits `room.lock` and `room.admit` to the
  room and floor scopes when it is set. Table-driven tests in `evaluate.spec.ts`.
- **Presence / Meetings:** `SetDoorMode`, `AnswerKnock` pass `hostLed` from the floor they already load from World.
- **Messaging:** only if Q1 adds a channel policy.

## API & realtime contracts

_Proposal:_

- `PATCH /api/floors/{floorId}/rooms/{roomId}/policy`: body `{ hostLed }`, behind the gate of Q4. Error codes
  `not-allowed` (403), `room-not-found` (404).
- The published floor's rooms (`packages/contracts/src/world`) gain `hostLed`, and the room list per person gains
  `canLock` and `canAdmit`, so the client hides what it may not use, like `canPin` for channels.
- Realtime event `RoomPolicyChanged { floorId, roomId, hostLed }` to everyone on the floor, so open clients update
  their controls without reloading.
- For the warning (Q7): `GET /api/access/overview` already lists assignments per scope; the admin view derives "no
  host" from it. No new endpoint.

## Privacy impact

A policy is configuration of a room, not presence: nothing about who is or was in a room is stored or logged
(ADR-0012). `AccessPolicy` still gets a room, never a position, and keeps no record of checks. If Q7 shows "no host
is in the room right now", that is derived from live presence in memory and never stored. Who changed a policy is
not recorded before M4c (audit log, brainstorming A5).

## UI / design

Depends on Q8. Every variant: the switch "Host-led" with a short description, the warning next to it, and a
host-led marker (icon **and** label, `Lucide` icon) in the "Rooms on this floor" list. No new world object is
decided; a marker on the door in the world would be a design proposal for `/ui-review`.

Proposed strings (voice per `brand-guide.md` §6):

| Key                  | English                                                  | German                                                     |
| -------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| `room.hostLed`       | Host-led                                                 | Von Hosts geführt                                          |
| `room.hostLedHint`   | Only this room's hosts open the door and let people in.  | Nur die Hosts dieses Raums öffnen die Tür und lassen rein. |
| `room.hostLedNoHost` | Nobody hosts this room yet, so nobody can let people in. | Noch hostet niemand diesen Raum, also lässt niemand rein.  |

## Open questions

Local numbers; the lead assigns `P-NN`.

**Q1: What channel policies does M4b-3 bring?** The roadmap names "room and channel policies", the MVP scope only
room policies (A2). Private channels already stop the inheritance of `channel.read`.

- (a) None: M4b-3 is room policies only. Smallest slice; the roadmap line is met by private channels.
- (b) Announcement channels: a switch per channel stops the inheritance of `message.post`; only people holding
  `message.post.announcement` at the channel or town post; everyone else reads (threads and reactions: Q3). The permission and the channel kind `announcement` already exist in the catalogue and
  glossary.
- (c) (b) plus per-channel switches for uploads (`file.upload`) and pinning. More control, more UI, more tests.
- **Recommendation:** (b). It is the one channel policy the catalogue already prepares, and it is how companies use
  `#announcements`; (c) can follow on demand.

**Q2: Do rooms get a "private" switch?** `permissions.md` calls a `locked` room private, but today nobody checks
`room.enter`: the live door mode decides entry, and a locked door resets when the room empties.

- (a) No private rooms in M4b-3; the door modes stay the only entry control. Fix the wording in `permissions.md`.
- (b) A private switch: only people holding `room.enter` at the room enter; others can't knock. Needs a role that
  holds `room.enter` at room scope (Room Host doesn't) and entry checks in Presence's path finding.
- (c) A private switch where others may knock and be let in by a host.
- **Recommendation:** (a). Host-led rooms cover the decided need; (b)/(c) change walking and knocking and deserve
  their own slice.

**Q3: Only if Q1 is (b) or (c): in an announcement channel, may everyone reply in threads and react?**

- (a) Reactions and thread replies for all, top-level posts only for announcers.
- (b) Reactions only.
- **Recommendation:** (a): people can ask questions where the announcement is.

**Q4: Who may set policies?**

- (a) Rooms: `room.policy.manage` (Owner, Admin; a custom role can give it per floor or room). Channels:
  `channel.manage`, so a Channel Moderator decides for their channel.
- (b) Only `town.roles.manage` holders (Owner, Admin), for rooms and channels.
- (c) As (a), but Room Host also gains `room.policy.manage`. Hosts could switch host-led off themselves.
- **Recommendation:** (a): it uses the catalogue as intended and needs no new permission; built-in roles stay fixed
  (P-39).

**Q5: Who counts as a host in a host-led room?** ADR-0038 says "Room Hosts assigned at the room or its floor".

- (a) Anyone holding `room.lock` / `room.admit` through any role (built-in or custom) assigned at the room or its
  floor. Owner and Admin at town scope don't count; they assign themselves if needed.
- (b) As (a), but Owner and Admin always count.
- (c) Only the built-in Room Host role, at the room or floor.
- **Recommendation:** (a): it is exactly "stops inheritance", stays explainable, and works with custom roles (P-37).

**Q6: Must a host be inside the room?** Today both actions require it.

- (a) Yes, as today.
- (b) Hosts answer knocks from anywhere (a notification or the rooms list), but switch the door only from inside.
- (c) Hosts do both from anywhere.
- **Recommendation:** (a) for this slice: it changes nothing else. (b) is worth a later slice with notifications,
  since a host-led room otherwise has no one to answer while its host is elsewhere.

**Q7: How does the UI warn about a host-led room without a host?** (ADR-0038 decides that it warns.)

- (a) In Administration: a warning when switching on, and a marker on the room while nobody is assigned as host.
  Saving is allowed.
- (b) As (a), but switching on is refused until a host is assigned.
- (c) As (a), plus a hint to people knocking that no host is in the room right now (live presence, not stored).
- **Recommendation:** (a): it warns without blocking an admin who assigns the host next.

**Q8: Where are policies set, and what is the non-spatial path?**

- (a) A new tab "Rooms" in Administration: floors with their rooms and the switch. The palette opens it. Channel
  policies (if any) in the channel's settings, where moderators rename it.
- (b) From the room itself: a settings button in the room panel and the "Rooms on this floor" list, plus a palette
  command "Room settings".
- (c) Both.
- **Recommendation:** (a): one place for admins, keyboard-only, no world needed; the rooms list shows the marker.

**Q9: Where does the policy live?**

- (a) World, on `Room`, as the domain model plans; Presence and Meetings get it with the floor and pass it to
  `AccessPolicy` in the `ScopeRef`.
- (b) Access, in a table keyed by room scope; `AccessPolicy` looks it up itself. Fewer callers to change, but Access
  would hold facts about rooms.
- **Recommendation:** (a): it follows the domain model and the pattern of private channels.

**Q10: Existing data on upgrade.**

- (a) No room is host-led; admins switch it on.
- (b) Rooms of kind `meeting` in the seed floors start host-led.
- **Recommendation:** (a): nobody loses anything until an admin decides (ADR-0036, ADR-0038).

**Q11: What happens when a policy changes while people are inside?**

- (a) It applies to the next action; door mode and open knocks stay.
- (b) The door resets to the floor plan's mode and open knocks are dropped.
- **Recommendation:** (a): nothing surprising happens to people in a meeting.

**Q12: Is the host-led switch editable in the floor plan as well?** The office editor arrives with M5.

- (a) No: policies are set in Administration only; the editor (M5) shows them read-only.
- (b) Yes, in the editor too, with `world.edit`.
- **Recommendation:** (a): policies and geometry change with different permissions (domain model).

**Q13: Does host-led also cover `meeting.log.start` and moderating the call?** ADR-0038 names only `room.lock` and
`room.admit`.

- (a) No, as decided: Members still start logged meetings in host-led rooms.
- (b) Yes, also `meeting.log.start` (Room Host holds it; needs an ADR amendment).
- **Recommendation:** (a), unless the owner sees a need; then (b) with an amendment of ADR-0038.

**Q14: Which other room policies from A2 belong in M4b-3?** A2 also names the access mode, capacity, audio isolation
and the room wall on/off. The default door mode and audio isolation are floor plan properties today.

- (a) None: M4b-3 is host-led rooms (plus Q1); the rest comes with the office editor (M5) or later.
- (b) Also the default door mode and audio isolation in the same Administration place, since they already exist.
- (c) (b) plus capacity and room wall on/off, which are new behaviour in Presence and Messaging.
- **Recommendation:** (a): the decided part is small and self-contained; the others are floor plan settings the
  editor will own, and capacity needs its own spec (what happens at the door when a room is full).
