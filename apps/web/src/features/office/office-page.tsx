import { Button } from '@teamtown/ui';
import { buildFloorGrid, tileAt, type TileCoord } from '@teamtown/world-core';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import logoMark from '../../../../../design/brand/logo-mark.svg';
import { useChannels, useFloorPlan, useFloors, useMe } from '../../api/queries.ts';
import { useAuthClient } from '../../app/auth-context.tsx';
import { useCallAudio } from '../../media/use-call-audio.ts';
import { useRealtime } from '../../realtime/realtime-context.tsx';
import { serverClock } from '../../shared/server-clock.ts';
import { usePresenceStore } from '../../stores/presence-store.ts';
import { MessageSquare, Phone } from 'lucide-react';
import { selectPanelOpen, useChatStore } from '../../stores/chat-store.ts';
import { CallAnnouncer, CallPanel, CallSomeoneDialog, IncomingCallDialog, noticeFor } from './calls.tsx';
import { MeetingLogConsentDialog, MeetingLogControls, MyMeetingsButton } from './meeting-log.tsx';
import { useRoomStore } from '../../stores/room-store.ts';
import { useMediaStore } from '../../stores/media-store.ts';
import { CameraToggle, ScreenShareAnnouncer, ScreenShareToggle, VideoGrid } from './video.tsx';
import { ConnectionBadge } from './connection-badge.tsx';
import { ConversationAnnouncer } from './conversation-announcer.tsx';
import { ConversationLockToggle, MicrophoneToggle } from './conversation-controls.tsx';
import { FloorSwitcher } from './floor-switcher.tsx';
import { OfficeNotice } from './office-notice.tsx';
import { PeopleList } from './people-list.tsx';
import { RoomAnnouncer } from './room-announcer.tsx';
import { DoorModeControl, DoorNotice, KnockTray } from './room-controls.tsx';
import { entryTarget, floorRooms } from './rooms.ts';
import { RoomsList } from './rooms-list.tsx';
import { talkToTarget } from './talk-to.ts';
import { useKeyboardWalking } from './use-keyboard-walking.ts';
import { useMyRoom } from './use-my-room.ts';

// Three.js is large; the UI shell renders first and the world loads in a separate chunk.
const WorldScene = lazy(() => import('../../world/world-scene.tsx').then((module) => ({ default: module.WorldScene })));

/** Current tiles of everyone on the floor (where walking avatars are closest to right now). */
function currentTiles(): { readonly me: TileCoord | null; readonly tileOf: (personId: string) => TileCoord | null } {
  const { avatars, myPersonId } = usePresenceStore.getState();
  const now = serverClock.now();
  const tileOf = (id: string) => {
    const avatar = avatars[id];
    if (!avatar) return null;
    return avatar.movement ? tileAt(avatar.movement, now) : avatar.tile;
  };
  return { me: myPersonId ? tileOf(myPersonId) : null, tileOf };
}

function othersTiles(tileOf: (personId: string) => TileCoord | null): TileCoord[] {
  const { avatars, myPersonId } = usePresenceStore.getState();
  return Object.keys(avatars)
    .filter((id) => id !== myPersonId)
    .map(tileOf)
    .filter((tile) => tile !== null);
}

/**
 * The office: header, sidebar, world and media controls. Other features plug in through slots (composed in
 * `app/`): `sidebar` below the rooms (e.g. channels), `sidePanel` as a third column (e.g. the chat, ADR-0033), `headerActions` in the top bar (e.g. search).
 */
export function OfficePage({
  sidebar,
  sidePanel,
  headerActions,
}: {
  readonly sidebar?: ReactNode;
  readonly sidePanel?: ReactNode;
  readonly headerActions?: ReactNode;
}) {
  const { t } = useTranslation();
  const auth = useAuthClient();
  const realtime = useRealtime();
  const me = useMe();
  const floors = useFloors();
  const channels = useChannels();
  const connection = usePresenceStore((state) => state.connection);
  const [selectedFloorId, setSelectedFloorId] = useState<string | null>(null);
  const [closedDoorRoomId, setClosedDoorRoomId] = useState<string | null>(null);
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const chatOpen = useChatStore(selectPanelOpen);

  const floorId = selectedFloorId ?? floors.data?.floors[0]?.floorId ?? null;
  const plan = useFloorPlan(floorId);
  const grid = useMemo(() => {
    if (!plan.data) return null;
    const built = buildFloorGrid(plan.data);
    return built.ok ? built.value : null;
  }, [plan.data]);
  const rooms = useMemo(() => (plan.data ? floorRooms(plan.data) : null), [plan.data]);
  const roomNames = useMemo(() => new Map(rooms?.rooms.map((room) => [room.roomId, room.name])), [rooms]);
  const myRoomId = useMyRoom(rooms?.roomMap ?? null);
  const myRoom = rooms?.rooms.find((room) => room.roomId === myRoomId) ?? null;
  const roomWalls = channels.data?.channels.filter((channel) => channel.kind === 'room') ?? [];
  const myRoomWall = roomWalls.find((channel) => channel.floorId === floorId && channel.roomId === myRoomId);
  const closedDoorRoom = rooms?.rooms.find((room) => room.roomId === closedDoorRoomId) ?? null;
  const doorModeLabels = useMemo(
    () => ({ open: t('room.mode_open'), knock: t('room.mode_knock'), locked: t('room.mode_locked') }),
    [t],
  );

  const requestFullScreen = useCallback(() => {
    useMediaStore.getState().requestFullScreen();
  }, []);
  const videoLabelOf = useCallback((name: string) => t('video.of', { name }), [t]);

  useEffect(() => {
    if (floorId && connection === 'online') void realtime.joinFloor(floorId);
  }, [floorId, connection, realtime]);

  useKeyboardWalking(grid, realtime);
  useCallAudio(realtime);
  const walkTo = useCallback(
    (tile: TileCoord) => {
      void realtime.moveTo(tile).then((result) => {
        const roomId = rooms?.roomMap.roomAt(tile) ?? null;
        setClosedDoorRoomId(!result.ok && result.code === 'door-closed' ? roomId : null);
        // A logged meeting: ask before walking in; "Join" lets the server walk one in (ADR-0027).
        if (!result.ok && result.code === 'consent-required' && roomId) {
          useRoomStore.getState().requestConsent({ roomId, title: null });
        }
      });
    },
    [realtime, rooms],
  );
  const talkTo = useCallback(
    (personId: string) => {
      const { me, tileOf } = currentTiles();
      const them = tileOf(personId);
      if (!grid || !me || !them) return;
      const target = talkToTarget(grid, me, them, othersTiles(tileOf));
      if (target) walkTo(target);
    },
    [grid, walkTo],
  );
  const call = useCallback(
    (personId: string) => {
      void realtime.startCall(personId).then((result) => {
        noticeFor(personId, result);
      });
    },
    [realtime],
  );
  const goToRoom = useCallback(
    (roomId: string) => {
      const { me, tileOf } = currentTiles();
      if (!grid || !rooms || !me) return;
      const target = entryTarget(grid, rooms.roomMap, roomId, me, othersTiles(tileOf));
      if (target) walkTo(target);
    },
    [grid, rooms, walkTo],
  );

  return (
    // The chat panel opens as a third column, so the office stays visible next to it (ADR-0033).
    <div
      className={`grid h-full grid-rows-[56px_1fr] ${chatOpen ? 'grid-cols-[260px_1fr_auto]' : 'grid-cols-[260px_1fr]'}`}
    >
      <header className="col-span-full flex items-center gap-4 border-b border-border-subtle bg-surface-raised px-4">
        <h1 className="flex items-center gap-2.5 font-display text-xl font-semibold">
          <img src={logoMark} alt="" className="size-8" />
          <span>
            Team<span className="text-terracotta-500">Town</span>
          </span>
        </h1>
        {floors.data && (
          <FloorSwitcher floors={floors.data.floors} currentFloorId={floorId} onSelect={setSelectedFloorId} />
        )}
        {headerActions}
        <div className="ml-auto flex items-center gap-3">
          {myRoom?.doorModeAdjustable && <DoorModeControl room={myRoom} />}
          {myRoomWall && myRoom && (
            <Button
              variant="ghost"
              aria-label={t('room.openWallFor', { room: myRoom.name })}
              onClick={() => {
                useChatStore.getState().open(myRoomWall.channelId);
              }}
            >
              <MessageSquare aria-hidden="true" className="size-4" />
              {t('room.openWall')}
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              setCallDialogOpen(true);
            }}
          >
            <Phone aria-hidden="true" className="size-4" />
            {t('call.callSomeone')}
          </Button>
          <ConnectionBadge />
          {me.data && (
            <span
              role="img"
              aria-label={t('office.signedInAs', { name: me.data.displayName })}
              title={me.data.displayName}
              className="grid size-8 place-items-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: me.data.avatarColor }}
            >
              {me.data.displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <Button variant="ghost" onClick={() => void auth.signOut()}>
            {t('auth.signOut')}
          </Button>
        </div>
      </header>

      <aside className="overflow-y-auto border-r border-border-subtle bg-surface-sunken p-4">
        <CallPanel
          onAddSomeone={() => {
            setCallDialogOpen(true);
          }}
        />
        <ScreenShareAnnouncer />
        <KnockTray roomId={myRoomId} roomName={myRoom?.name ?? ''} />
        <PeopleList onTalkTo={talkTo} onCall={call} />
        {rooms && floorId && (
          <RoomsList
            rooms={rooms.rooms}
            floorId={floorId}
            roomWalls={roomWalls}
            roomMap={rooms.roomMap}
            myRoomId={myRoomId}
            onGoTo={goToRoom}
          />
        )}
        {sidebar}
        <ConversationAnnouncer />
        <RoomAnnouncer myRoomId={myRoomId} roomNames={roomNames} />
        <CallAnnouncer />
        <div className="mt-6">
          <MyMeetingsButton roomNames={roomNames} />
        </div>
        <p className="mt-4 text-xs text-text-secondary">{t('office.walkHint')}</p>
      </aside>

      <main className="relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_40%,var(--color-surface-raised)_0%,var(--color-cream)_55%,var(--color-neutral-100)_100%)]">
        {plan.isError || floors.isError ? (
          <p role="alert" className="p-8 text-text-secondary">
            {t('office.loadError')}
          </p>
        ) : plan.data ? (
          <Suspense fallback={<p className="p-8 text-text-secondary">{t('office.loading')}</p>}>
            <WorldScene
              plan={plan.data}
              label={t('app.worldLabel')}
              onTileSelected={walkTo}
              doorModeLabels={doorModeLabels}
              loggedLabel={t('log.logged')}
              videoLabelOf={videoLabelOf}
              onWallScreenSelected={requestFullScreen}
            />
          </Suspense>
        ) : (
          <p className="p-8 text-text-secondary">{t('office.loading')}</p>
        )}
        <VideoGrid />
        {/* Media controls float above the world, like in meeting apps; the header keeps navigation. */}
        <div
          role="group"
          aria-label={t('media.controls')}
          className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-md bg-surface-raised/95 p-1.5 whitespace-nowrap shadow-raised"
        >
          <MicrophoneToggle />
          <CameraToggle />
          <ScreenShareToggle />
          <ConversationLockToggle />
          <MeetingLogControls room={myRoom} />
        </div>
        <OfficeNotice />
        {closedDoorRoom && (
          <DoorNotice
            room={closedDoorRoom}
            onDismiss={() => {
              setClosedDoorRoomId(null);
            }}
          />
        )}
      </main>
      {sidePanel}
      <CallSomeoneDialog open={callDialogOpen} onOpenChange={setCallDialogOpen} />
      <IncomingCallDialog />
      <MeetingLogConsentDialog roomNames={roomNames} />
    </div>
  );
}
