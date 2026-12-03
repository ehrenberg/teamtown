// k6 load test: simulated colleagues connect to the realtime gateway, join one floor and walk around.
//
//   pnpm load:realtime                          (needs `pnpm stack:up` + `pnpm dev`; runs k6 in Docker)
//   pnpm load:realtime -e VUS=20 -e DURATION=2m -e FLOOR=ground-floor
//
// Privacy (ADR-0012): the test measures latencies and counts, never who stood where. It doesn't print, tag or keep
// positions, paths or person IDs; target tiles are random and only ever sent to the server.
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { clearInterval, setInterval, setTimeout } from 'k6/timers';
import { WebSocket } from 'k6/websockets';
import { accessToken, SERVER, userForVu } from './lib/config.js';
import { decodeEvent, encodeCommand } from './lib/msgpack.js';

// Protocol constants from packages/contracts/src/realtime/messages.ts (REALTIME_PATH, REALTIME_SUBPROTOCOL).
const REALTIME_URL = `${SERVER.replace(/^http/, 'ws')}/realtime`;
const SUBPROTOCOL = 'teamtown.v1';

const FLOOR = __ENV.FLOOR ?? 'ground-floor';
const SESSION_SECONDS = Number(__ENV.SESSION_SECONDS ?? 30);
const MOVE_INTERVAL_MS = Number(__ENV.MOVE_INTERVAL_MS ?? 2000);
const PING_INTERVAL_MS = 5000;
/** Where walkers pick targets: the open space of the seeded ground floor (x 0–27, y 0–20), inside its walls. */
const AREA = { x: 1, y: 1, width: 26, height: 19 };

const joinTime = new Trend('realtime_join_ms', true);
const moveAck = new Trend('realtime_move_ack_ms', true);
const pingRtt = new Trend('realtime_ping_rtt_ms', true);
const presenceEvents = new Counter('realtime_presence_events');
const unreachable = new Counter('realtime_move_unreachable');
const failures = new Rate('realtime_failures');

export const options = {
  scenarios: {
    walkers: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS ?? 50),
      duration: __ENV.DURATION ?? '1m',
      gracefulStop: `${SESSION_SECONDS + 5}s`,
    },
  },
  // Target: 50 people on one floor (P-95). Limits are about 2-3x the p95 measured on the dev stack (2026-12-03: join
  // 117-125 ms, move answer 22-61 ms, ping 6-15 ms), so machine noise passes and real regressions fail.
  thresholds: {
    realtime_failures: ['rate<0.01'],
    realtime_join_ms: ['p(95)<300'],
    realtime_move_ack_ms: ['p(95)<150'],
    realtime_ping_rtt_ms: ['p(95)<100'],
    checks: ['rate>0.99'],
  },
};

const randomTile = () => ({
  x: AREA.x + Math.floor(Math.random() * AREA.width),
  y: AREA.y + Math.floor(Math.random() * AREA.height),
});

export default function () {
  const token = accessToken(userForVu(__VU));
  const ws = new WebSocket(REALTIME_URL, SUBPROTOCOL);
  ws.binaryType = 'arraybuffer';

  let counter = 0;
  const pendingMoves = new Map();
  const timers = [];
  let joinStartedAt = 0;
  let joined = false;
  const send = (command) => ws.send(encodeCommand(command));

  const walk = () => {
    const id = `m${++counter}`;
    pendingMoves.set(id, Date.now());
    send({ t: 'MoveTo', id, p: { target: randomTile() } });
  };

  ws.onopen = () => send({ t: 'Authenticate', id: 'auth', p: { accessToken: token } });

  ws.onmessage = (message) => {
    const event = decodeEvent(message.data);
    if (!event) {
      failures.add(1);
      return;
    }
    switch (event.t) {
      case 'Authenticated':
        joinStartedAt = Date.now();
        send({ t: 'JoinFloor', id: 'join', p: { floorId: FLOOR } });
        break;
      case 'FloorSnapshot':
        joined = true;
        joinTime.add(Date.now() - joinStartedAt);
        failures.add(0);
        timers.push(setInterval(walk, MOVE_INTERVAL_MS));
        timers.push(setInterval(() => send({ t: 'Ping', p: { clientTime: Date.now() } }), PING_INTERVAL_MS));
        break;
      case 'Ack': {
        const sentAt = pendingMoves.get(event.p.id);
        if (sentAt !== undefined) {
          moveAck.add(Date.now() - sentAt);
          pendingMoves.delete(event.p.id);
          failures.add(0);
        }
        break;
      }
      case 'Nack':
        pendingMoves.delete(event.p.id);
        // A random tile can be furniture or out of reach: expected, counted apart. Anything else is a failure.
        if (event.p.code === 'unreachable') unreachable.add(1);
        else failures.add(1, { code: event.p.code });
        break;
      case 'Pong':
        pingRtt.add(Date.now() - event.p.clientTime);
        break;
      case 'AvatarJoined':
      case 'AvatarLeft':
      case 'AvatarPathStarted':
        presenceEvents.add(1);
        break;
      default:
        break;
    }
  };

  ws.onerror = () => failures.add(1);

  ws.onclose = () => {
    timers.forEach(clearInterval);
    check(joined, { 'joined the floor': (value) => value });
  };

  setTimeout(() => ws.close(), SESSION_SECONDS * 1000);
}
