import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { REFUSAL } from "./errors.js";
import { reportCaught, reportError } from "./events/report.js";
import { cleanNote } from "./reportNote.js";
import { readSchema } from "./schema.js";
import { redis } from "./store.js";

/** The app stops typing at the same lengths (client/src/game/api.ts). */
export const SUPPORT_LIMITS = { name: 80, email: 254, message: 2000 } as const;

/** The app's own check, and no character nobody can see: the admin site makes a link out of the address. */
const EMAIL = /^[^\s@\p{C}]+@[^\s@\p{C}]+\.[^\s@\p{C}]+$/u;

/** Text a person must write something in. Cleaned as a report's note is, and only ever shown as text. */
const written = (max: number) => z.string().max(max).transform((raw) => cleanNote(raw) ?? "").pipe(z.string().min(1).max(max));

export const supportBody = z.object({
  name: written(SUPPORT_LIMITS.name).transform((name) => name.replace(/\s+/g, " ")),
  email: z.string().trim().max(SUPPORT_LIMITS.email).regex(EMAIL),
  category: z.enum(["bug", "suggestion", "complaint"]),
  message: written(SUPPORT_LIMITS.message),
}).strict();

const WINDOW_SECONDS = 10 * 60;

function supportLimit() {
  const value = Number(process.env.SUPPORT_LIMIT ?? 5);
  return Number.isInteger(value) && value > 0 ? value : 5;
}

/** No sign-in is needed to write to support, so one address gets SUPPORT_LIMIT messages per ten minutes. */
async function allowSupport(ip: string) {
  const key = `support:${ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, WINDOW_SECONDS);
  return count <= supportLimit();
}

export const supportRouter = Router();

supportRouter.post("/api/support", async (req, res) => {
  const body = readSchema(supportBody, req.body);
  if (!body) {
    reportError({ area: "validation", route: "support" });
    res.status(400).json({ error: "Invalid request", code: REFUSAL.invalid });
    return;
  }
  try {
    if (!(await allowSupport(req.ip ?? "unknown"))) {
      res.status(429).json({ error: "Too many messages", code: REFUSAL.tooMany });
      return;
    }
    await pool.query(
      "INSERT INTO support_messages (id, name, email, category, message) VALUES ($1, $2, $3, $4, $5)",
      [crypto.randomUUID(), body.name, body.email, body.category, body.message],
    );
  } catch (error) {
    reportCaught(undefined, error, "support");
    res.status(500).json({ error: "Could not store the message", code: REFUSAL.supportFailed });
    return;
  }
  res.status(201).json({ ok: true });
});
