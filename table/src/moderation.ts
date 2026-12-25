import { Router, type Request } from "express";
import { z } from "zod";
import { closeTable } from "./closeTable.js";
import { pool } from "./db.js";
import { isDebugTable } from "./debug.js";
import { flagBody, setFlag } from "./flags.js";
import { reportCaught } from "./events/report.js";
import { notePlayers } from "./events/ledger.js";
import { endRoom, mediaRoom } from "./livekit.js";
import { releaseSeat, sameSecret, seatedCount, tablePassword } from "./players.js";
import { CURRENT_RECORD, publishTable, readTable, TableNotFound, withTable } from "./store.js";

/**
 * What the admin site can do to a table or a person, after reading a report. The admin site reads the database
 * read-only, so every change comes here, with MODERATION_TOKEN. Without that token set, none of this exists.
 *
 * A ban is on a device (the app's own random device ID, the same `personKey` reports and blocks use) or on an
 * account (the email a host's tables carry). A banned device cannot sit at any table; a banned account cannot
 * open one. Bans stay until an admin lifts them.
 */
export type BanKind = "device" | "account";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const banBody = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("device"), value: z.string().regex(UUID), note: z.string().trim().max(300).optional(), by: z.string().trim().max(200).optional() }).strict(),
  z.object({ kind: z.literal("account"), value: z.string().trim().min(3).max(320), note: z.string().trim().max(300).optional(), by: z.string().trim().max(200).optional() }).strict(),
]);

const unbanBody = z.object({ kind: z.enum(["device", "account"]), value: z.string().trim().min(1).max(320) }).strict();
const removeBody = z.object({ deviceId: z.string().regex(UUID) }).strict();

/** Accounts are compared without case, so one typed by hand still matches. Device IDs are UUIDs: also without case. */
export function banValue(value: string) {
  return value.trim().toLowerCase();
}

export async function isBanned(kind: BanKind, value: string | undefined) {
  if (!value) return false;
  const found = await pool.query("SELECT 1 FROM bans WHERE kind = $1 AND value = $2", [kind, banValue(value)]);
  return (found.rowCount ?? 0) > 0;
}

export async function addBan(kind: BanKind, value: string, note?: string, by?: string) {
  await pool.query(
    `INSERT INTO bans (kind, value, note, created_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT (kind, value) DO UPDATE SET note = EXCLUDED.note, created_by = EXCLUDED.created_by`,
    [kind, banValue(value), note || null, by || null],
  );
}

export async function removeBan(kind: BanKind, value: string) {
  const removed = await pool.query("DELETE FROM bans WHERE kind = $1 AND value = $2", [kind, banValue(value)]);
  return (removed.rowCount ?? 0) > 0;
}

/** Open tables where this device has a seat. */
async function tablesWithDevice(deviceId: string) {
  const found = await pool.query<{ id: string }>(
    `SELECT id FROM tables
     WHERE expires_at > now() AND ${CURRENT_RECORD}
       AND EXISTS (SELECT 1 FROM jsonb_array_elements(record->'players') AS p WHERE lower(p->>'personKey') = $1)`,
    [banValue(deviceId)],
  );
  return found.rows.map((row) => row.id);
}

/**
 * Takes every seat this device has at the table, as the table's own admin can, and changes the password so the
 * old one does not let them back in. Returns how many seats were taken, or null when the table is gone.
 */
export async function removeDevice(tableId: string, deviceId: string) {
  const key = banValue(deviceId);
  let result: { removed: string[]; seated: number; ended: number[] };
  try {
    result = await withTable(tableId, async (table) => {
      const removed = table.players.filter((player) => !player.pendingRemoval && player.personKey?.toLowerCase() === key).map((player) => player.id);
      const ended: number[] = [];
      for (const id of removed) {
        const epoch = await releaseSeat(table, id);
        if (epoch !== undefined) ended.push(epoch);
      }
      if (removed.length > 0 && !isDebugTable(tableId)) table.password = tablePassword();
      return { removed, seated: seatedCount(table), ended };
    });
  } catch (error) {
    if (error instanceof TableNotFound) return null;
    throw error;
  }
  if (result.removed.length === 0) return 0;
  await publishTable(tableId);
  await notePlayers(tableId, result.seated);
  // The table has moved to its next video room, so a video token they kept fits nothing.
  for (const epoch of result.ended) {
    await endRoom(mediaRoom(tableId, epoch)).catch((error: unknown) => reportCaught(tableId, error, "livekit-remove"));
  }
  return result.removed.length;
}

/** Closes a table for everyone in it. The debug tables stay: store reviewers use them. */
export async function closeForModeration(tableId: string) {
  const table = await readTable(tableId);
  if (!table) return "gone" as const;
  if (isDebugTable(tableId)) return "kept" as const;
  await closeTable(tableId, table.mediaEpoch, "moderated");
  return "closed" as const;
}

/** A ban also ends what the device or account is doing right now. */
async function enforceBan(kind: BanKind, value: string) {
  if (kind === "device") {
    let seats = 0;
    for (const id of await tablesWithDevice(value)) seats += (await removeDevice(id, value)) ?? 0;
    return { seats, tables: 0 };
  }
  const found = await pool.query<{ id: string }>(
    `SELECT id FROM tables WHERE expires_at > now() AND ${CURRENT_RECORD} AND lower(record->>'hostEmail') = $1`,
    [banValue(value)],
  );
  const tables = found.rows;
  for (const row of tables) await closeForModeration(row.id);
  // Signed out everywhere. The ban stops the next sign-in from opening a table.
  await pool.query("DELETE FROM host_sessions WHERE lower(email) = $1", [banValue(value)]);
  return { seats: 0, tables: tables.length };
}

function moderationToken() {
  return process.env.MODERATION_TOKEN?.trim() ?? "";
}

function authorized(req: Request) {
  const token = moderationToken();
  const given = /^Bearer (.+)$/.exec(req.get("authorization") ?? "")?.[1] ?? "";
  return token.length >= 32 && sameSecret(given, token);
}

export function moderationRouter() {
  const router = Router();
  router.use((req, res, next) => {
    // Without a token set, or with the wrong one, these routes look like they do not exist.
    if (!authorized(req)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    next();
  });

  router.post("/tables/:id/close", async (req, res) => {
    const outcome = await closeForModeration(String(req.params.id));
    if (outcome === "gone") res.status(404).json({ error: "Table not found" });
    else if (outcome === "kept") res.status(409).json({ error: "The debug table stays open" });
    else res.json({ closed: true });
  });

  router.post("/tables/:id/remove", async (req, res) => {
    const body = removeBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const removed = await removeDevice(String(req.params.id), body.data.deviceId);
    if (removed === null) res.status(404).json({ error: "Table not found" });
    else res.json({ removed });
  });

  router.post("/bans", async (req, res) => {
    const body = banBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const { kind, value, note, by } = body.data;
    await addBan(kind, value, note, by);
    res.json({ banned: true, ...(await enforceBan(kind, value)) });
  });

  router.post("/bans/remove", async (req, res) => {
    const body = unbanBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    res.json({ removed: await removeBan(body.data.kind, body.data.value) });
  });

  router.post("/flags", async (req, res) => {
    const body = flagBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const { name, on, by } = body.data;
    await setFlag(name, on, by);
    res.json({ name, on });
  });

  return router;
}
