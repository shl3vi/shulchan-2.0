import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { db } from "./helpers.mts";

// The server does this in its expiry pass, once a minute. Called here directly, on the same database.
process.env.DATABASE_URL = process.env.API_DATABASE_URL;
const { deleteOldMessages } = await import("../../src/retention.ts");
const { pool } = await import("../../src/db.ts");
after(() => pool.end());

test("reports and support messages go after 90 days; newer ones, blocks and bans stay", async () => {
  const mark = randomUUID();
  const ids = { old: `old-${mark}`, recent: `recent-${mark}` };
  for (const [id, days] of [[ids.old, 91], [ids.recent, 89]] as const) {
    await db.query(
      `INSERT INTO reports (id, table_id, reporter_key, reporter_name, reported_key, reported_name, reason, created_at)
       VALUES ($1, 'TABLE1', $2, 'Ann', $2, 'Bob', 'name', now() - make_interval(days => $3::int))`,
      [id, mark, days],
    );
    await db.query(
      `INSERT INTO support_messages (id, name, email, category, message, created_at)
       VALUES ($1, 'Dana', 'dana@example.com', 'bug', 'Hello', now() - make_interval(days => $2::int))`,
      [id, days],
    );
  }
  await db.query("INSERT INTO blocks (blocker, blocked, created_at) VALUES ($1, 'someone', now() - interval '400 days')", [mark]);
  await db.query("INSERT INTO bans (kind, value, created_at) VALUES ('device', $1, now() - interval '400 days')", [mark]);

  const left = async (table: string) =>
    (await db.query<{ id: string }>(`SELECT id FROM ${table} WHERE id = ANY($1)`, [Object.values(ids)])).rows.map((row) => row.id);
  await deleteOldMessages();
  assert.deepEqual(await left("reports"), [ids.recent]);
  assert.deepEqual(await left("support_messages"), [ids.recent]);
  assert.equal((await db.query("SELECT 1 FROM blocks WHERE blocker = $1", [mark])).rowCount, 1);
  assert.equal((await db.query("SELECT 1 FROM bans WHERE value = $1", [mark])).rowCount, 1);
});
