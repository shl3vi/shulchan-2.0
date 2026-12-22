import { z } from "zod";
import { reportNote } from "./reportNote.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const joinBody = z.object({
  name: z.string().min(1).max(24),
  password: z.string().regex(/^\d{6}$/),
  adminSecret: z.string().regex(uuid).optional(),
  /** Lowercase, so one device sent in other letters is still the same person. */
  personKey: z.string().regex(uuid).toLowerCase(),
  /** What the player joined from. Older apps send none. */
  platform: z.enum(["ios", "android", "web"]).optional(),
}).strict();

export const reportBody = z.object({
  playerId: z.string().min(1),
  secret: z.string().min(1),
  targetId: z.string().min(1),
  reason: z.enum(["name", "camera", "microphone"]),
  /** What happened, in the player's words. Older apps send none. */
  note: reportNote.optional(),
}).strict();

export const blockBody = z.object({
  playerId: z.string().min(1),
  secret: z.string().min(1),
  targetId: z.string().min(1),
}).strict();

export const liveKitBody = z.object({
  playerId: z.string().min(1),
  secret: z.string().min(1),
}).strict();

export const sessionBody = z.object({
  code: z.string().regex(/^[a-f0-9]{64}$/),
  verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
}).strict();

export const appleBody = z.object({
  identityToken: z.string().min(20).max(8000),
  /** The value whose SHA-256 the app gave Apple. Apple wrote that hash into the identity token. */
  nonce: z.string().regex(/^[a-f0-9]{64}$/),
  authorizationCode: z.string().min(1).max(2000).optional(),
  name: z.string().trim().min(1).max(80).optional(),
}).strict();

/** Lowercase letters, digits, dot, dash and underscore. No "@", so a username can never look like an email. */
export const USERNAME = /^[a-z0-9._-]{3,32}$/;

export const passwordSignInBody = z.object({
  username: z.string().trim().toLowerCase().regex(USERNAME),
  password: z.string().min(1).max(256),
}).strict();

export const playerBody = z.object({
  playerId: z.string().min(1),
}).strict();

export const pauseBody = z.object({
  paused: z.boolean(),
}).strict();

export function readSchema<T>(schema: z.ZodType<T>, body: unknown): T | null {
  const parsed = schema.safeParse(body);
  return parsed.success ? parsed.data : null;
}
