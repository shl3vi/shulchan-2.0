import type { AddressInfo } from "node:net";
import pg from "pg";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/db.js";
import { passwordSignIn } from "../src/password.js";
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

/** The real site with Google replaced: the one-time code is the email itself, and an empty one is a refusal. */
export async function startSite(options: { url: string; admins: string[]; port?: number; signsInAs?: string; login?: { username: string; password: string } }) {
  const pool = openDatabase(options.url);
  const app = createApp({
    pool,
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
