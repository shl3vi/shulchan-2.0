import { REFUSAL } from "./errors.js";
import type { NextFunction, Request, Response } from "express";
import { redis } from "./store.js";

export function allowedOrigins() {
  return (process.env.CORS_ORIGIN ?? "").split(",").map((origin) => origin.trim()).filter(Boolean);
}

export function cors(req: Request, res: Response, next: NextFunction) {
  const origin = req.get("origin");
  if (origin && allowedOrigins().includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "content-type, authorization, x-player-id, x-player-secret, x-table-password");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
}

export function rateLimit(req: Request, res: Response, next: NextFunction) {
  if (req.method === "OPTIONS" || req.path === "/health") {
    next();
    return;
  }
  const value = Number(process.env.RATE_LIMIT ?? 60);
  const limit = Number.isInteger(value) && value > 0 ? value : 60;
  const ip = req.ip ?? "unknown";
  const key = `rate:${ip}:${Math.floor(Date.now() / 60000)}`;
  void redis.incr(key).then(async (count) => {
    if (count === 1) await redis.expire(key, 60);
    if (count > limit) {
      res.status(429).json({ error: "Too many requests", code: REFUSAL.tooMany });
      return;
    }
    next();
  }).catch(next);
}

/** Counts one more of `name` this minute, and returns how many that makes. */
async function countThisMinute(name: string) {
  const key = `${name}:${Math.floor(Date.now() / 60000)}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 60);
  return count;
}

export async function allowSocketEvent(playerId: string) {
  const value = Number(process.env.SOCKET_EVENT_LIMIT ?? 60);
  const limit = Number.isInteger(value) && value > 0 ? value : 60;
  return (await countThisMinute(`sock:${playerId}`)) <= limit;
}

/** Live connections one seat keeps in this process. A phone has one, or two while an old one is dying. */
export const SEAT_CONNECTIONS = 5;
/** New connections one seat may open a minute. */
export const SEAT_CONNECTS_A_MINUTE = 30;
/** Connections without a seat that one address may try a minute, before the next are turned away unread. */
export const STRANGER_CONNECTS_A_MINUTE = 60;

export async function allowSeatConnect(playerId: string) {
  return (await countThisMinute(`sockopen:${playerId}`)) <= SEAT_CONNECTS_A_MINUTE;
}

/** Only connections that had no seat are counted, so players who share an address do not use this up. */
export async function noteStrangerConnect(ip: string) {
  await countThisMinute(`sockbad:${ip}`);
}

export async function tooManyStrangers(ip: string) {
  return Number(await redis.get(`sockbad:${ip}:${Math.floor(Date.now() / 60000)}`) ?? 0) >= STRANGER_CONNECTS_A_MINUTE;
}
