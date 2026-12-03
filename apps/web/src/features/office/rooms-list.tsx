import { tileAt, type RoomMap } from '@teamtown/world-core';
import type { ChannelSummary } from '@teamtown/contracts';
import { AtSign } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useListFormat } from '../../lib/list-format.ts';
import { useRealtime } from '../../realtime/realtime-context.tsx';
import { serverClock } from '../../shared/server-clock.ts';
import { usePresenceStore } from '../../stores/presence-store.ts';
import { useChatStore } from '../../stores/chat-store.ts';
import { myKnock, useRoomStore } from '../../stores/room-store.ts';
import { DOOR_MODE_ICONS } from './room-controls.tsx';
import { reportFailure } from './office-errors.ts';
import type { RoomInfo } from './rooms.ts';

const POLL_MS = 500;
const LINK_BUTTON =
  'min-h-6 rounded-sm px-1.5 py-0.5 text-xs font-medium text-text-link hover:bg-neutral-100 disabled:opacity-50';

/** Who is in which room, polled, because walking changes rooms without any event. */
function useOccupancy(roomMap: RoomMap): Readonly<Record<string, readonly string[]>> {
  const [occupancy, setOccupancy] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const update = () => {
      const now = serverClock.now();
      const next: Record<string, string[]> = {};
      for (const avatar of Object.values(usePresenceStore.getState().avatars)) {
        const roomId = roomMap.roomAt(avatar.movement ? tileAt(avatar.movement, now) : avatar.tile);
        if (roomId) next[roomId] = [...(next[roomId] ?? []), avatar.personId];
      }
      setOccupancy((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
    };
    update();
    const timer = setInterval(update, POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [roomMap]);

  return occupancy;
}

/** Non-spatial view of the rooms (principle "spatial is optional"): door modes, who is inside, go there, knock. */
export function RoomsList({
  rooms,
  floorId,
  roomWalls,
  roomMap,
  myRoomId,
  onGoTo,
}: {
  readonly rooms: readonly RoomInfo[];
  readonly floorId: string;
  readonly roomWalls: readonly ChannelSummary[];
  readonly roomMap: RoomMap;
  readonly myRoomId: string | null;
  readonly onGoTo: (roomId: string) => void;
}) {
  const { t } = useTranslation();
  const realtime = useRealtime();
  const avatars = usePresenceStore((state) => state.avatars);
  const myPersonId = usePresenceStore((state) => state.myPersonId);
  const iAmHere = usePresenceStore((state) => state.myPersonId !== null && state.myPersonId in state.avatars);
  const doorModes = useRoomStore((state) => state.doorModes);
  const loggedRooms = useRoomStore((state) => state.loggedRooms);
  const waitingFor = useRoomStore((state) => myKnock(state.knocks, myPersonId));
  const occupancy = useOccupancy(roomMap);
  const listFormat = useListFormat();
  const sorted = [...rooms].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section aria-labelledby="rooms-heading" className="mt-6 flex flex-col gap-2">
      <h2 id="rooms-heading" className="font-display text-xs font-semibold tracking-wide text-text-secondary uppercase">
        {t('room.rooms')}
      </h2>
      <ul className="flex flex-col gap-1">
        {sorted.map((room) => {
          const mode = doorModes[room.roomId] ?? 'open';
          const Icon = DOOR_MODE_ICONS[mode];
          const inside = occupancy[room.roomId] ?? [];
          const isMine = room.roomId === myRoomId;
          const waitingHere = waitingFor?.roomId === room.roomId;
          const names = inside.map((id) => avatars[id]?.displayName ?? '').filter(Boolean);
          const wall = roomWalls.find((channel) => channel.floorId === floorId && channel.roomId === room.roomId);
          return (
            <li key={room.roomId} className="rounded-sm px-2 py-1.5 text-sm hover:bg-surface-raised">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {room.name}
                  {isMine && <span className="font-normal text-text-secondary"> ({t('office.you')})</span>}
                </span>
                {room.doorModeAdjustable && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-text-secondary">
                    <Icon aria-hidden="true" className="size-3.5" />
                    {t(`room.mode_${mode}`)}
                  </span>
                )}
              </div>
              {loggedRooms.includes(room.roomId) && (
                <p className="text-xs font-semibold text-terracotta-900">{t('log.logged')}</p>
              )}
              <p className="truncate text-xs text-text-secondary">
                {names.length > 0 ? listFormat(names) : t('room.occupants', { count: 0 })}
              </p>
              <div className="mt-1 flex items-center gap-1">
                {wall && (
                  <button
                    type="button"
                    aria-label={t('room.openWallFor', { room: room.name })}
                    onClick={() => {
                      useChatStore.getState().open(wall.channelId);
                    }}
                    className={LINK_BUTTON}
                  >
                    {t('room.openWall')}
                  </button>
                )}
                {wall && wall.mentionCount > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-espresso px-1.5 text-xs font-semibold text-cream">
                    <AtSign aria-hidden="true" className="size-3" />
                    {wall.mentionCount}
                    <span className="sr-only">{t('chat.mentions', { count: wall.mentionCount })}</span>
                  </span>
                )}
                {wall && wall.unreadCount > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-action-primary px-1.5 text-xs font-semibold text-white">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />
                    {wall.unreadCount}
                    <span className="sr-only">{t('chat.unread', { count: wall.unreadCount })}</span>
                  </span>
                )}
                {!isMine && (
                  <>
                    {/* Also offered for closed rooms: whoever just left may return within the grace period. */}
                    <button
                      type="button"
                      // The name starts with the visible label (WCAG 2.5.3): "Go there: Elbe".
                      aria-label={t('room.goTo', { room: room.name })}
                      disabled={!iAmHere}
                      onClick={() => {
                        onGoTo(room.roomId);
                      }}
                      className={LINK_BUTTON}
                    >
                      {t('room.goThere')}
                    </button>
                    {waitingHere ? (
                      <button
                        type="button"
                        onClick={() => void realtime.cancelKnock(waitingFor.knockId).then(reportFailure)}
                        className={LINK_BUTTON}
                      >
                        {t('room.cancelKnock')}
                      </button>
                    ) : (
                      mode === 'knock' &&
                      inside.length > 0 &&
                      !waitingFor && (
                        <button
                          type="button"
                          aria-label={t('room.knockOn', { room: room.name })}
                          onClick={() => void realtime.knockOnRoom(room.roomId).then(reportFailure)}
                          className={LINK_BUTTON}
                        >
                          {t('room.knock')}
                        </button>
                      )
                    )}
                  </>
                )}
              </div>
              {waitingHere && <p className="mt-1 text-xs">{t('room.waiting', { room: room.name })}</p>}
            </li>
          );
        })}
      </ul>
      <KnockResult rooms={rooms} />
    </section>
  );
}

/** The answer to one's own knock, visible until the next knock. */
function KnockResult({ rooms }: { readonly rooms: readonly RoomInfo[] }) {
  const { t } = useTranslation();
  const myPersonId = usePresenceStore((state) => state.myPersonId);
  const result = useRoomStore((state) => state.lastKnockResult);
  if (result?.requester !== myPersonId) return null;
  const room = rooms.find((r) => r.roomId === result.roomId)?.name ?? '';
  return <p className="text-xs text-text-secondary">{t(`room.result_${result.outcome}`, { room })}</p>;
}
