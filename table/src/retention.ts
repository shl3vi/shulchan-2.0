import { pool } from "./db.js";

/**
 * Reports and support messages are kept this long, then deleted. The privacy page, the account page and the app's
 * Legal screen all say 90 days: change them together. Blocks stay until the player unblocks, bans until an admin
 * lifts them.
 */
export const KEEP_DAYS = 90;

export async function deleteOldMessages() {
  await pool.query("DELETE FROM reports WHERE created_at < now() - make_interval(days => $1::int)", [KEEP_DAYS]);
  await pool.query("DELETE FROM support_messages WHERE created_at < now() - make_interval(days => $1::int)", [KEEP_DAYS]);
}
