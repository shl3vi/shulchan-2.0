import { redis } from "./store.js";

const SIGN_IN_WINDOW_SECONDS = 10 * 60;

function signInLimit() {
  const value = Number(process.env.SIGN_IN_LIMIT ?? 10);
  return Number.isInteger(value) && value > 0 ? value : 10;
}

/** Every way of signing in counts here, so one address gets SIGN_IN_LIMIT tries per ten minutes in all. */
export async function allowSignIn(ip: string) {
  const key = `signin:${ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, SIGN_IN_WINDOW_SECONDS);
  return count <= signInLimit();
}
