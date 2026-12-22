import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import test from "node:test";
import { API, call, db, newIp, openTable, phone, pkce, redis, signedInHost, tableWith, waitFor } from "./helpers.mts";

/** The code /auth/callback leaves in Redis once Google has confirmed the user. */
async function googleCode(challenge: string, profile = { sub: "google-sub-1", email: "player@example.com", name: "Pat" }) {
  const code = randomBytes(32).toString("hex");
  await redis.set(`oauth-code:${code}`, JSON.stringify({ ...profile, challenge }), { EX: 60 });
  return code;
}

test("health reports Redis, Postgres and every engine", async () => {
  const response = await call("/health");
  assert.equal(response.status, 200);
  assert.deepEqual(response.json, { ok: true, redis: true, postgres: true, poker: true, backgammon: true, dice: true, tiles: true });
});

test("/auth/host refuses a missing, malformed or unknown token", async () => {
  assert.equal((await call("/auth/host")).status, 401);
  assert.equal((await call("/auth/host", { headers: { authorization: "Token abc" } })).status, 401);
  assert.equal((await call("/auth/host", { headers: { authorization: `Bearer ${randomBytes(32).toString("hex")}` } })).status, 401);
});

test("/auth/host answers a signed-in host with their email and name", async () => {
  const host = await signedInHost("someone@example.com");
  const response = await call("/auth/host", { headers: host.auth });
  assert.equal(response.status, 200);
  assert.deepEqual(response.json, { email: "someone@example.com", name: "Test Host" });
});

test("Google sign-in starts only with the app's return link and a PKCE challenge", async () => {
  const { challenge } = pkce();
  const ip = newIp();
  const bad = await call(`/auth/google?challenge=${challenge}&return=${encodeURIComponent("https://evil.example/auth")}`, { ip, redirect: "manual" });
  assert.equal(bad.status, 400);
  const noChallenge = await call("/auth/google", { ip: newIp(), redirect: "manual" });
  assert.equal(noChallenge.status, 400);

  const ok = await call(`/auth/google?challenge=${challenge}`, { ip: newIp(), redirect: "manual" });
  assert.equal(ok.status, 302);
  const location = new URL(ok.headers.get("location") ?? "");
  assert.equal(location.origin, "https://accounts.google.com");
  assert.equal(location.searchParams.get("client_id"), "test-client.apps.googleusercontent.com");
  const state = location.searchParams.get("state") ?? "";
  assert.match(state, /^[a-f0-9]{32}$/);
  const pending = JSON.parse((await redis.get(`oauth:${state}`)) ?? "null");
  assert.deepEqual(pending, { back: "shulchan://auth", challenge });
});

test("saying no at Google sends the web app back to its own page, without a code", async () => {
  const { challenge } = pkce();
  const back = `${new URL(API).origin}/play/auth`;
  const start = await call(`/auth/google?${new URLSearchParams({ challenge, return: back })}`, { ip: newIp(), redirect: "manual" });
  assert.equal(start.status, 302);
  const state = new URL(start.headers.get("location") ?? "").searchParams.get("state") ?? "";
  const refused = await call(`/auth/callback?error=access_denied&state=${state}`, { redirect: "manual" });
  assert.equal(refused.status, 302);
  assert.equal(refused.headers.get("location"), back);
});

test("Google sign-in is limited per address", async () => {
  const ip = newIp();
  const { challenge } = pkce();
  for (let i = 0; i < 3; i++) {
    assert.equal((await call(`/auth/google?challenge=${challenge}`, { ip, redirect: "manual" })).status, 302);
  }
  const over = await call(`/auth/google?challenge=${challenge}`, { ip, redirect: "manual" });
  assert.equal(over.status, 429);
  // Another address is not affected.
  assert.equal((await call(`/auth/google?challenge=${challenge}`, { redirect: "manual" })).status, 302);
});

test("the Google callback refuses an unknown or reused state", async () => {
  const response = await call(`/auth/callback?code=abc&state=${randomBytes(16).toString("hex")}`, { redirect: "manual" });
  assert.equal(response.status, 400);
});

test("a sign-in code is redeemed once, and only with the matching verifier", async () => {
  const { verifier, challenge } = pkce();
  const wrong = pkce().verifier;

  const code = await googleCode(challenge);
  const stolen = await call("/auth/session", { body: { code, verifier: wrong } });
  assert.equal(stolen.status, 401);
  // A wrong verifier burns the code, so whoever caught it can't keep guessing.
  assert.equal((await call("/auth/session", { body: { code, verifier } })).status, 401);

  const fresh = await googleCode(challenge);
  const session = await call("/auth/session", { body: { code: fresh, verifier } });
  assert.equal(session.status, 200);
  assert.equal(session.json.email, "player@example.com");
  assert.equal(session.json.name, "Pat");
  assert.match(session.json.token, /^[a-f0-9]{64}$/);
  assert.equal((await call("/auth/session", { body: { code: fresh, verifier } })).status, 401);

  const host = await call("/auth/host", { headers: { authorization: `Bearer ${session.json.token}` } });
  assert.equal(host.status, 200);
  assert.equal(host.json.email, "player@example.com");
});

test("/auth/session refuses a malformed body", async () => {
  assert.equal((await call("/auth/session", { body: {} })).status, 400);
  assert.equal((await call("/auth/session", { body: { code: "short", verifier: pkce().verifier } })).status, 400);
  assert.equal((await call("/auth/session", { body: { code: randomBytes(32).toString("hex"), verifier: "x" } })).status, 400);
});

test("Apple sign-in refuses a malformed identity token without calling Apple", async () => {
  assert.equal((await call("/auth/apple", { body: {} })).status, 400);
  const nonce = randomBytes(32).toString("hex");
  assert.equal((await call("/auth/apple", { body: { identityToken: "not-a-jwt-but-long-enough", nonce } })).status, 401);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const wrongIssuer = `${encode({ alg: "RS256", kid: "k" })}.${encode({ iss: "https://evil.example", aud: "com.loochka", sub: "x", exp: 9e9 })}.c2ln`;
  assert.equal((await call("/auth/apple", { body: { identityToken: wrongIssuer, nonce } })).status, 401);
  const expired = `${encode({ alg: "RS256", kid: "k" })}.${encode({ iss: "https://appleid.apple.com", aud: "com.loochka", sub: "x", exp: 1 })}.c2ln`;
  assert.equal((await call("/auth/apple", { body: { identityToken: expired, nonce } })).status, 401);
  const noneAlg = `${encode({ alg: "none" })}.${encode({ iss: "https://appleid.apple.com", aud: "com.loochka", sub: "x", exp: 9e9 })}.`;
  assert.equal((await call("/auth/apple", { body: { identityToken: noneAlg, nonce } })).status, 401);
});

test("deleting the account tells whoever is at the host's table that it closed", async () => {
  const { table, others } = await tableWith(["Guest"]);
  const guest = await phone(table, others[0]!);
  const closed = waitFor(guest.socket, "closed");
  assert.equal((await call("/auth/account", { method: "DELETE", headers: table.host.auth })).status, 200);
  assert.deepEqual(await closed, { reason: "deleted" });
});

test("deleting the account signs the host out and closes their tables", async () => {
  assert.equal((await call("/auth/account", { method: "DELETE" })).status, 401);
  const table = await openTable();
  const response = await call("/auth/account", { method: "DELETE", headers: table.host.auth });
  assert.equal(response.status, 200);
  assert.deepEqual(response.json, { ok: true });
  assert.equal((await call("/auth/host", { headers: table.host.auth })).status, 401);
  assert.equal((await call(`/api/games/${table.gameId}`, { headers: { "x-table-password": table.password } })).status, 404);
  assert.equal((await call("/api/games", { body: { kind: "poker", smallBlind: 5, buyIn: 500 }, headers: table.host.auth })).status, 401);
});

test("a sign-in is kept in Postgres for 30 days, as a hash of the token, and not in Redis", async () => {
  const { verifier, challenge } = pkce();
  const code = await googleCode(challenge, { sub: "google-sub-30", email: "thirty@example.com", name: "Thirty" });
  const session = await call("/auth/session", { body: { code, verifier } });
  assert.equal(session.status, 200);
  const token: string = session.json.token;
  assert.equal(await redis.get(`host:${token}`), null);
  const hash = createHash("sha256").update(token).digest("hex");
  const rows = await db.query<{ email: string; days: number }>(
    "SELECT email, extract(epoch FROM expires_at - now()) / 86400 AS days FROM host_sessions WHERE token_hash = $1",
    [hash],
  );
  assert.equal(rows.rows[0]?.email, "thirty@example.com");
  assert.ok(Number(rows.rows[0]?.days) > 29.9 && Number(rows.rows[0]?.days) <= 30);
  const none = await db.query("SELECT 1 FROM host_sessions WHERE token_hash = $1", [token]);
  assert.equal(none.rowCount, 0);
});

test("Apple sign-in needs the nonce whose hash Apple wrote into the token", async () => {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const nonce = randomBytes(32).toString("hex");
  const token = (claims: object) => `${encode({ alg: "RS256", kid: "k" })}.${encode({ iss: "https://appleid.apple.com", aud: "com.loochka", sub: "x", exp: 9e9, ...claims })}.c2ln`;
  // No nonce at all is refused before the token is read.
  assert.equal((await call("/auth/apple", { body: { identityToken: token({}) } })).status, 400);
  // A token caught on the way, sent with a nonce of the thief's own, does not match.
  const other = createHash("sha256").update(randomBytes(32).toString("hex")).digest("hex");
  const replayed = await call("/auth/apple", { body: { identityToken: token({ nonce: other }), nonce } });
  assert.equal(replayed.status, 401);
  assert.equal(replayed.json.code, "apple-refused");
});

test("logging out ends this device's sign-in on the server, and only this one", async () => {
  const phone = await signedInHost("two-phones@example.com");
  const tablet = await signedInHost("two-phones@example.com");
  const out = await call("/auth/logout", { method: "POST", headers: phone.auth });
  assert.equal(out.status, 200);
  assert.equal((await call("/auth/host", { headers: phone.auth })).status, 401);
  assert.equal((await call("/auth/host", { headers: tablet.auth })).status, 200);
  // Logging out twice, or without a token, still answers ok.
  assert.equal((await call("/auth/logout", { method: "POST", headers: phone.auth })).status, 200);
  assert.equal((await call("/auth/logout", { method: "POST" })).status, 200);
});

const REVIEW = { username: "reviewer", password: "review-password-for-tests" };

test("the review account signs in with its username and password, and gets a host session", async () => {
  const response = await call("/auth/password", { ip: newIp(), body: { username: "Reviewer ", password: REVIEW.password } });
  assert.equal(response.status, 200);
  assert.match(response.json.token, /^[a-f0-9]{64}$/);
  assert.equal(response.json.email, "reviewer");
  assert.equal(response.json.name, "Store Reviewer");
  const host = await call("/auth/host", { headers: { authorization: `Bearer ${response.json.token}` } });
  assert.deepEqual(host.json, { email: "reviewer", name: "Store Reviewer" });
  // Only an Argon2id hash is stored, never the password.
  const stored = await db.query("SELECT password_hash FROM password_accounts WHERE username = 'reviewer'");
  assert.match(stored.rows[0].password_hash, /^\$argon2id\$/);
  assert.ok(!JSON.stringify(stored.rows).includes(REVIEW.password));
});

test("a wrong password and an unknown username get the same answer", async () => {
  const wrongPassword = await call("/auth/password", { ip: newIp(), body: { username: REVIEW.username, password: "not-it" } });
  const unknownUser = await call("/auth/password", { ip: newIp(), body: { username: "nobody-here", password: REVIEW.password } });
  const malformed = await call("/auth/password", { ip: newIp(), body: { username: "has@sign", password: "x" } });
  for (const response of [wrongPassword, unknownUser, malformed]) {
    assert.equal(response.status, 401);
    assert.deepEqual(response.json, { error: "Wrong username or password", code: "sign-in-wrong" });
  }
});

test("password sign-in counts toward the per-address sign-in limit", async () => {
  const ip = newIp();
  for (let i = 0; i < 3; i++) {
    assert.equal((await call("/auth/password", { ip, body: { username: "nobody-here", password: "x" } })).status, 401);
  }
  const over = await call("/auth/password", { ip, body: REVIEW });
  assert.equal(over.status, 429);
  assert.equal(over.json.code, "sign-in-attempts");
});

test("repeated misses lock a username from that address, even with the right password", async () => {
  const ip = newIp();
  await redis.set(`pwsignin-fail:${REVIEW.username}:${ip}`, "5", { EX: 60 });
  assert.equal((await call("/auth/password", { ip, body: { ...REVIEW, password: "still-wrong" } })).status, 401);
  assert.equal((await call("/auth/password", { ip: newIp(), body: REVIEW })).status, 200, "another address still gets in");
  await redis.del(`signin:${ip}`);
  const locked = await call("/auth/password", { ip, body: REVIEW });
  assert.equal(locked.status, 429);
  await redis.del([`pwsignin-fail:${REVIEW.username}:${ip}`, `pwsignin-lock:${REVIEW.username}:${ip}`]);
});

test("deleting the review account signs it out and closes its tables, and it can sign in again", async () => {
  const first = await call("/auth/password", { ip: newIp(), body: REVIEW });
  const auth = { authorization: `Bearer ${first.json.token}` };
  const opened = await call("/api/games", { headers: auth, body: { kind: "poker", smallBlind: 5, buyIn: 500 } });
  assert.equal(opened.status, 201);
  assert.equal((await call("/auth/account", { method: "DELETE", headers: auth })).status, 200);
  assert.equal((await call("/auth/host", { headers: auth })).status, 401);
  const tables = await db.query("SELECT id FROM tables WHERE record->>'hostEmail' = 'reviewer'");
  assert.equal(tables.rowCount, 0);
  assert.equal((await call("/auth/password", { ip: newIp(), body: REVIEW })).status, 200);
});
