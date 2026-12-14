import { randomBytes } from "node:crypto";
import { Router } from "express";
import { REFUSAL } from "./errors.js";
import { burnPasswordCheck, hashPassword, needsRehash, parsePasswordHash, verifyPassword } from "./passwordHash.js";
import { passwordSignInBody, readSchema, USERNAME } from "./schema.js";
import { allowSignIn } from "./signInLimit.js";
import {
  deletePasswordAccountRecord,
  readPasswordAccount,
  replacePasswordHash,
  saveHostSession,
  savePasswordAccount,
  type Host,
  type PasswordAccount,
} from "./signIns.js";
import { redis } from "./store.js";

/**
 * Sign-in with a username and password. There is no sign-up yet: accounts are made on the server, today only the
 * store review account below. Sign-up will add a route that hashes with `hashPassword` and calls
 * `savePasswordAccount`; signing in, deleting and the host session already work for any account in the table.
 *
 * What keeps it safe:
 * - The password is checked against an Argon2id hash (passwordHash.ts) and is never logged or stored.
 * - A wrong username and a wrong password get the same answer in the same time, so neither can be probed.
 * - Each address shares the sign-in limit with Google and Apple, and repeated failures lock the username for a while.
 * - A success gives the same 30-day host session as Google and Apple, kept only as a hash of its token.
 */

export const PASSWORD_SUB = "password:";

const FAIL_WINDOW_SECONDS = 15 * 60;

function limit(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/** Seconds this username is still locked for, from this address or from everywhere. */
async function lockedFor(username: string, ip: string) {
  const [pair, account] = await Promise.all([redis.ttl(`pwsignin-lock:${username}:${ip}`), redis.ttl(`pwsignin-lock:${username}`)]);
  return Math.max(pair, account, 0);
}

async function bump(key: string) {
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, FAIL_WINDOW_SECONDS);
  return count;
}

/** Five misses from one address lock that address out of this username; fifty from anywhere lock everyone out. */
async function noteFailure(username: string, ip: string) {
  const [pair, account] = await Promise.all([bump(`pwsignin-fail:${username}:${ip}`), bump(`pwsignin-fail:${username}`)]);
  const pairOver = pair - limit("PASSWORD_SIGN_IN_FAILS", 5);
  if (pairOver > 0) await redis.set(`pwsignin-lock:${username}:${ip}`, "1", { EX: Math.min(900, 30 * 2 ** Math.min(pairOver - 1, 5)) });
  if (account > limit("PASSWORD_SIGN_IN_FAILS_ACCOUNT", 50)) await redis.set(`pwsignin-lock:${username}`, "1", { EX: FAIL_WINDOW_SECONDS });
}

async function clearFailures(username: string, ip: string) {
  await redis.del([`pwsignin-fail:${username}:${ip}`, `pwsignin-lock:${username}:${ip}`]);
}

/** The host a password account signs in as. An account without an email is known to its tables by its username. */
export function passwordHost(account: Pick<PasswordAccount, "username" | "email" | "name">): Host {
  return { sub: `${PASSWORD_SUB}${account.username}`, email: account.email ?? account.username, ...(account.name ? { name: account.name } : {}) };
}

export const passwordSignInRouter = Router();

passwordSignInRouter.post("/auth/password", async (req, res) => {
  const wrong = () => res.status(401).json({ error: "Wrong username or password", code: REFUSAL.signInWrong });
  const body = readSchema(passwordSignInBody, req.body);
  const ip = req.ip ?? "unknown";
  if (!(await allowSignIn(ip))) {
    res.status(429).json({ error: "Too many sign-in attempts. Try again in a few minutes.", code: REFUSAL.signInAttempts });
    return;
  }
  if (!body) {
    // A username that can't exist still takes the time of a real check.
    await burnPasswordCheck(typeof req.body?.password === "string" ? req.body.password : "");
    wrong();
    return;
  }
  const { username, password } = body;
  if ((await lockedFor(username, ip)) > 0) {
    res.status(429).json({ error: "Too many sign-in attempts. Try again in a few minutes.", code: REFUSAL.signInAttempts });
    return;
  }
  const account = await readPasswordAccount(username);
  const ok = account ? await verifyPassword(password, account.passwordHash) : (await burnPasswordCheck(password), false);
  if (!account || !ok) {
    await noteFailure(username, ip);
    wrong();
    return;
  }
  await clearFailures(username, ip);
  if (needsRehash(account.passwordHash)) await replacePasswordHash(username, account.passwordHash, await hashPassword(password));
  const host = passwordHost(account);
  const token = randomBytes(32).toString("hex");
  await saveHostSession(token, host);
  res.json({ token, email: host.email, ...(host.name ? { name: host.name } : {}) });
});

/**
 * The account Google Play and App Store reviewers sign in with, since they can't use a Google or Apple account of
 * their own. It comes from the service's variables, never from the code: REVIEW_ACCOUNT_USERNAME, and
 * REVIEW_ACCOUNT_PASSWORD_HASH made with `npm run hash-password`. The password itself is never on the server.
 */
function reviewAccount(env: NodeJS.ProcessEnv = process.env): PasswordAccount | null {
  const username = env.REVIEW_ACCOUNT_USERNAME?.trim().toLowerCase();
  const passwordHash = env.REVIEW_ACCOUNT_PASSWORD_HASH?.trim();
  if (!username || !passwordHash) return null;
  const name = env.REVIEW_ACCOUNT_NAME?.trim();
  return { username, passwordHash, ...(name ? { name } : {}) };
}

/** Checked at startup: half a review account, or a hash that isn't Argon2id, stops the start instead of failing quietly. */
export function assertReviewAccount(env: NodeJS.ProcessEnv = process.env) {
  const username = env.REVIEW_ACCOUNT_USERNAME?.trim();
  const passwordHash = env.REVIEW_ACCOUNT_PASSWORD_HASH?.trim();
  if (!username && !passwordHash) return;
  if (!username || !passwordHash) throw new Error("Set both REVIEW_ACCOUNT_USERNAME and REVIEW_ACCOUNT_PASSWORD_HASH, or neither");
  if (!USERNAME.test(username.toLowerCase())) throw new Error("REVIEW_ACCOUNT_USERNAME may use only a-z, 0-9, dot, dash and underscore (3 to 32)");
  if (!parsePasswordHash(passwordHash)) throw new Error("REVIEW_ACCOUNT_PASSWORD_HASH is not an Argon2id hash. Make one with `npm run hash-password`");
}

/** Writes the review account from the variables, so changing them and restarting changes its password. */
export async function ensureReviewAccount() {
  const account = reviewAccount();
  if (account) await savePasswordAccount(account);
}

/**
 * Deleting a password account removes it. The review account is made again at once, empty, because reviewers
 * may try deleting it and the next reviewer still has to get in. Its tables and sign-ins are gone either way.
 */
export async function deletePasswordAccount(sub: string | undefined) {
  if (!sub?.startsWith(PASSWORD_SUB)) return;
  const username = sub.slice(PASSWORD_SUB.length);
  await deletePasswordAccountRecord(username);
  if (reviewAccount()?.username === username) await ensureReviewAccount();
}
