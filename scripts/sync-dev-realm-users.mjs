// Dev stack only (P-104): Keycloak imports docker/keycloak/realm-teamtown.json only into a fresh database, so users
// added to the file later never reach an existing dev Keycloak. This creates the missing ones through the admin REST
// API with the dev admin credentials from docker/compose.dev.yml. It only creates users: existing ones are never
// changed or deleted. Runs after `pnpm stack:up`; never part of the production setup.
import { readFile } from 'node:fs/promises';

const KEYCLOAK = process.env.KEYCLOAK_URL ?? 'http://localhost:8080';
const ADMIN = process.env.KEYCLOAK_ADMIN ?? 'admin';
const ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD ?? 'admin';
const READY_TIMEOUT_MS = 180_000;

const realm = JSON.parse(await readFile(new URL('../docker/keycloak/realm-teamtown.json', import.meta.url), 'utf8'));

async function adminToken() {
  const response = await fetch(`${KEYCLOAK}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: ADMIN,
      password: ADMIN_PASSWORD,
    }),
  });
  if (!response.ok) throw new Error(`Keycloak admin sign-in failed (${response.status})`);
  return (await response.json()).access_token;
}

/** Keycloak needs a while after `up -d`; wait until the realm answers (it's imported before that on a fresh DB). */
async function waitForRealm() {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const ready = await fetch(`${KEYCLOAK}/realms/${realm.realm}`).then(
      (r) => r.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Keycloak didn't answer at ${KEYCLOAK} within ${READY_TIMEOUT_MS / 1000} s`);
}

try {
  await waitForRealm();
  const headers = { Authorization: `Bearer ${await adminToken()}`, 'Content-Type': 'application/json' };
  const usersUrl = `${KEYCLOAK}/admin/realms/${realm.realm}/users`;
  const listed = await fetch(`${usersUrl}?briefRepresentation=true&max=10000`, { headers });
  if (!listed.ok) throw new Error(`Listing users failed (${listed.status})`);
  const existing = new Set((await listed.json()).map((user) => user.username));

  const missing = realm.users.filter((user) => !existing.has(user.username));
  for (const user of missing) {
    const created = await fetch(usersUrl, { method: 'POST', headers, body: JSON.stringify(user) });
    // 409: someone created it in the meantime, which is what we wanted anyway.
    if (!created.ok && created.status !== 409) throw new Error(`Creating ${user.username} failed (${created.status})`);
  }
  console.log(
    missing.length
      ? `Dev Keycloak: added ${missing.length} user(s) from the realm file.`
      : 'Dev Keycloak: all realm users are there.',
  );
} catch (error) {
  console.error(`Couldn't sync the dev realm users: ${error.message}`);
  process.exit(1);
}
