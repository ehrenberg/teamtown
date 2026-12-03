import { decodeClientCommand, encodeMessage } from '@teamtown/contracts';
import { describe, expect, it } from 'vitest';
import { decodeEvent, encodeCommand } from './msgpack.js';

// The load tests' own codec must stay byte-compatible with the contracts' codec (@msgpack/msgpack + Zod).
describe('k6 MessagePack codec', () => {
  const commands = [
    { t: 'Authenticate', id: 'auth', p: { accessToken: 'x'.repeat(1200) } },
    { t: 'JoinFloor', id: 'join', p: { floorId: 'ground-floor' } },
    { t: 'MoveTo', id: 'm1', p: { target: { x: 27, y: 0 } } },
    { t: 'Ping', p: { clientTime: 1_796_000_000_123 } },
  ];

  it.each(commands)('encodes $t so the server accepts it', (command) => {
    const decoded = decodeClientCommand(new Uint8Array(encodeCommand(command)));
    expect(decoded).toEqual({ ok: true, value: command });
  });

  it('decodes server events the contracts encode', () => {
    const event = {
      t: 'FloorSnapshot',
      p: {
        floorId: 'ground-floor',
        avatars: Array.from({ length: 20 }, (_, i) => ({
          personId: `person-${i}`,
          displayName: 'Grüße 🎉 Ölfass',
          avatarColor: 'teal',
          tile: { x: i, y: i - 10 },
          movement:
            i % 2
              ? null
              : { from: { x: 0, y: 0 }, path: [{ x: 1, y: 2 }], startedAt: 1.5e12, speedTilesPerSecond: 2.5 },
        })),
        conversations: [],
        doorModes: [],
        roomCalls: [],
        onCall: [],
        cameraOn: [],
        loggedRooms: [],
        note: 'x'.repeat(70_000),
        big: [-1, -33, -200, -70_000, 255, 65_535, 70_000, 2 ** 40, true, false, null],
      },
    };
    const bytes = encodeMessage(event);
    expect(decodeEvent(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))).toEqual(event);
  });

  it('round-trips its own encoding', () => {
    const value = { t: 'X', p: { n: [-5, -40, -100_000, 300, 3.25, 'ä'.repeat(40)] } };
    expect(decodeEvent(encodeCommand(value))).toEqual(value);
  });

  it('returns null for a frame that is not MessagePack', () => {
    expect(decodeEvent(new Uint8Array([0xc1]).buffer)).toBeNull();
  });
});
