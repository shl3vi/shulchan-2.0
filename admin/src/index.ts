import { createApp } from "./app.js";
import { readAdmins } from "./auth.js";
import { openDatabase } from "./db.js";
import { google } from "./google.js";

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

// Railway sets RAILWAY_PUBLIC_DOMAIN to this service's own address.
const address = `https://${required("RAILWAY_PUBLIC_DOMAIN")}`;
const admins = readAdmins(process.env.ADMIN_EMAILS);
if (admins.size === 0) console.warn("ADMIN_EMAILS is empty: nobody can sign in");

const pool = openDatabase(required("DATABASE_URL"));
const app = createApp({
  pool,
  admins,
  provider: google({
    clientId: required("GOOGLE_OAUTH_CLIENT_ID"),
    clientSecret: required("GOOGLE_OAUTH_SECRET"),
    redirectUri: `${address}/auth/callback`,
  }),
});

const port = Number(process.env.PORT ?? 4010);
const server = app.listen(port, () => console.log(`Admin listening on port ${port}`));
process.on("SIGTERM", () => {
  server.close(() => void pool.end().then(() => process.exit(0)));
});
