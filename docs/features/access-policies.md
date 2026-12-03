# Feature: Room and channel policies

- **Status:** Ready for M4b-3b and M4b-3c; M4b-3a is Ready except Q1 and Q2 (both narrow, server work can start)
- **Brainstorming ID:** A2 Room policies
- **Bounded context(s):** Access, World, Presence, Meetings, Messaging, web client
- **Milestone:** M4b-3a → M4b-3b (may run alongside) → M4b-3c ([ADR-0041](../architecture/adr/0041-policies-slicing-and-role-catalogue.md),
  ADR-0011, ADR-0036, ADR-0038)

## Problem / user value

As an Owner or Admin, I want to say that only the hosts of a room work its door, so that a board room or an
interview room isn't opened by whoever happens to sit inside. Today every Member holds `room.lock` and `room.admit`
(ADR-0036), and ADR-0011 has no deny to take them away for one room. As an admin, I also want rooms only some people
may enter, announcement channels, and control over uploads, pinning, capacity and room walls. As a member, I want
rooms and channels without a policy to keep working as they do today.

## Common to all slices

Decided in the decision log of [`open-questions.md`](../product/open-questions.md):

1. **No deny.** Every policy stops inheritance or switches a feature; none adds a deny (ADR-0011, ADR-0038).
2. **Who sets policies** (P-43). Room policies need `room.policy.manage` at the room or above; channel policies need
   `channel.manage` at the channel or above.
3. **Built-in roles** (ADR-0041). Room Host gains `room.policy.manage` (P-43) and `room.enter` (P-105); Channel
   Moderator gains `message.post.announcement` (P-112). The roles change in code without a migration; copies made
   earlier keep their permissions, and the release notes say so (P-116).
4. **Storage** (P-48). Room policies live in World, on `Room`; Presence and Meetings get them with the floor and pass
   them to `AccessPolicy` in the `ScopeRef`. Channel policies live on Messaging's `Channel`.
5. **Upgrade** (P-49). Every policy starts in the state that keeps today's behaviour; nobody can do less than before
   until someone decides.
6. **Changes while people are inside** (P-50) apply to the next action. Door mode and open knocks stay.
7. **Office editor** (P-51, P-117, P-78). The M5 editor shows all room policies read-only.
8. **Not covered** (P-52). No policy covers `meeting.log.start`; `call.mute.others` and `call.remove.others` aren't
   Member's anyway.

**Privacy (ADR-0012).** A policy is configuration of a room or channel, not presence: nothing about who is or was in a
room is stored or logged. `AccessPolicy` gets a room, never a position, and keeps no record of checks. Capacity and
"who is inside" come from live presence in memory. Who changed a policy is recorded once the audit log (M4c) exists.

**Non-spatial path.** Policies are set in Administration and in channel settings, both keyboard-only and reachable
from the command palette. The "Rooms on this floor" list shows every room marker and offers knock and the door
controls by the person's rights, as the world does.

## M4b-3a: Host-led and private rooms

### Behaviour

Decided:

1. **Host-led rooms** (ADR-0038). A switch per room stops the inheritance of `room.lock` and `room.admit`. A host is
   anyone holding them through any role (built-in or custom) assigned at the room or its floor; Owner and Admin at
   town scope don't count, they assign themselves if needed (P-44, ADR-0041).
2. **Hosts act from inside** (P-45). Switching the door and answering a knock still require being inside. The door
   returns to the default door mode when the room empties.
3. **Private rooms** (P-41). A switch per room stops the inheritance of `room.enter`. Only assignments at the room
   itself count, not at its floor (P-106), so Owner and Admin enter only with an assignment there, too.
4. **Door, knock and admit in a private room** (P-107). People holding `room.enter` there use the door as today. For
   everyone else the door always acts as `knock`, also when it is `open`; `locked` stops their knocks, and an empty
   private room can't be knocked on. Only people inside holding both `room.enter` and `room.admit` there let others
   in (in a host-led room that is a host); people who were let in don't let in others. Once let in, the knock-room
   rules apply to them as today: the entry pass and the 30-second grace period.
5. **What others see** (P-108). Everything as today (name, door, occupants in the world and the rooms list, live
   only), plus a "Private" marker. The room wall stays open to all members (P-109, P-16).
6. **Warning** (P-46). Switching host-led on for a room nobody hosts shows a warning in Administration, and the room
   carries a "No host" marker there while nobody is assigned as host. Saving is allowed.
7. **Where** (P-47, P-115). A new "Rooms" tab in Administration lists floors with their rooms and switches, reachable
   from the palette. Administration also opens for anyone holding `room.policy.manage` anywhere; they see only the
   "Rooms" tab with the rooms they may change. Those holding `town.roles.manage` see all tabs as before.

_Proposal:_

8. **Evaluation.** `ScopeRef` of kind `room` gains `hostLed?`; `private` (already in the type) now gets set for rooms.
   In a host-led room, `holds` looks only at the room and floor scopes for `room.lock` and `room.admit`; in a private
   room only at the room scope for `room.enter`, as for private channels today.

### Acceptance criteria

- [ ] Given a room without policies, then everyone inside switches its door and answers knocks as today.
- [ ] Given a host-led room and a Member inside without an assignment there, when they switch the door or answer a
      knock through the API, then it is refused (`not-allowed`), and the controls aren't shown to them.
- [ ] Given a host-led room and a person holding a role with `room.lock` / `room.admit` at that room or its floor
      (built-in or custom), when they are inside, then they switch the door and answer knocks.
- [ ] Given a host-led room and someone holding Owner, Admin or Room Host only at town scope, then they can't work
      its door.
- [ ] Given a private room and a person holding Room Host or a custom role with `room.enter` at that room, then they
      walk in according to the door mode, as today.
- [ ] Given a private room and someone whose `room.enter` comes from the floor or town only, when they walk in, then
      it is refused (`door-closed`), also with the door `open`, and they may knock.
- [ ] Given a private room with the door `locked`, or with nobody inside, when someone without `room.enter` there
      knocks, then it is refused with a plain reason.
- [ ] Given a private room, when a person who was let in tries to answer a knock, then it is refused (`not-allowed`).
- [ ] Given a private room, then its name, door and occupants show as before, with a "Private" marker, and its room
      wall stays open to all members.
- [ ] Given an admin switching on host-led for a room nobody hosts, then they are warned in plain words and may save;
      the room shows "No host" in the "Rooms" tab until someone is assigned.
- [ ] Given a Room Host at one room, then Administration shows them only the "Rooms" tab with that room, and they
      change its policies; given someone without `room.policy.manage`, then the policy API answers `403`.
- [ ] Given an instance upgraded to this slice, then no room is host-led or private, and existing Room Hosts hold
      `room.enter` and `room.policy.manage`.
- [ ] Non-spatial path: the "Rooms on this floor" list shows host-led and private rooms (icon **and** label) and
      offers knock, door switch and knock tray by the person's rights.
- [ ] Accessibility: every switch is a labelled switch with a description; the warning is announced.
- [ ] i18n: all new strings in English and German, using German **du**.

### Domain and contracts (proposal)

- **World:** `Room` gains `hostLed` and `private` (default `false`) and publishes `RoomPolicyChanged`.
- **Access:** `holds` as in point 8; `room-host` and `channel-moderator` in `roles.ts` per ADR-0041. Table-driven
  tests in `evaluate.spec.ts`.
- **Presence:** path finding asks `room.enter` for private rooms; the walker's answer is computed per move, never
  stored.
- **Meetings:** `SetDoorMode`, `KnockOnRoom` and `AnswerKnock` pass the room's policy; `KnockOnRoom` accepts an `open`
  private room for people without `room.enter`; new nack code `room-empty` for an empty private room.
- `GET /api/access/rooms`: the floors and rooms the person may change, with their policies.
  `PATCH /api/floors/{floorId}/rooms/{roomId}/policy`: body `{ hostLed?, private? }`, behind `room.policy.manage`.
  Errors `not-allowed` (403), `room-not-found` (404).
- `GET /api/floors/{floorId}/plan` returns each room's `hostLed` and `private`, and per room for the person asking
  `canEnter`, `canLock`, `canAdmit`, so the client doesn't repeat the rules (like `canPin`).
- Realtime `RoomPolicyChanged { floorId, roomId }` to everyone on the floor; clients reload the plan's rights.
- `GET /api/access/me` tells the client whether to show Administration and which tabs.

## M4b-3b: Channel policies

Only Messaging and the web client change; it may run alongside M4b-3a (ADR-0041).

### Behaviour

Decided:

1. **Announcement channels** (P-40). A switch per channel stops the inheritance of `message.post` for top-level
   posts: only people holding `message.post.announcement` at the channel or town post there, that is Owner, Admin, the
   channel's moderators (P-112) and custom roles holding it. Everyone who reads the channel reacts and replies in
   threads (P-42).
2. **Upload switch** (P-113). Off: nobody attaches files in the channel, moderators and admins included; files
   already posted stay.
3. **Pin switch** (P-114). "Everyone may pin": on, every reader of the channel pins and unpins too; off, only holders
   of `message.pin` do, as today.
4. **Where** (P-47). In the channel's settings, where moderators rename it; holders of `channel.manage` change them
   (P-43).
5. **Defaults** (P-49 applied to channels): announcement off, uploads on, "Everyone may pin" off.

_Proposal:_ the switches exist for public and private channels only. Room walls and DMs have no channel settings
(room walls spec §6, P-26) and keep their rules.

### Acceptance criteria

- [ ] Given a channel without policies, then posting, uploading and pinning work as today.
- [ ] Given an announcement channel, when a Member posts at top level through the API, then it is refused
      (`not-allowed`) and the composer says why; when they reply in a thread or react, then it works.
- [ ] Given an announcement channel, then its Channel Moderators, Owners and Admins post at top level.
- [ ] Given uploads switched off, when anyone attaches a file, then it is refused (`not-allowed`) and the attach
      button is gone; files posted before stay readable.
- [ ] Given "Everyone may pin" on, then every reader pins and unpins; switched off, only moderators can again.
- [ ] Given someone without `channel.manage`, then the settings show the switches read-only and the API answers `403`.
- [ ] Given a policy change, then open clients update the composer and actions without reloading.
- [ ] Accessibility and i18n as in M4b-3a.

### Domain and contracts (proposal)

- **Messaging:** `Channel` gains `announcement`, `uploadsEnabled`, `everyoneMayPin`. `ScopeRef` of kind `channel`
  gains `announcement?`; `holds` treats a top-level `message.post` there like `message.post.announcement`.
- `PATCH /api/channels/{channelId}`: `UpdateChannelRequest` gains the three fields, behind `channel.manage`.
- `ChannelSummary` gains the three flags plus `canPost` and `canUpload`; `canPin` follows the switch. The existing
  `ChannelChanged` event tells clients to reload.

## M4b-3c: Default door mode, audio isolation, capacity, room wall

### Behaviour

Decided:

1. **Default door mode and audio isolation** (P-117) become room policies behind `room.policy.manage`, moved from the
   floor plan to `Room`. A new default door mode applies at the next reset; a change to audio isolation applies when
   the room is next empty, so no running call is cut. Default door modes stay limited to rooms whose door mode can
   change (enclosed, no spawn point).
2. **Capacity** (P-110): the most people inside at once, counted live in memory. At the limit nobody walks in or
   knocks, letting people in is refused, and people see that the room is full. Everyone counts, Owners, Admins and
   hosts too; the grace period doesn't pass the limit. No value means no limit. Lowering it below the current count
   removes nobody. Only for rooms entered through doors, like door modes.
3. **Room wall on/off** (P-111). Off archives the wall, as deleting a room does (P-18): readable with its history,
   no new messages. On brings it back with its history.

### Acceptance criteria

- [ ] Given a room with a default door mode changed while people are inside, then the door keeps its live mode and
      takes the new default when the room empties.
- [ ] Given audio isolation changed while people are inside, then their call or proximity doesn't change until the
      room has been empty once.
- [ ] Given a room at capacity, when anyone walks in, knocks or is let in, then it is refused with a plain message;
      given capacity lowered below the count, then nobody is removed.
- [ ] Given the room wall switched off, then it is archived and readable; switched on, then people post again and
      the history is there.
- [ ] Given an instance upgraded to this slice, then every room keeps its door mode and audio isolation from the
      floor plan, has no capacity and keeps its room wall.
- [ ] The M5 editor shows these settings read-only.
- [ ] Accessibility and i18n as in M4b-3a; capacity is a labelled number field.

### Domain and contracts (proposal)

- **World:** `Room` gains `defaultDoorMode`, `audioIsolated`, `capacity: number | null`, `wallEnabled`; a migration
  copies door mode and audio isolation from each published floor plan. `RoomPolicyChanged` carries them.
- **Presence / Meetings:** count occupants per room in memory; new nack code `room-full`.
- **Messaging:** handles `RoomPolicyChanged` for the wall like `RoomDeleted` / a new room, idempotently (ADR-0018).
- The room policy body gains `defaultDoorMode`, `audioIsolated`, `capacity`, `wallEnabled`.

## UI / design

The "Rooms" tab lists each floor's rooms with their switches and fields; the channel settings get the channel
switches. Host-led and private rooms carry a marker (icon **and** label, `Lucide` icon) in the "Rooms on this floor"
list. No new world object is decided; a marker on the door in the world would be a design proposal for `/ui-review`.

Proposed strings (voice per `brand-guide.md` §6):

| Key                        | English                                                        | German                                                                  |
| -------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `room.hostLed`             | Host-led                                                       | Von Hosts geführt                                                       |
| `room.hostLedHint`         | Only this room's hosts open the door and let people in.        | Nur die Hosts dieses Raums öffnen die Tür und lassen rein.              |
| `room.hostLedNoHost`       | Nobody hosts this room yet, so nobody can let people in.       | Noch hostet niemand diesen Raum, also lässt niemand rein.               |
| `room.private`             | Private                                                        | Privat                                                                  |
| `room.privateHint`         | Only invited people walk in. Others knock.                     | Nur Eingeladene gehen rein. Alle anderen klopfen.                       |
| `room.emptyPrivate`        | Nobody is in there to let you in.                              | Da ist niemand, der dich reinlassen kann.                               |
| `room.full`                | This room is full.                                             | Dieser Raum ist voll.                                                   |
| `channel.announcement`     | Announcements only                                             | Nur Ankündigungen                                                       |
| `channel.announcementHint` | Only announcers post. Everyone can react and reply in threads. | Nur Ankündigende posten. Alle können reagieren und im Thread antworten. |
| `channel.uploads`          | Allow files                                                    | Dateien erlauben                                                        |
| `channel.everyoneMayPin`   | Everyone may pin                                               | Alle dürfen anpinnen                                                    |

## Open questions

Local numbers; the lead assigns `P-NN`. Both concern M4b-3a only.

**Q1: Does a private room nobody may enter get a warning?** With nobody holding `room.enter` at the room, nobody walks
in, and an empty private room can't be knocked on (P-107), so the room is unusable.

- (a) Yes, like P-46: a warning when switching private on, and a "Nobody can enter" marker in the "Rooms" tab;
  saving is allowed.
- (b) No warning; the "Rooms" tab only shows the switch.
- **Recommendation:** (a): same pattern as host-led, no extra rule.

**Q2: Which rooms can be private?** Rooms that aren't enclosed or have a spawn point keep their door `open` (meetings
spec §4): people can walk in without a door, or appear inside.

- (a) Only rooms whose door mode can change (enclosed, no spawn point), like door modes and capacity (P-110).
- (b) Any room: path finding blocks every tile of a private room for people without `room.enter`; a spawn point
  inside is skipped for them.
- **Recommendation:** (a): one rule for all door-related policies, and no change to spawning.
