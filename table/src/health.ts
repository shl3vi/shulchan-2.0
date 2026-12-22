import type { NextFunction, Request, Response } from "express";
import { REFUSAL } from "./errors.js";

/** One answer serves everyone who asks this soon after it, so a flood of checks costs the database and engines nothing. */
export const HEALTH_FRESH_MS = 2000;

/** Runs `check` at most once per HEALTH_FRESH_MS. Whoever asks while it runs gets the same answer. */
export function sharedCheck<T>(check: () => Promise<T>, now = Date.now) {
  let last: { at: number; answer: Promise<T> } | null = null;
  return () => {
    if (last && now() - last.at < HEALTH_FRESH_MS) return last.answer;
    last = { at: now(), answer: check() };
    return last.answer;
  };
}

/**
 * How many health checks one address gets a minute. Counted in this process and not in Redis, because the page has to
 * answer while Redis is down.
 */
export const HEALTH_LIMIT = 120;

export function healthLimit() {
  let minute = 0;
  let counts = new Map<string, number>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) {
      minute = now;
      counts = new Map();
    }
    const ip = req.ip ?? "unknown";
    const count = (counts.get(ip) ?? 0) + 1;
    counts.set(ip, count);
    if (count > HEALTH_LIMIT) {
      res.status(429).json({ error: "Too many requests", code: REFUSAL.tooMany });
      return;
    }
    next();
  };
}
