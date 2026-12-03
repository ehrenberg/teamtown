// Shared settings and sign-in for the k6 load tests (docs/engineering/testing-strategy.md, "Load tests").
// Defaults target the local dev stack (`pnpm stack:up` + `pnpm dev`); override with `k6 run -e NAME=value`.
import http from 'k6/http';

const env = (name, fallback) => __ENV[name] ?? fallback;

export const SERVER = env('SERVER', 'http://localhost:3000');
export const API = `${SERVER}/api`;
export const TOKEN_URL = env('TOKEN_URL', 'http://localhost:8080/realms/teamtown/protocol/openid-connect/token');
/** The dev realm's password-grant client; it exists only in docker/keycloak/realm-teamtown.json (see postman/). */
const CLIENT_ID = env('CLIENT_ID', 'teamtown-api-tests');

/** How many `loadtest-NNN` people the dev realm has (docker/keycloak/realm-teamtown.json, password `loadtest`). */
const LOADTEST_PEOPLE = 50;

/**
 * Who the virtual users sign in as. Default: `loadtest-001…050`. `LOAD_USERS` overrides it with `name:password`
 * pairs, comma-separated. Virtual user n uses entry n mod length; more virtual users than people share an identity
 * (and so an avatar).
 */
export const USERS = __ENV.LOAD_USERS
  ? __ENV.LOAD_USERS.split(',').map((pair) => {
      const [username, password] = pair.split(':');
      return { username, password };
    })
  : Array.from({ length: LOADTEST_PEOPLE }, (_, i) => ({
      username: `loadtest-${String(i + 1).padStart(3, '0')}`,
      password: 'loadtest',
    }));

export const userForVu = (vu) => USERS[(vu - 1) % USERS.length];

const tokens = new Map();

/** Password grant against the dev realm, cached per virtual user until shortly before expiry. */
export function accessToken(user) {
  const cached = tokens.get(user.username);
  if (cached && Date.now() < cached.expiresAt - 30_000) return cached.token;
  const response = http.post(
    TOKEN_URL,
    { grant_type: 'password', client_id: CLIENT_ID, username: user.username, password: user.password },
    { tags: { name: 'keycloak token' }, responseType: 'text' },
  );
  if (response.status !== 200) throw new Error(`Sign-in as ${user.username} failed (${response.status})`);
  const body = response.json();
  tokens.set(user.username, { token: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 });
  return body.access_token;
}

export const authHeaders = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
