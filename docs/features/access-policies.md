# Feature: Room and channel policies

- **Status:** Draft (P-40 to P-53 decided; the detail questions below are open)
- **Brainstorming ID:** A2 Room policies
- **Bounded context(s):** Access, World, Presence, Meetings, Messaging, web client
- **Milestone:** M4b-3 (ADR-0011, ADR-0036, ADR-0038); a split into smaller slices is Q14

## Problem / user value

As an Owner or Admin, I want to say that only the hosts of a room work its door, so that a board room or an
interview room isn't opened by whoever happens to sit inside. Today every Member holds `room.lock` and `room.admit`
(ADR-0036), and ADR-0011 has no deny to take them away for one room. As an admin, I also want rooms only some people
may enter, announcement channels, and control over uploads, pinning, capacity and room walls. As a member, I want
rooms and channels without a policy to keep working as they do today.

## Behaviour

Decided:

1. **Host-led rooms** (ADR-0038). A switch per room stops the inheritance of `room.lock` and `room.admit`. It works
   like "private stops inheritance" and adds no deny. A host is anyone holding `room.lock` / `room.admit` through any
   role (built-in or custom) assigned at the room or its floor; Owner and Admin at town scope don't count, they
   assign themselves if needed ([P-44](../product/open-questions.md)).
2. **Hosts act from inside.** Switching the door and answering a knock still require being inside the room, as today
   (P-45). The door returns to the floor plan's mode when the room empties.
3. **Private rooms** (P-41, ADR-0011). A switch per room stops the inheritance of `room.enter`: only holders of
   `room.enter` at the room enter. Everyone else may knock and be let in. Who holds `room.enter` there, and how
   knocking works, is Q1–Q3; what the room shows to others is Q4; its room wall is Q5.
4. **Warning** (ADR-0038, P-46). Switching host-led on for a room nobody hosts shows a warning in Administration, and
   the room carries a marker there while nobody is assigned as host. Saving is allowed.
5. **Announcement channels** (P-40). A switch per channel stops the inheritance of `message.post` for top-level
   posts: only people holding `message.post.announcement` at the channel or town post there. Everyone who reads the
   channel may react and reply in threads (P-42). Who holds `message.post.announcement` is Q8.
6. **Upload and pin switches** (P-40). Each channel gets a switch for uploads and one for pinning. What exactly they
   turn off, and for whom, is Q9 and Q10.
7. **Further room settings** (P-53). The default door mode, audio isolation, capacity and room wall on/off are set
   per room in M4b-3. Their semantics are Q6, Q7 and Q13.
8. **Who sets policies** (P-43). Room policies need `room.policy.manage` at the room or above; channel policies need
   `channel.manage`, so a Channel Moderator decides for their channel. The built-in **Room Host** role also gains
   `room.policy.manage` (Q11, Q12).
9. **Where** (P-47). A new tab "Rooms" in Administration lists floors with their rooms and settings, reachable from
   the command palette. Channel policies are set in the channel's settings, where moderators rename it.
10. **Storage** (P-48). Room policies live in World, on `Room`; Presence and Meetings get them with the floor and pass
    them to `AccessPolicy` in the `ScopeRef`.
11. **Upgrade** (P-49). No room starts host-led; nobody can do less than before until an admin decides.
12. **Changes while people are inside** (P-50) apply to the next action. Door mode and open knocks stay.
13. **Office editor** (P-51). The M5 editor shows the host-led switch read-only.
14. **Not covered** (P-52, ADR-0038). Host-led covers only `room.lock` and `room.admit`; Members still start logged
    meetings in host-led rooms. `call.mute.others` and `call.remove.others` aren't Member's anyway.

_Proposal:_

15. **Evaluation.** The room's `ScopeRef` carries `hostLed` and `private`, as it already carries `private` for
    channels. For `room.lock` and `room.admit` in a host-led room, `holds` looks only at assignments at the room and
    its floor. For an announcement channel, `holds` handles `message.post` like `message.post.announcement` for
    top-level posts; Messaging passes the flag.

## Acceptance criteria

_Proposal; final once the open questions are answered._

- [ ] Given a room without policies, then everyone inside switches its door and answers knocks as today.
- [ ] Given a host-led room and a Member inside without an assignment there, when they switch the door or answer a
      knock through the API, then it is refused (`not-allowed`), and the controls aren't shown to them.
- [ ] Given a host-led room and a person holding a role with `room.lock` / `room.admit` at that room or its floor,
      when they are inside, then they switch the door and answer knocks.
- [ ] Given a host-led room and someone holding Owner, Admin or Room Host only at town scope, then they can't work
      its door.
- [ ] Given a private room, when someone without `room.enter` there walks to it, then they can't walk in and may
      knock instead (Q3).
- [ ] Given an announcement channel, when a Member posts at top level through the API, then it is refused
      (`not-allowed`); when they react or reply in a thread, then it works.
- [ ] Given a person without `room.policy.manage` (rooms) or `channel.manage` (channels), then the policy API answers
      `403`. Given a Room Host at a room, then they change that room's policies.
- [ ] Given an admin switching on host-led for a room nobody hosts, then they are warned in plain words and may save.
- [ ] Given an instance upgraded to this slice, then no room is host-led or private, no channel is an announcement
      channel, and nobody can do less than before.
- [ ] Non-spatial path: policies are set without the world (Administration, channel settings, palette); the "Rooms on
      this floor" list shows host-led and private rooms as such (icon **and** label), and the door switch, knock and
      knock tray follow the person's rights there too.
- [ ] Accessibility: every switch is a labelled checkbox or switch with a description; the warning is announced.
- [ ] i18n: all new strings in English and German, using German **du**.

## Permissions

- **Checked again, with new rules:** `room.lock` and `room.admit` stop inheriting in a host-led room; `room.enter`
  stops inheriting in a private room; `message.post` (top level) stops inheriting in an announcement channel.
- **Setting a policy:** `room.policy.manage` for rooms, `channel.manage` for channels (P-43). Room Host gains
  `room.policy.manage`, a change to a built-in role (Q12).
- `message.post.announcement` already exists in the catalogue (Q8 decides who holds it). The upload and pin switches
  use `file.upload` and `message.pin` (Q9, Q10).

## Domain changes

_Proposal:_

- **World:** `Room` gains `hostLed`, `private`, `capacity`, `wallEnabled`, and takes over the default door mode and
  audio isolation from the floor plan (Q13). It publishes `RoomPolicyChanged`. Defaults keep today's behaviour (P-49).
- **Access:** `ScopeRef` of kind `room` gains `hostLed?`; `holds` limits `room.lock` and `room.admit` to the room and
  floor scopes when it is set. `ScopeRef` of kind `channel` gains `announcement?`. Room Host gains
  `room.policy.manage`. Table-driven tests in `evaluate.spec.ts`.
- **Presence:** path finding checks `room.enter` for private rooms and capacity (Q6). Capacity is counted live from
  presence in memory.
- **Meetings:** `SetDoorMode`, `AnswerKnock`, `KnockOnRoom` pass the room's policy from the floor they already load.
- **Messaging:** `Channel` gains `announcement`, and the upload and pin switches (Q9, Q10). Handles
  `RoomPolicyChanged` for room wall on/off (Q7).

## API & realtime contracts

_Proposal:_

- `PATCH /api/floors/{floorId}/rooms/{roomId}/policy`: body with the room settings, behind `room.policy.manage`.
  Error codes `not-allowed` (403), `room-not-found` (404).
- `PATCH /api/channels/{channelId}/policy`: body `{ announcement, uploads, pinning }`, behind `channel.manage`.
- The published floor's rooms (`packages/contracts/src/world`) gain the room policy, and the room list per person gains
  `canEnter`, `canLock` and `canAdmit`, so the client hides what it may not use, like `canPin` for channels.
- Realtime event `RoomPolicyChanged { floorId, roomId, … }` to everyone on the floor, and a channel event to its
  readers, so open clients update their controls without reloading.
- For the warning: `GET /api/access/overview` already lists assignments per scope; the admin view derives "no host"
  from it. No new endpoint.

## Privacy impact

A policy is configuration of a room or channel, not presence: nothing about who is or was in a room is stored or
logged (ADR-0012). `AccessPolicy` still gets a room, never a position, and keeps no record of checks. Capacity is
counted from live presence in memory and never stored. Whether a private room shows its occupants to people without
access is Q4. Who changed a policy is not recorded before M4c (audit log, brainstorming A5).

## UI / design

The "Rooms" tab lists each floor's rooms with their switches and fields; the channel settings get the channel
switches. Host-led and private rooms carry a marker (icon **and** label, `Lucide` icon) in the "Rooms on this floor"
list. No new world object is decided; a marker on the door in the world would be a design proposal for `/ui-review`.

Proposed strings (voice per `brand-guide.md` §6); strings for Q6–Q10 follow their answers:

| Key                        | English                                                        | German                                                                  |
| -------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `room.hostLed`             | Host-led                                                       | Von Hosts geführt                                                       |
| `room.hostLedHint`         | Only this room's hosts open the door and let people in.        | Nur die Hosts dieses Raums öffnen die Tür und lassen rein.              |
| `room.hostLedNoHost`       | Nobody hosts this room yet, so nobody can let people in.       | Noch hostet niemand diesen Raum, also lässt niemand rein.               |
| `room.private`             | Private                                                        | Privat                                                                  |
| `room.privateHint`         | Only invited people walk in. Others knock.                     | Nur Eingeladene gehen rein. Alle anderen klopfen.                       |
| `channel.announcement`     | Announcements only                                             | Nur Ankündigungen                                                       |
| `channel.announcementHint` | Only announcers post. Everyone can react and reply in threads. | Nur Ankündigende posten. Alle können reagieren und im Thread antworten. |

## Open questions

Local numbers; the lead assigns `P-NN`. All follow from P-40, P-41, P-43 and P-53.

**Q1: Who holds `room.enter` at a private room?** Members hold it at town, which the private switch stops. Only Guest
holds it among the room-scoped built-in roles, and Room Host doesn't, so a host couldn't even enter the private room
they host (P-45 needs them inside).

- (a) Room Host also gains `room.enter`; anyone else gets in through a custom role (P-37) such as "Room member".
- (b) A new built-in role "Room Member" (`room.enter`, scope room); Room Host unchanged, hosts get both roles.
- (c) No built-in change: admins compose custom roles for both.
- **Recommendation:** (a). A private, host-led room works with one assignment; plain access uses the custom roles
  M4b-2 already brought.

**Q2: Do assignments at the floor count for a private room?** Private channels count only the channel itself (code
and `permissions.md` §1); host-led counts room and floor (P-44).

- (a) Room only, as for private channels.
- (b) Room and floor, as for host-led: a team floor's roles open its private rooms.
- **Recommendation:** (a): "private" means the same everywhere; a group assigned at the room covers a team.

**Q3: How do door modes, knocking and admitting work in a private room?**

- (a) For holders of `room.enter`, the door mode applies as today. For everyone else the door always acts as
  `knock` (`open` too); `locked` stops their knocks. An empty private room can't be knocked on (nobody to answer).
  Anyone inside who holds both `room.enter` there and `room.admit` (host-led: a host) admits; people who were let in
  don't admit others.
- (b) As (a), but anyone inside with `room.admit` admits, also those let in (today's rule).
- (c) Only hosts (`room.admit` at room or floor) admit in a private room, as if it were host-led.
- **Recommendation:** (a): access stays with those who were given it, and host-led keeps its own meaning.

**Q4: What does a private room show to people without access?** Today avatars and names inside stay visible to
everyone on the floor in every door mode (live only, ADR-0012).

- (a) Everything as today (name, door, occupants in the world and the rooms list) plus the private marker; only
  entering is restricted.
- (b) Name and marker visible; occupants hidden from people without `room.enter` (world and list). Needs per-person
  filtering of presence broadcasts.
- (c) The room is hidden from their rooms list and shown as a closed room in the world.
- **Recommendation:** (a): it is a replica of a real office, where you see who sits behind a glass door; (b) is a
  bigger change in Presence and can follow on demand.

**Q5: Who reads the room wall of a private room?** P-16 opens every room wall to every member.

- (a) Unchanged: the wall stays open to all members; admins switch it off if needed (Q7).
- (b) The wall follows the room: readable only by holders of `room.enter` there. Admins couldn't read it (ADR-0026),
  and Messaging must follow role changes.
- **Recommendation:** (a): it keeps P-16, and room wall on/off already covers sensitive rooms.

**Q6: What does capacity mean?**

- (a) The most people inside at once. At the limit nobody walks in or knocks, admitting is refused and people see
  "This room is full"; everyone counts, Owners, Admins and hosts too; the grace period doesn't pass the limit. Empty
  means no limit. Lowering it below the current count removes nobody (P-50). Only for rooms entered through doors,
  like door modes.
- (b) As (a), but hosts may still admit above the limit.
- (c) A soft limit: the room shows "full", but nothing is refused.
- **Recommendation:** (a): simple to explain and to test; counted live in memory, never stored.

**Q7: What does switching the room wall off do?** Today every published room has exactly one wall (P-18).

- (a) Off archives the wall, as deleting a room does: readable with its history, no new messages, no "Open room
  wall" action for new posts. On unarchives it.
- (b) Off hides the wall entirely (not readable, not in search); messages are kept for when it is switched on.
- (c) Off deletes its messages after a confirmation.
- **Recommendation:** (a): it reuses P-18's lifecycle, loses nothing, and needs no new state in Messaging.

**Q8: Who posts in an announcement channel?** Only Owner and Admin hold `message.post.announcement`; Channel
Moderator doesn't, so the moderator who switches it on couldn't post.

- (a) As the catalogue stands: Owner, Admin, and custom roles assigned at the channel.
- (b) Channel Moderator also gains `message.post.announcement` (a second built-in change, like P-43).
- (c) Holders of `channel.manage` at the channel count as announcers, without a catalogue change.
- **Recommendation:** (b): a channel's moderators run its announcements, and the rule stays a plain permission.

**Q9: What does the upload switch turn off?** Members hold `file.upload` at town.

- (a) Off: nobody attaches files in the channel; files already posted stay.
- (b) Off stops the inheritance of `file.upload`: only roles assigned at the channel that hold it upload (Channel
  Moderator doesn't, so mostly custom roles).
- (c) Off: only the channel's moderators (`channel.manage`) upload.
- **Recommendation:** (a): the clearest meaning of a switch; moderators can switch it on for a moment.

**Q10: What does the pin switch change?** In channels only Channel Moderators pin (`message.pin`); in DMs and on room
walls everyone does (P-26).

- (a) A switch "Everyone may pin": on, every reader of the channel pins too; off (default) is today.
- (b) A switch "Pinning": off, nobody pins, moderators included; existing pins stay visible.
- (c) As (b), and the switch exists for room walls too.
- **Recommendation:** (a): (b) would only take something from moderators, while teams asking for pins usually want
  everyone to pin.

**Q11: Where does a Room Host set their room's policies?** Administration opens only for `town.roles.manage`
(M4b-1), and P-47 puts room policies there.

- (a) Administration also opens for anyone holding `room.policy.manage` anywhere, showing only the "Rooms" tab with
  the rooms they may change.
- (b) A "Room settings" dialog from the room panel, the rooms list and the palette, for the rooms they may change;
  Administration stays for admins.
- (c) Room Hosts change policies through the API only until a later slice.
- **Recommendation:** (a): one place, as P-47 decided, and keyboard-only without the world.

**Q12: Does adding `room.policy.manage` to Room Host need a migration?** Built-in roles live in code (P-39), so the
change takes effect on deploy. Custom roles copied from Room Host before it are independent and keep their set.

- (a) Code only, no migration; the release notes say that Room Hosts can now change their rooms' policies.
- (b) Code, plus offering admins to add the permission to roles copied from Room Host. Copies don't record their
  origin, so this would need new data.
- **Recommendation:** (a). Separately, the role catalogue was decided with ADR-0036, so the change may need an
  amendment there.

**Q13: Who owns the default door mode and audio isolation, and when does a change apply?** Both are floor plan
properties today, editable with `world.edit` in the M5 editor (open M5 question P-78).

- (a) They become room policies on `Room` behind `room.policy.manage`; the M5 editor shows them read-only, like
  host-led (P-51). A new default door mode applies at the next reset; audio isolation applies when the room is next
  empty, so no running call is cut.
- (b) As (a), but audio isolation applies at once: people inside move between the room call and proximity.
- (c) They stay floor plan properties under `world.edit`; the "Rooms" tab only shows them.
- **Recommendation:** (a). It keeps all room settings in one place and matches P-51; P-78 should then take M5 option
  B.

**Q14: Should M4b-3 be split?** P-40, P-41 and P-53 roughly triple the slice: Access, World, Presence, Meetings and
Messaging all change.

- (a) One slice, as ADR-0038 names it.
- (b) Three slices: **M4b-3a** host-led and private rooms, the "Rooms" tab and the room policy API; **M4b-3b**
  channel policies (announcement, uploads, pinning); **M4b-3c** default door mode, audio isolation, capacity and room
  wall on/off.
- (c) Two slices: M4b-3a all room policies; M4b-3b channel policies.
- **Recommendation:** (b): each part is usable on its own and reviewable; 3a delivers ADR-0038's core first, and 3b
  touches only Messaging, so it can run in parallel.
