import type { Pool } from "pg";
import { z } from "zod";

/**
 * What an admin can do about a report. This site reads the database read-only, so each action is a call to the
 * table service (table/src/moderation.ts), which owns the tables, the live sockets and the video rooms.
 */
export type BanKind = "device" | "account";

export type Moderator = {
  closeTable(tableId: string): Promise<{ status: number; body: unknown }>;
  removeDevice(tableId: string, deviceId: string): Promise<{ status: number; body: unknown }>;
  ban(kind: BanKind, value: string, note: string | undefined, by: string): Promise<{ status: number; body: unknown }>;
  unban(kind: BanKind, value: string): Promise<{ status: number; body: unknown }>;
  setFlag(name: string, on: boolean, by: string): Promise<{ status: number; body: unknown }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const removeBody = z.object({ deviceId: z.string().regex(UUID) }).strict();
export const banBody = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("device"), value: z.string().trim().regex(UUID), note: z.string().trim().max(300).optional() }).strict(),
  z.object({ kind: z.literal("account"), value: z.string().trim().min(3).max(320), note: z.string().trim().max(300).optional() }).strict(),
]);
export const unbanBody = z.object({ kind: z.enum(["device", "account"]), value: z.string().trim().min(1).max(320) }).strict();

/** Reads TABLE_URL and MODERATION_TOKEN. Without both, the actions are not offered. */
export function readModerator(env: NodeJS.ProcessEnv): Moderator | null {
  const url = env.TABLE_URL?.trim().replace(/\/+$/, "") ?? "";
  const token = env.MODERATION_TOKEN?.trim() ?? "";
  if (!url && !token) return null;
  if (!url || !token) throw new Error("Set both TABLE_URL and MODERATION_TOKEN, or neither");
  if (token.length < 32) throw new Error("MODERATION_TOKEN must be at least 32 characters");
  return httpModerator(url, token);
}

export function httpModerator(url: string, token: string): Moderator {
  async function call(path: string, body: unknown) {
    const response = await fetch(`${url}/moderation${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const answer: unknown = await response.json().catch(() => ({}));
    return { status: response.status, body: answer };
  }
  return {
    closeTable: (tableId) => call(`/tables/${encodeURIComponent(tableId)}/close`, {}),
    removeDevice: (tableId, deviceId) => call(`/tables/${encodeURIComponent(tableId)}/remove`, { deviceId }),
    ban: (kind, value, note, by) => call("/bans", { kind, value, ...(note ? { note } : {}), by }),
    unban: (kind, value) => call("/bans/remove", { kind, value }),
    setFlag: (name, on, by) => call("/flags", { name, on, by }),
  };
}

/** Which switches exist is the table service's to say: it refuses a name it does not know. */
export const flagBody = z.object({ name: z.string().regex(/^[A-Za-z]{1,40}$/), on: z.boolean() }).strict();

export type Flag = { name: string; on: boolean; updatedBy: string | null; updatedAt: Date | null };

export async function listFlags(pool: Pool) {
  const found = await pool.query<Flag>(
    `SELECT name, on_now AS "on", updated_by AS "updatedBy", updated_at AS "updatedAt" FROM flags ORDER BY name`,
  );
  return found.rows;
}

export type Ban = { kind: BanKind; value: string; note: string | null; createdBy: string | null; createdAt: Date };

export async function listBans(pool: Pool) {
  const found = await pool.query<Ban>(
    `SELECT kind, value, note, created_by AS "createdBy", created_at AS "createdAt" FROM bans ORDER BY created_at DESC LIMIT 500`,
  );
  return found.rows;
}

/**
 * The table a report came from, if it is still open: who opened it and whether the reported device is still
 * seated. And whether the device, or the account that opened the table, is banned already.
 */
export async function moderationState(pool: Pool, tableId: string, deviceId: string) {
  const table = await pool.query<{ hostEmail: string | null; seated: boolean }>(
    `SELECT record->>'hostEmail' AS "hostEmail",
            EXISTS (SELECT 1 FROM jsonb_array_elements(record->'players') AS p
                    WHERE lower(p->>'personKey') = lower($2) AND COALESCE((p->>'pendingRemoval')::boolean, false) = false) AS seated
     FROM tables WHERE id = $1 AND expires_at > now()`,
    [tableId, deviceId],
  );
  const open = table.rows[0] ?? null;
  const bans = await pool.query<{ kind: BanKind }>(
    "SELECT kind FROM bans WHERE (kind = 'device' AND value = lower($1)) OR (kind = 'account' AND value = lower($2))",
    [deviceId, open?.hostEmail ?? ""],
  );
  return {
    table: open ? { open: true, hostEmail: open.hostEmail, seated: open.seated } : { open: false, hostEmail: null, seated: false },
    deviceBanned: bans.rows.some((row) => row.kind === "device"),
    hostBanned: bans.rows.some((row) => row.kind === "account"),
  };
}
