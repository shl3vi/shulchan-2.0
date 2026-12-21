import { join } from "node:path";
import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import type { Pool } from "pg";
import { createAuth, type SignIn } from "./auth.js";
import { findReports, readReport, reportsQuery } from "./reports.js";
import { findMessages, messagesQuery, readMessage } from "./support.js";

const publicDir = fileURLToPath(new URL("../public", import.meta.url));

/** The whole site, given its database and sign-in, so tests can run it with their own. */
export function createApp(options: { pool: Pool } & SignIn) {
  const { pool } = options;
  const auth = createAuth(options);
  const app = express();
  app.set("trust proxy", 1);
  // Player names are shown here, so the page may only run its own script file.
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'"],
        connectSrc: ["'self'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  }));
  app.use((_req, res, next) => {
    res.setHeader("x-robots-tag", "noindex, nofollow");
    res.setHeader("cache-control", "no-store");
    next();
  });

  app.get("/health", async (_req, res) => {
    const ok = await pool.query("SELECT 1").then(() => true, () => false);
    res.status(ok ? 200 : 503).json({ ok });
  });

  app.use(auth.router);

  app.use("/api", auth.requireAdmin);
  app.get("/api/me", (_req, res) => {
    res.json({ name: res.locals.name });
  });
  app.get("/api/reports", async (req, res) => {
    const query = reportsQuery.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: "Invalid filter" });
      return;
    }
    res.json(await findReports(pool, query.data));
  });

  app.get("/api/reports/:id", async (req, res) => {
    const found = await readReport(pool, req.params.id);
    if (found) res.json(found);
    else res.status(404).json({ error: "Not found" });
  });

  app.get("/api/support", async (req, res) => {
    const query = messagesQuery.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: "Invalid filter" });
      return;
    }
    res.json(await findMessages(pool, query.data));
  });

  app.get("/api/support/:id", async (req, res) => {
    const found = await readMessage(pool, req.params.id);
    if (found) res.json(found);
    else res.status(404).json({ error: "Not found" });
  });

  app.use("/assets", express.static(publicDir, { index: false, cacheControl: false }));
  // The page reads its own address and shows that section's list, or the one report or message.
  app.get(["/", "/reports/:id", "/support", "/support/:id"], (req, res) => {
    res.sendFile(join(publicDir, auth.adminOf(req) ? "admin.html" : "sign-in.html"), { cacheControl: false });
  });
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  const failed: ErrorRequestHandler = (error, _req, res, next) => {
    // A request the parser refused (too big, or not JSON) is the sender's fault, and its body is not for the log.
    const status = typeof error?.status === "number" && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error);
    if (res.headersSent) next(error);
    else if (status !== 500) res.status(status).json({ error: "Invalid request" });
    else res.status(500).json({ error: "Something went wrong" });
  };
  app.use(failed);
  return app;
}
