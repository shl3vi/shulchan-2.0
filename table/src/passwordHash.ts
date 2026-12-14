import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Account passwords are kept only as Argon2id hashes (RFC 9106, the first choice of the OWASP password storage
 * guidance), in the standard PHC string form: `$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>`. The string carries its
 * own salt and cost, so the cost can be raised later: a hash made with an older cost still verifies, and
 * `needsRehash` tells sign-in to store a new one.
 *
 * This is not the six-digit table password (password.ts), which only limits wrong guesses at a table.
 */

const derive = promisify(argon2);

/** RFC 9106's second recommended option: 64 MiB, 3 passes, 4 lanes. About 150 ms on one core. */
export const ARGON2_COST = { memory: 64 * 1024, passes: 3, parallelism: 4 } as const;
const SALT_BYTES = 16;
const TAG_BYTES = 32;
/** A longer password costs more to hash, so one can't be used to make each attempt expensive. */
export const MAX_PASSWORD_LENGTH = 256;

type Cost = { memory: number; passes: number; parallelism: number };
type Parsed = Cost & { salt: Buffer; tag: Buffer };

const PHC = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

function b64(buffer: Buffer) {
  return buffer.toString("base64").replace(/=+$/, "");
}

/** Reads a stored hash. Null for anything that isn't an Argon2id hash with a sane cost. */
export function parsePasswordHash(stored: string): Parsed | null {
  const match = PHC.exec(stored);
  if (!match) return null;
  const [memory, passes, parallelism] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const salt = Buffer.from(match[4]!, "base64");
  const tag = Buffer.from(match[5]!, "base64");
  if (parallelism < 1 || parallelism > 16 || passes < 1 || passes > 10) return null;
  if (memory < 8 * parallelism || memory > 256 * 1024) return null;
  if (salt.length < 16 || tag.length < 16) return null;
  return { memory, passes, parallelism, salt, tag };
}

async function tagFor(password: string, salt: Buffer, cost: Cost, length: number) {
  return derive("argon2id", { message: password.normalize("NFC"), nonce: salt, tagLength: length, ...cost });
}

export async function hashPassword(password: string) {
  if (password.length === 0 || password.length > MAX_PASSWORD_LENGTH) throw new Error("password length");
  const salt = randomBytes(SALT_BYTES);
  const tag = await tagFor(password, salt, ARGON2_COST, TAG_BYTES);
  const { memory, passes, parallelism } = ARGON2_COST;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${b64(salt)}$${b64(tag)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const parsed = parsePasswordHash(stored);
  if (!parsed || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) return false;
  const tag = await tagFor(password, parsed.salt, parsed, parsed.tag.length);
  return timingSafeEqual(tag, parsed.tag);
}

/** True when the hash was made with a lower cost than today's, so it should be replaced after a good sign-in. */
export function needsRehash(stored: string) {
  const parsed = parsePasswordHash(stored);
  if (!parsed) return true;
  return parsed.memory < ARGON2_COST.memory || parsed.passes < ARGON2_COST.passes || parsed.parallelism < ARGON2_COST.parallelism;
}

let dummy: Promise<string> | null = null;

/**
 * Hashes the given password against a throwaway hash. Sign-in calls it when the username is unknown, so the answer
 * takes as long as for a real account and timing can't tell which usernames exist.
 */
export async function burnPasswordCheck(password: string) {
  dummy ??= hashPassword(randomBytes(18).toString("base64"));
  await verifyPassword(password.slice(0, MAX_PASSWORD_LENGTH) || "x", await dummy);
}
