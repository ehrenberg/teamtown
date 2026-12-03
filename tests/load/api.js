// k6 load test of the key REST endpoints: list channels, read and post messages, search.
//
//   pnpm load:api                               (needs `pnpm stack:up` + `pnpm dev`; runs k6 in Docker)
//   pnpm load:api -e VUS=20 -e DURATION=2m
//
// Test data: setup() creates a private channel `load-test-…` as the first configured user; all virtual users post into
// it as that user. teardown() archives the channel and leaves it, so it shows up in nobody's list (like postman/).
import { check, sleep } from 'k6';
import http from 'k6/http';
import { accessToken, API, authHeaders, USERS } from './lib/config.js';

export const options = {
  scenarios: {
    chatting: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS ?? 50),
      duration: __ENV.DURATION ?? '1m',
    },
  },
  // Target: 50 people (P-95), each running the loop below about once a second, far busier than real chat. Limits are
  // about 2x the typical p95 on the dev stack (2026-12-03: list channels 220-274 ms, list messages 219-307 ms, post
  // 381-480 ms, search 189-216 ms; a run on a busy machine reached 630-1120 ms).
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:list channels}': ['p(95)<600'],
    'http_req_duration{name:list messages}': ['p(95)<600'],
    'http_req_duration{name:post message}': ['p(95)<1000'],
    'http_req_duration{name:search messages}': ['p(95)<500'],
    checks: ['rate>0.99'],
  },
};

const owner = USERS[0];

export function setup() {
  const response = http.post(`${API}/channels`, JSON.stringify({ kind: 'private', name: `load-test-${Date.now()}` }), {
    headers: authHeaders(accessToken(owner)),
    tags: { name: 'setup' },
  });
  if (response.status !== 201) throw new Error(`Could not create the test channel (${response.status})`);
  return { channelId: response.json('channelId') };
}

export default function ({ channelId }) {
  const params = (name) => ({ headers: authHeaders(accessToken(owner)), tags: { name } });

  const channels = http.get(`${API}/channels`, params('list channels'));
  check(channels, { 'list channels: 200': (r) => r.status === 200 });

  const posted = http.post(
    `${API}/channels/${channelId}/messages`,
    JSON.stringify({ body: `Load test message ${__VU}-${__ITER}` }),
    params('post message'),
  );
  check(posted, { 'post message: 201': (r) => r.status === 201 });

  const page = http.get(`${API}/channels/${channelId}/messages?limit=50`, params('list messages'));
  check(page, { 'list messages: 200': (r) => r.status === 200 });

  const found = http.get(`${API}/search/messages?q=load`, params('search messages'));
  check(found, { 'search messages: 200': (r) => r.status === 200 });

  sleep(1);
}

export function teardown({ channelId }) {
  const headers = authHeaders(accessToken(owner));
  http.patch(`${API}/channels/${channelId}`, JSON.stringify({ archived: true }), {
    headers,
    tags: { name: 'teardown' },
  });
  // No JSON content type on a body-less DELETE: the server rejects an empty JSON body with 400.
  const left = http.del(`${API}/channels/${channelId}/members/me`, null, {
    headers: { Authorization: headers.Authorization },
    tags: { name: 'teardown' },
  });
  check(left, { 'teardown: left the test channel': (r) => r.status === 204 });
}
