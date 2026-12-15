import { argon2, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";

/**
 * The one username and password that open the admin site, from ADMIN_USERNAME and ADMIN_PASSWORD_HASH.
 * The hash is the same Argon2id string the table service keeps for its accounts (table/src/passwordHash.ts),
 * made there with `npm run hash-password`. The password itself is never on the server.
 */

const derive = promisify(argon2);
const PHC = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

const FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
/** Each check takes 64 MB for a moment, so a flood of them may not run side by side. */
const CHECKS_AT_ONCE = 2;

export const signInBody = z.object({
  username: z.string().trim().toLowerCase().min(1).max(64),
  password: z.string().min(1).max(256),
}).strict();

function parseHash(stored: string) {
  const match = PHC.exec(stored);
  if (!match) return null;
  const [memory, passes, parallelism] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const [salt, tag] = [Buffer.from(match[4]!, "base64"), Buffer.from(match[5]!, "base64")];
  if (memory > 256 * 1024 || passes < 1 || passes > 10 || parallelism < 1 || parallelism > 16 || memory < 8 * parallelism) return null;
  if (salt.length < 16 || tag.length < 16) return null;
  return { memory, passes, parallelism, salt, tag };
}

export type PasswordSignIn = ReturnType<typeof passwordSignIn>;

/** Both variables or neither: half a login, or a hash that can't be read, stops the start instead of failing quietly. */
export function readPasswordSignIn(env: NodeJS.ProcessEnv) {
  const username = env.ADMIN_USERNAME?.trim().toLowerCase();
  const hash = env.ADMIN_PASSWORD_HASH?.trim();
  if (!username && !hash) return null;
  if (!username || !hash) throw new Error("Set both ADMIN_USERNAME and ADMIN_PASSWORD_HASH, or neither");
  return passwordSignIn(username, hash);
}

export function passwordSignIn(username: string, hash: string) {
  const expected = parseHash(hash);
  if (!expected) throw new Error("ADMIN_PASSWORD_HASH is not an Argon2id hash. Make one with `npm run hash-password --prefix table`");
  const { salt, tag, ...cost } = expected;
  const misses = new Map<string, { count: number; until: number }>();
  let checking = 0;

  /** "locked" after five misses from one address in fifteen minutes; that address then waits, even with the right password. */
  return async function check(given: z.infer<typeof signInBody>, ip: string, now = Date.now()): Promise<"ok" | "wrong" | "locked"> {
    for (const [address, miss] of misses) if (miss.until <= now) misses.delete(address);
    const miss = misses.get(ip) ?? { count: 0, until: now + WINDOW_MS };
    if (miss.count >= FAILS || checking >= CHECKS_AT_ONCE) return "locked";
    // Counted before the check, so many guesses sent at once can't slip in under the limit.
    miss.count += 1;
    misses.set(ip, miss);
    checking += 1;
    try {
      // The password is checked whatever the username, so the answer takes as long and doesn't tell which was wrong.
      const made = await derive("argon2id", { message: given.password.normalize("NFC"), nonce: salt, tagLength: tag.length, ...cost });
      if (!timingSafeEqual(made, tag) || given.username !== username) return "wrong";
    } finally {
      checking -= 1;
    }
    misses.delete(ip);
    return "ok";
  };
}
