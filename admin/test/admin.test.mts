import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readAdmins } from "../src/auth.js";
import { readIdToken } from "../src/google.js";
import { freshDatabase, report, startSite } from "./site.mjs";

const ADMIN = "admin@example.com";
let site: Awaited<ReturnType<typeof startSite>>;
let session = "";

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
  const { writer, url } = await freshDatabase("shulchan_admin_test");
  await report(writer, { id: "old", reported: "Dana", reason: "camera", at: "2026-12-01T10:00:00Z" });
  await report(writer, { id: "new", reported: "bob", reporter: "Zoe", reason: "name", at: "2026-12-03T10:00:00Z", table: "777" });
  await report(writer, { id: "mid", reported: "100% me", reason: "microphone", at: "2026-12-02T10:00:00Z", key: "deadbeef-bbbb-4bbb-8bbb-bbbbbbbbbbbb" });
  await writer.end();
  site = await startSite({ url, admins: [ADMIN] });
  session = cookieOf(await signIn(ADMIN), "__Host-admin");
});
after(() => site.close());

test("without signing in there is only the sign-in page", async () => {
  for (const path of ["/api/reports", "/api/me"]) assert.equal((await open(path)).status, 401);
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

test("the database refuses writes from this service", async () => {
  await assert.rejects(site.pool.query("DELETE FROM reports"), /read-only transaction/);
});
