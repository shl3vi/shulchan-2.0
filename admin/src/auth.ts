import { randomBytes, timingSafeEqual } from "node:crypto";
import { Router, type Request, type RequestHandler, type Response } from "express";
import type { IdentityProvider } from "./google.js";

/**
 * Sign-in for the admin site: Google says who you are, and ADMIN_EMAILS says whether you may come in.
 *
 * Sessions live in memory. This is one small process, so a restart only means signing in again, and nothing
 * that could be used to sign in is ever stored. The cookies can't be read by scripts and are sent over HTTPS only.
 */

const SESSION_MS = 12 * 60 * 60 * 1000;
const STATE_MS = 10 * 60 * 1000;
// The __Host- prefix makes the browser refuse the cookie unless it is secure and belongs to this exact address.
const SESSION = "__Host-admin";
const STATE = "__Host-admin-state";
const COOKIE = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

function readCookie(req: Request, name: string) {
  for (const part of (req.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return "";
}

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

/** `ADMIN_EMAILS` is a comma-separated list. Empty means nobody gets in. */
export function readAdmins(value: string | undefined) {
  return new Set((value ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
}

export function createAuth(options: { provider: IdentityProvider; admins: ReadonlySet<string> }) {
  const { provider, admins } = options;
  const sessions = new Map<string, { email: string; expires: number }>();

  function adminOf(req: Request) {
    const token = readCookie(req, SESSION);
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expires > Date.now() && admins.has(session.email)) return session.email;
    sessions.delete(token);
    return null;
  }

  const requireAdmin: RequestHandler = (req, res, next) => {
    const email = adminOf(req);
    if (!email) {
      res.status(401).json({ error: "Sign in first" });
      return;
    }
    res.locals.email = email;
    next();
  };

  const back = (res: Response, problem: string) => res.redirect(`/?problem=${problem}`);
  const router = Router();

  router.get("/auth/google", (_req, res) => {
    const state = randomBytes(32).toString("base64url");
    res.cookie(STATE, state, { ...COOKIE, maxAge: STATE_MS });
    res.redirect(provider.signInUrl(state));
  });

  router.get("/auth/callback", async (req, res) => {
    const expected = readCookie(req, STATE);
    res.clearCookie(STATE, COOKIE);
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    // The state ties the answer to the browser that asked, so nobody can be signed in by following a link.
    if (!code || !same(state, expected)) return back(res, "expired");

    const email = await provider.emailFor(code).catch((error) => {
      console.error("google sign-in:", error instanceof Error ? error.message : error);
      return null;
    });
    if (!email) return back(res, "google");
    if (!admins.has(email)) {
      console.warn("sign-in refused: this Google account is not an admin");
      return back(res, "refused");
    }

    const now = Date.now();
    for (const [token, session] of sessions) if (session.expires <= now) sessions.delete(token);
    const token = randomBytes(32).toString("base64url");
    sessions.set(token, { email, expires: now + SESSION_MS });
    res.cookie(SESSION, token, { ...COOKIE, maxAge: SESSION_MS });
    res.redirect("/");
  });

  router.post("/auth/logout", (req, res) => {
    sessions.delete(readCookie(req, SESSION));
    res.clearCookie(SESSION, COOKIE);
    res.sendStatus(204);
  });

  return { router, requireAdmin, adminOf };
}
