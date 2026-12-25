import type { AddressInfo } from "node:net";
import pg from "pg";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/db.js";
import { passwordSignIn } from "../src/password.js";
import type { BanKind, Moderator } from "../src/moderation.js";
// The service whose `hash-password` makes the real hash, so the two can't drift apart.
import { hashPassword } from "../../table/src/passwordHash.js";

const SERVER = process.env.DATABASE_URL ?? "postgres://shulchan:shulchan@127.0.0.1:5432/shulchan";

/** A database of its own, made again on every run, so neither tests nor the preview touch dev data. */
export async function freshDatabase(name: string) {
  const server = new pg.Client({ connectionString: SERVER });
  await server.connect();
  await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await server.query(`CREATE DATABASE ${name}`);
  await server.end();
  const url = new URL(SERVER);
  url.pathname = `/${name}`;
  const writer = new pg.Client({ connectionString: url.toString() });
  await writer.connect();
  // The same tables as table/src/db.ts, which makes them in production.
  await writer.query(`
    CREATE TABLE reports (
      id text PRIMARY KEY,
      table_id text NOT NULL,
      reporter_key text NOT NULL,
      reporter_name text NOT NULL,
      reported_key text NOT NULL,
      reported_name text NOT NULL,
      reason text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      note text
    )
  `);
  await writer.query(`
    CREATE TABLE support_messages (
      id text PRIMARY KEY,
      name text NOT NULL,
      email text NOT NULL,
      category text NOT NULL,
      message text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  // The two tables moderation reads, as table/src/db.ts makes them.
  await writer.query(`
    CREATE TABLE tables (
      id text PRIMARY KEY,
      kind text NOT NULL,
      record jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await writer.query(`
    CREATE TABLE bans (
      kind text NOT NULL CHECK (kind IN ('device', 'account')),
      value text NOT NULL,
      note text,
      created_by text,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (kind, value)
    )
  `);
  // The switches, as table/src/flags.ts gives them their rows.
  await writer.query("CREATE TABLE flags (name text PRIMARY KEY, on_now boolean NOT NULL, updated_by text, updated_at timestamptz)");
  await writer.query("INSERT INTO flags (name, on_now) VALUES ('iphoneWebHost', true)");
  return { writer, url: url.toString() };
}

export async function report(writer: pg.Client, fields: { id: string; reported: string; reporter?: string; reason?: string; table?: string; at: string; key?: string; reporterKey?: string; note?: string }) {
  await writer.query("INSERT INTO reports VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [
    fields.id,
    fields.table ?? "table-1",
    fields.reporterKey ?? "11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    fields.reporter ?? "Reporter",
    fields.key ?? "22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    fields.reported,
    fields.reason ?? "name",
    fields.at,
    fields.note ?? null,
  ]);
}

export async function supportMessage(writer: pg.Client, fields: { id: string; name: string; email: string; category?: string; message: string; at: string }) {
  await writer.query("INSERT INTO support_messages VALUES ($1, $2, $3, $4, $5, $6)", [
    fields.id, fields.name, fields.email, fields.category ?? "bug", fields.message, fields.at,
  ]);
}

/** An open table with these devices seated, as the table service stores it. */
export async function openTable(writer: pg.Client, id: string, hostEmail: string, devices: string[]) {
  const record = { v: 2, id, hostEmail, password: "123456", players: devices.map((personKey, seat) => ({ id: `p${seat}`, name: `P${seat}`, secret: "s", personKey, seat })), game: { kind: "poker" } };
  await writer.query("INSERT INTO tables (id, kind, record, expires_at) VALUES ($1, 'poker', $2, now() + interval '30 minutes')", [id, JSON.stringify(record)]);
}

/**
 * Stands in for the table service: it writes bans to the database, as the real one does, and remembers every call.
 * It writes on its own connection, since the site's own is read-only.
 */
export function fakeModerator(url: string) {
  const calls: unknown[][] = [];
  const writer = new pg.Pool({ connectionString: url, max: 1 });
  const moderator: Moderator = {
    async closeTable(tableId) {
      calls.push(["close", tableId]);
      const closed = await writer.query("DELETE FROM tables WHERE id = $1", [tableId]);
      return closed.rowCount ? { status: 200, body: { closed: true } } : { status: 404, body: { error: "Table not found" } };
    },
    async removeDevice(tableId, deviceId) {
      calls.push(["remove", tableId, deviceId]);
      return { status: 200, body: { removed: 1 } };
    },
    async ban(kind: BanKind, value, note, by) {
      calls.push(["ban", kind, value, note, by]);
      await writer.query("INSERT INTO bans (kind, value, note, created_by) VALUES ($1, lower($2), $3, $4) ON CONFLICT DO NOTHING", [kind, value, note ?? null, by]);
      return { status: 200, body: { banned: true, seats: 0, tables: 0 } };
    },
    async unban(kind: BanKind, value) {
      calls.push(["unban", kind, value]);
      const removed = await writer.query("DELETE FROM bans WHERE kind = $1 AND value = lower($2)", [kind, value]);
      return { status: 200, body: { removed: Boolean(removed.rowCount) } };
    },
    async setFlag(name, on, by) {
      calls.push(["flag", name, on, by]);
      const changed = await writer.query("UPDATE flags SET on_now = $2, updated_by = $3, updated_at = now() WHERE name = $1", [name, on, by]);
      return changed.rowCount ? { status: 200, body: { name, on } } : { status: 400, body: { error: "Invalid request" } };
    },
  };
  return { moderator, calls, end: () => writer.end() };
}

/** The real site with Google replaced: the one-time code is the email itself, and an empty one is a refusal. */
export async function startSite(options: { url: string; admins: string[]; port?: number; signsInAs?: string; login?: { username: string; password: string }; moderator?: Moderator }) {
  const pool = openDatabase(options.url);
  const app = createApp({
    pool,
    moderator: options.moderator ?? null,
    admins: new Set(options.admins),
    password: options.login ? passwordSignIn(options.login.username, await hashPassword(options.login.password)) : null,
    provider: {
      signInUrl: (state) => `/auth/callback?${new URLSearchParams({ state, code: options.signsInAs ?? "" })}`,
      emailFor: async (code) => (code.includes("@") ? code : null),
    },
  });
  const server = app.listen(options.port ?? 0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { address, pool, close: async () => { server.closeAllConnections(); server.close(); await pool.end(); } };
}
