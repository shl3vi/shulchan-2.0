import { z } from "zod";
import { pool } from "./db.js";

/**
 * Switches an admin turns on and off on the admin site's Features page, with no deploy. Each is a row in `flags`,
 * written only by the moderation routes. The value here is what a switch starts with, before anyone touches it.
 *
 * A new switch is a line here, its name and description in FEATURES in admin/public/admin.js, and whatever reads it.
 */
const START = {
  /** Safari and Chrome on an iPhone can sign in and open tables without installing the web app. */
  iphoneWebHost: true,
};

export type FlagName = keyof typeof START;
export type Flags = Record<FlagName, boolean>;

const NAMES = Object.keys(START) as [FlagName, ...FlagName[]];

export const flagBody = z.object({ name: z.enum(NAMES), on: z.boolean(), by: z.string().trim().max(200).optional() }).strict();

/** Gives every switch its row, so the admin site, which only reads the database, can list them. */
export async function ensureFlags() {
  for (const name of NAMES) {
    await pool.query("INSERT INTO flags (name, on_now) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING", [name, START[name]]);
  }
}

/** The switches as last read. Off until the first read, so a database that is down never opens something an admin closed. */
let known = Object.fromEntries(NAMES.map((name) => [name, false])) as Flags;

/** Asks the database each time, so a change reaches every table process at once. */
export async function readFlags(): Promise<Flags> {
  try {
    const found = await pool.query<{ name: string; on_now: boolean }>("SELECT name, on_now FROM flags");
    const rows = new Map(found.rows.map((row) => [row.name, row.on_now]));
    known = Object.fromEntries(NAMES.map((name) => [name, rows.get(name) ?? START[name]])) as Flags;
  } catch (error) {
    console.error("flags:", error instanceof Error ? error.message : error);
  }
  return known;
}

export async function setFlag(name: FlagName, on: boolean, by?: string) {
  await pool.query(
    `INSERT INTO flags (name, on_now, updated_by, updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (name) DO UPDATE SET on_now = EXCLUDED.on_now, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [name, on, by || null],
  );
}
