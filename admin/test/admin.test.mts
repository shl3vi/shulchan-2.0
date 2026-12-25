import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readAdmins } from "../src/auth.js";
import { readIdToken } from "../src/google.js";
import { readPasswordSignIn } from "../src/password.js";
import { fakeModerator, freshDatabase, openTable, report, startSite, supportMessage } from "./site.mjs";

const ADMIN = "admin@example.com";
let site: Awaited<ReturnType<typeof startSite>>;
let session = "";
let url = "";
const NOTE = "'); DROP TABLE reports; --";
const SUPPORT_TEXT = "'); DROP TABLE support_messages; --\nThanks";
const LOGIN = { username: "boss", password: "a test password" };

const cookieOf = (response: Response, name: string) =>
  response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${name}=`))?.split(";")[0] ?? "";
const open = (path: string, cookie = "", init: RequestInit = {}) =>
  fetch(`${site.address}${path}`, { redirect: "manual", ...init, headers: { cookie } });

async function signIn(email: string) {
  const started = await open("/auth/google");
  const state = cookieOf(started, "__Host-admin-state");
  return open(`/auth/callback?${new URLSearchParams({ state: state.split("=")[1]!, code: email })}`, state);
}

async function list(query: Record<string, string> = {}) {
  const response = await open(`/api/reports?${new URLSearchParams(query)}`, session);
  assert.equal(response.status, 200);
  const body = (await response.json()) as { reports: { id: string }[]; total: number; page: number; pages: number };
  return { ...body, ids: body.reports.map((each) => each.id) };
}

before(async () => {
  const database = await freshDatabase("shulchan_admin_test");
  const { writer } = database;
  url = database.url;
  await report(writer, { id: "old", reported: "Dana", reason: "camera", at: "2026-12-01T10:00:00Z" });
  await report(writer, { id: "new", reported: "bob", reporter: "Zoe", reason: "name", at: "2026-12-03T10:00:00Z", table: "777", note: NOTE });
  await report(writer, { id: "mid", reported: "100% me", reason: "microphone", at: "2026-12-02T10:00:00Z", key: "deadbeef-bbbb-4bbb-8bbb-bbbbbbbbbbbb" });
  await supportMessage(writer, { id: "first", name: "Dana", email: "dana@example.com", message: "It froze at 50%", at: "2026-12-01T10:00:00Z" });
  await supportMessage(writer, { id: "second", name: "avi", email: "z@example.com", category: "suggestion", message: SUPPORT_TEXT, at: "2026-12-02T10:00:00Z" });
  await openTable(writer, "777", "Host@Example.com", ["22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]);
  await writer.end();
  site = await startSite({ url, admins: [ADMIN], login: LOGIN });
  session = cookieOf(await signIn(ADMIN), "__Host-admin");
});
after(() => site.close());

test("without signing in there is only the sign-in page", async () => {
  for (const path of ["/api/reports", "/api/support", "/api/support/first", "/api/me"]) assert.equal((await open(path)).status, 401);
  assert.equal((await open("/api/reports", "__Host-admin=made-up")).status, 401);
  const page = await (await open("/")).text();
  assert.match(page, /Sign in with Google/);
  assert.doesNotMatch(page, /<table/);
});

test("only a listed Google account gets in", async () => {
  const refused = await signIn("someone@example.com");
  assert.equal(refused.headers.get("location"), "/?problem=refused");
  assert.equal(cookieOf(refused, "__Host-admin"), "");
  const unknown = await signIn("not-vouched-for");
  assert.equal(unknown.headers.get("location"), "/?problem=google");
  assert.deepEqual([...readAdmins(" A@b.c , ,d@e.f")], ["a@b.c", "d@e.f"]);
  assert.equal(readAdmins(undefined).size, 0);
});

test("a sign-in answer counts only in the browser that asked for it", async () => {
  const started = await open("/auth/google");
  const state = cookieOf(started, "__Host-admin-state").split("=")[1]!;
  for (const cookie of ["", "__Host-admin-state=other"]) {
    const response = await open(`/auth/callback?${new URLSearchParams({ state, code: ADMIN })}`, cookie);
    assert.equal(response.headers.get("location"), "/?problem=expired");
    assert.equal(cookieOf(response, "__Host-admin"), "");
  }
  assert.equal((await open("/auth/callback?state=&code=x")).headers.get("location"), "/?problem=expired");
});

/** Each address has its own count of misses, so each test comes from one of its own. */
function tryPassword(body: unknown, ip: string, type = "application/json") {
  return fetch(`${site.address}/auth/password`, {
    method: "POST",
    headers: { "content-type": type, "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("the right username and password open the reports", async () => {
  const response = await tryPassword({ ...LOGIN, username: " Boss " }, "10.0.0.1");
  assert.equal(response.status, 204);
  const mine = cookieOf(response, "__Host-admin");
  assert.equal((await open("/api/reports", mine)).status, 200);
  assert.deepEqual(await (await open("/api/me", mine)).json(), { name: "boss" });
});

test("a wrong username and a wrong password get the same answer, and no session", async () => {
  for (const wrong of [{ ...LOGIN, password: "nope" }, { ...LOGIN, username: "nope" }, {}, { ...LOGIN, password: ["x"] }]) {
    const response = await tryPassword(wrong, "10.0.0.2");
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { problem: "wrong" });
    assert.equal(cookieOf(response, "__Host-admin"), "");
  }
});

test("five misses lock that address, even for the right password, and no other", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await tryPassword({ ...LOGIN, password: "nope" }, "10.0.0.3")).status, 401);
  assert.equal((await tryPassword(LOGIN, "10.0.0.3")).status, 429);
  assert.equal((await tryPassword(LOGIN, "10.0.0.4")).status, 204);
});

test("another site's form can't sign anyone in, and broken JSON is refused quietly", async () => {
  const form = new URLSearchParams(LOGIN).toString();
  assert.equal((await tryPassword(form, "10.0.0.5", "application/x-www-form-urlencoded")).status, 401);
  assert.equal((await tryPassword("{", "10.0.0.5")).status, 400);
});

test("a way in that isn't set up is neither offered nor accepted", async () => {
  assert.deepEqual(await (await open("/auth/ways")).json(), { google: true, password: true });
  const bare = await startSite({ url, admins: [] });
  try {
    assert.deepEqual(await (await fetch(`${bare.address}/auth/ways`)).json(), { google: false, password: false });
    const response = await fetch(`${bare.address}/auth/password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(LOGIN) });
    assert.equal(response.status, 401);
  } finally {
    await bare.close();
  }
  assert.equal(readPasswordSignIn({}), null);
  assert.throws(() => readPasswordSignIn({ ADMIN_USERNAME: "boss" }), /both/);
  assert.throws(() => readPasswordSignIn({ ADMIN_USERNAME: "boss", ADMIN_PASSWORD_HASH: "plain text" }), /not an Argon2id hash/);
});

test("signing out ends the session on the server", async () => {
  const mine = cookieOf(await signIn(ADMIN), "__Host-admin");
  assert.equal((await open("/api/me", mine)).status, 200);
  assert.equal((await open("/auth/logout", mine, { method: "POST" })).status, 204);
  assert.equal((await open("/api/me", mine)).status, 401);
});

test("a Google token is refused for another app, when expired, or without a verified email", () => {
  const now = Date.now();
  const good = { iss: "https://accounts.google.com", aud: "us", exp: now / 1000 + 60, email: "Admin@Example.com", email_verified: true };
  const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;
  assert.equal(readIdToken(token(good), "us", now), ADMIN);
  for (const change of [{ aud: "them" }, { exp: now / 1000 - 1 }, { email_verified: false }, { iss: "https://evil.example" }]) {
    assert.equal(readIdToken(token({ ...good, ...change }), "us", now), null);
  }
  assert.equal(readIdToken("nonsense", "us", now), null);
});

test("reports come newest first, and sort by any column", async () => {
  assert.deepEqual((await list()).ids, ["new", "mid", "old"]);
  assert.deepEqual((await list({ dir: "asc" })).ids, ["old", "mid", "new"]);
  assert.deepEqual((await list({ sort: "reported", dir: "asc" })).ids, ["mid", "new", "old"]);
  assert.equal((await open("/api/reports?sort=id;drop", session)).status, 400);
});

test("filters narrow the list, alone and together", async () => {
  assert.deepEqual((await list({ reason: "camera" })).ids, ["old"]);
  assert.deepEqual((await list({ search: "ZOE" })).ids, ["new"]);
  assert.deepEqual((await list({ search: "777" })).ids, ["new"]);
  assert.deepEqual((await list({ search: "deadbeef" })).ids, ["mid"]);
  assert.deepEqual((await list({ search: "100%" })).ids, ["mid"]);
  assert.deepEqual((await list({ search: "%" })).ids, ["mid"]);
  assert.deepEqual((await list({ search: "' OR 1=1 --" })).ids, []);
  assert.deepEqual((await list({ from: "2026-12-02T10:00:00.000Z", to: "2026-12-03T10:00:00.000Z" })).ids, ["mid"]);
  assert.deepEqual((await list({ search: "dana", reason: "name" })).ids, []);
  assert.equal((await list({ page: "9" })).page, 1);
});

test("one report opens with its note and what else is known about both players", async () => {
  const response = await open("/api/reports/new", session);
  assert.equal(response.status, 200);
  const found = (await response.json()) as any;
  assert.equal(found.report.note, NOTE);
  assert.equal(found.report.reportedName, "bob");
  assert.deepEqual(found.others.map((each: { id: string }) => each.id), ["old"], "the same device under another name, and not itself");
  assert.deepEqual(found.reported, { reports: 2, reporters: 1, names: ["Dana", "bob"].sort() });
  assert.deepEqual(found.reporter, { reports: 3, players: 2, names: ["Reporter", "Zoe"] });
  assert.deepEqual((await list({ search: "drop table" })).ids, ["new"]);
});

test("a report that isn't there, or a made-up address, is just not found", async () => {
  for (const id of ["nope", "' OR '1'='1", "new'; DROP TABLE reports; --"]) {
    assert.equal((await open(`/api/reports/${encodeURIComponent(id)}`, session)).status, 404);
  }
  assert.equal((await open("/api/reports/new")).status, 401);
  assert.match(await (await open("/reports/new")).text(), /Sign in with Google/);
  assert.match(await (await open("/reports/new", session)).text(), /All reports/);
});

test("support messages list, filter and open on their own", async () => {
  const ids = async (query: Record<string, string> = {}) => {
    const response = await open(`/api/support?${new URLSearchParams(query)}`, session);
    assert.equal(response.status, 200);
    return ((await response.json()) as { messages: { id: string }[] }).messages.map((each) => each.id);
  };
  assert.deepEqual(await ids(), ["second", "first"]);
  assert.deepEqual(await ids({ sort: "name", dir: "asc" }), ["second", "first"]);
  assert.deepEqual(await ids({ sort: "email", dir: "asc" }), ["first", "second"]);
  assert.deepEqual(await ids({ category: "suggestion" }), ["second"]);
  assert.deepEqual(await ids({ search: "DANA@" }), ["first"]);
  assert.deepEqual(await ids({ search: "%" }), ["first"]);
  assert.deepEqual(await ids({ to: "2026-12-02T10:00:00.000Z" }), ["first"]);
  assert.equal((await open("/api/support?category=name", session)).status, 400);

  const found = (await (await open("/api/support/second", session)).json()) as { message: { message: string; email: string } };
  assert.equal(found.message.message, SUPPORT_TEXT);
  assert.equal(found.message.email, "z@example.com");
  assert.equal((await open("/api/support/nope", session)).status, 404);
  assert.match(await (await open("/support/second")).text(), /Sign in with Google/);
  assert.match(await (await open("/support/second", session)).text(), /All messages/);
});

test("the database refuses writes from this service", async () => {
  await assert.rejects(site.pool.query("DELETE FROM reports"), /read-only transaction/);
});

const DEVICE = "22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const send = (base: string, path: string, cookie: string, body: unknown, type = "application/json") =>
  fetch(`${base}${path}`, { method: "POST", headers: { cookie, "content-type": type }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("without the table service set up, a report shows its table but offers no actions", async () => {
  const found = (await (await open("/api/reports/new", session)).json()) as any;
  assert.deepEqual(found.moderation, {
    table: { open: true, hostEmail: "Host@Example.com", seated: true },
    deviceBanned: false,
    hostBanned: false,
    actions: false,
  });
  assert.equal((await send(site.address, "/api/tables/777/close", session, {})).status, 503);
  assert.deepEqual(await (await open("/api/bans", session)).json(), { bans: [], actions: false });
  assert.deepEqual(await (await open("/api/flags", session)).json(), { flags: [{ name: "iphoneWebHost", on: true, updatedBy: null, updatedAt: null }], actions: false });
  assert.equal((await send(site.address, "/api/flags", session, { name: "iphoneWebHost", on: false })).status, 503);
});

test("an admin can remove a player, ban and lift a ban, and close the table", async () => {
  const fake = fakeModerator(url);
  const acting = await startSite({ url, admins: [ADMIN], moderator: fake.moderator });
  try {
    const mine = cookieOf(await fetch(`${acting.address}/auth/google`, { redirect: "manual" }).then(async (started) => {
      const state = cookieOf(started, "__Host-admin-state");
      return fetch(`${acting.address}/auth/callback?${new URLSearchParams({ state: state.split("=")[1]!, code: ADMIN })}`, { redirect: "manual", headers: { cookie: state } });
    }), "__Host-admin");
    const report = async () => ((await (await fetch(`${acting.address}/api/reports/new`, { headers: { cookie: mine } })).json()) as any).moderation;

    assert.equal((await send(acting.address, "/api/tables/777/remove", "", { deviceId: DEVICE })).status, 401, "signed in only");
    assert.equal((await send(acting.address, "/api/tables/777/remove", mine, { deviceId: "not-a-device" })).status, 400);
    assert.equal((await send(acting.address, "/api/tables/777/remove", mine, `deviceId=${DEVICE}`, "application/x-www-form-urlencoded")).status, 400, "another site's form can't act");
    assert.equal((await send(acting.address, "/api/tables/777/remove", mine, { deviceId: DEVICE })).status, 200);

    assert.equal((await send(acting.address, "/api/bans", mine, { kind: "device", value: DEVICE, note: "Shouting" })).status, 200);
    assert.equal((await send(acting.address, "/api/bans", mine, { kind: "account", value: "Host@Example.com" })).status, 200);
    assert.equal((await send(acting.address, "/api/bans", mine, { kind: "device", value: "x" })).status, 400);
    assert.equal((await report()).deviceBanned, true);
    assert.equal((await report()).hostBanned, true);
    const bans = ((await (await fetch(`${acting.address}/api/bans`, { headers: { cookie: mine } })).json()) as any);
    assert.equal(bans.actions, true);
    assert.deepEqual(bans.bans.map((ban: any) => [ban.kind, ban.value, ban.createdBy]).sort(), [["account", "host@example.com", ADMIN], ["device", DEVICE, ADMIN]]);

    assert.equal((await send(acting.address, "/api/bans/remove", mine, { kind: "account", value: "host@example.com" })).status, 200);
    assert.equal((await report()).hostBanned, false);

    assert.equal((await send(acting.address, "/api/flags", "", { name: "iphoneWebHost", on: false })).status, 401, "signed in only");
    assert.equal((await send(acting.address, "/api/flags", mine, { name: "iphoneWebHost", on: "no" })).status, 400);
    assert.equal((await send(acting.address, "/api/flags", mine, { name: "nope", on: true })).status, 400);
    assert.equal((await send(acting.address, "/api/flags", mine, { name: "iphoneWebHost", on: false })).status, 200);
    const { flags } = (await (await fetch(`${acting.address}/api/flags`, { headers: { cookie: mine } })).json()) as any;
    assert.deepEqual([flags[0].on, flags[0].updatedBy], [false, ADMIN]);

    assert.equal((await send(acting.address, "/api/tables/777/close", mine, {})).status, 200);
    assert.equal((await send(acting.address, "/api/tables/777/close", mine, {})).status, 404, "the table service's answer comes back");
    assert.deepEqual((await report()).table, { open: false, hostEmail: null, seated: false });
    assert.deepEqual(fake.calls.map((call) => call[0]), ["remove", "ban", "ban", "unban", "flag", "flag", "close", "close"]);
    assert.deepEqual(fake.calls[1], ["ban", "device", DEVICE, "Shouting", ADMIN]);
    assert.match(await (await fetch(`${acting.address}/bans`, { headers: { cookie: mine } })).text(), /Ban a device or an account/);
  } finally {
    await acting.close();
    await fake.end();
  }
});
