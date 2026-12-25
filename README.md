# Shulchan 2.0

Video game tables: poker, backgammon, dice (five dice, a 13-box scorecard) and tiles (tile rummy). The table service owns seats, sockets, admin, pause and idle closing, and keeps each table in Postgres. Each game's rules run in its own engine service, which the table calls over HTTP. Redis carries the lock and "table changed" messages between table processes. Host sign-ins (30 days from last use) are in Postgres, so losing Redis signs nobody out.

```bash
npm run dev
```

That starts Redis, LiveKit, the poker, backgammon, dice and tiles engines, the table service, and a Cloudflare tunnel. Then, from `client/`:

```bash
npx expo run:android
```

Node 24. In each terminal, run `nvm use` after you enter the repo. The `.nvmrc` files do not switch the shell on their own.

Docker and `cloudflared` need to be installed. `brew install cloudflared` if the tunnel command is missing.

LiveKit runs in Docker on this Mac. Phones must be on the same Wi-Fi so the video can reach it. Expo Go cannot load the camera SDK, so use the dev build from `npx expo run:android`.

## Games

Each game lives in two folders, one on each side, and nothing shared names a game:

- `table/src/games/<kind>/`: the server side. It implements `GameModule` in `table/src/games/types.ts`: opening a table, seats, its part of the snapshot (`view`), its moves, its stored deadline (turn clock, auto-deal), its app config section, its engine health and its debug page.
- `client/src/games/<kind>/`: the app side. It implements `GameEntry` in `client/src/games/types.ts`: the table screen, the lobby card and the opening form. Inside, `model/` holds the game without drawing and `screens/` only draws. The rules are one file in the engine (`<kind>-engine/src/rules.ts`), which the app imports as `@rules/<kind>`. See `client/src/games/docs/README.md`; `client/src/games/layers.test.ts` enforces it in CI.
- One line in each list of games: `table/src/games/index.ts` and `client/src/games/registry.ts`.
- Its engine service, `<kind>-engine/`, started from `scripts/dev.mjs` and deployed as its own Railway service.

The snapshot every phone gets is the shared part (players, you, pause, idle), a shared `status` (phase, whose move, turn deadline), and the game's own part under `game`. Every game move is one `move` socket event, `{ type, ...input }`. A refused move comes back as `error` with a `code` the app translates. Every game has a turn clock. When it runs out the server plays the turn: poker folds or checks, Yatzy scores the dice, Rummy draws a tile, and backgammon plays the first legal moves. Backgammon, Yatzy and Rummy share `table/src/turnClock.ts`; their admin can change the time or turn it off. The stored table is `{ v: 2, ...shared, game: { kind, ... } }`.

To remove a game, delete its two folders and its engine, and its line in each list and in `scripts/dev.mjs`. Typecheck and tests then pass with nothing else changed. A test on each side (`games/boundaries.test.ts`) fails if shared code imports a game folder or one game imports another.

`docs/game-separation.html` shows both sides as diagrams.

Every game has a permanent debug table, switched on by `DEBUG_<PREFIX>_TABLE_ID` and `DEBUG_<PREFIX>_DASHBOARD_ID` (at least 16 characters), with an optional six-digit `DEBUG_<PREFIX>_TABLE_PASSWORD`. Its page at `/dev/<kind>/<dashboard id>` adds players and plays for whoever is to act. The prefixes are `DEBUG` (poker), `DEBUG_BG`, `DEBUG_DICE` and `DEBUG_TILES`. Yatzy has one per rule set: `DEBUG_DICE` at `/dev/dice` plays the rules in `DEBUG_DICE_TABLE_RULES` (`na`, the default), and `DEBUG_DICE_SC` and `DEBUG_DICE_MAXI` at `/dev/dice-sc` and `/dev/dice-maxi` always play Scandinavian and Maxi Yatzy.

Tests: `npm test --prefix table` and `npm test --prefix client`. Typecheck: `npm run typecheck` in either, and in each engine.

API tests: `npm run test:api --prefix table` starts the four engines and the real table service against Postgres and Redis (`docker compose up -d redis postgres`) and checks sign-in, the HTTP routes and the socket events from outside, as the app does. They use their own `shulchan_test` database and Redis database 15, wiped at the start of each run, so dev data is never touched. Run one file with `npm run test:api --prefix table -- test/api/sockets.test.mts`.

CI (`.github/workflows/ci.yml`) runs the typecheck of every engine and the table, the unit tests and the API tests on every push. Railway waits for it before deploying, so a red run does not reach production.

## Admin site

`admin/` is a small site of its own for running LOOCHKA: a sidebar of sections, **Reports** (what players reported) and **Support** (what people sent from Support in the app), each newest first, with search, filters and sorting, **Bans**, and **Features**. A report opens with the player's note, everything else reported about the same device, and its actions: remove that device from the table, close the table, ban the device, or ban the account that opened the table. A banned device cannot sit at any table; a banned account cannot open one and is signed out. Bans stay until an admin lifts them on the Bans page. A support message opens in full, with a button to reply by email. Nothing announces a new one, so look there regularly. Reports and support messages are deleted after 90 days (`table/src/retention.ts`). It is its own Railway service (`admin`) at that service's Railway address, and is never served from loochka.com.

- There are two ways to sign in, and the page offers only the ones that are set up:
  - A username and password: `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`. Make the hash with `npm run hash-password --prefix table`; the password itself is never on the server. Five wrong tries lock that address out for 15 minutes.
  - Google, for the accounts in `ADMIN_EMAILS` (comma-separated). It uses the same Google client as the app, so `https://<its Railway address>/auth/callback` has to be one of that client's redirect URIs.
- It reads the same Postgres as the table service, over connections Postgres keeps read-only.
- Its actions are calls to the table service's `/moderation` routes (`table/src/moderation.ts`), which own the live tables. Set `TABLE_URL` (the table service's address, e.g. its Railway private address) and `MODERATION_TOKEN` (at least 32 characters) on the admin service, and the same `MODERATION_TOKEN` on the table service. Without them the admin site still shows reports and bans, with the actions turned off, and the table service has no `/moderation` routes.
- Sessions last 12 hours and live in memory, so a deploy signs everyone out.
- `npm run dev --prefix admin` opens it on http://localhost:4010 with made-up reports and messages and no real sign-in. `npm test --prefix admin` needs `docker compose up -d postgres`.

**Features** holds switches that change the app at once, with no deploy. Each is a row in the `flags` table, sent to the app in `/api/config` under `flags`; `table/src/flags.ts` lists them and says how to add one. There is one today, `iphoneWebHost`, on to begin with: Safari and Chrome on an iPhone can sign in and open tables without installing the web app. Off, they are asked to install first, like every other browser tab. Like the install rule, it decides what the web app shows; it is not a security limit.

A new section is a link in the sidebar of `admin/public/admin.html`, its page, its entry in `SECTIONS` in `admin.js`, and its route under `/api` in `admin/src/app.ts`, where everything needs a signed-in admin.

## Cloud

Railway hosts Redis, Postgres, the table service (`shulchan-server`), and one engine service per game. The engines have no public domain. The table reaches them on Railway's private network and sends `ENGINE_TOKEN`, the same value set on every service. The poker engine checks each betting action, the backgammon engine rolls the dice and checks every move, the dice engine rolls and scores every box, and the tiles engine shuffles, deals and checks every set on the table. `/health` fails only when Redis or Postgres is down; each engine is reported on its own. A phone only sends what the player wants to do. The table stores the result. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` on the table service from the LiveKit Cloud project. Video cannot run on Railway. LiveKit must not create rooms by itself: set `room.auto_create: false` in the config of a LiveKit server you host, or turn off creating rooms when a participant joins in a LiveKit Cloud project's settings. The table service makes each room, so a token kept from a room that ended cannot open it again. When someone who used video leaves or is removed, the table moves to a new room (`mediaEpoch`) and the other phones follow by themselves, so their old token is no use.

Store reviewers sign in with a username and password, under Google and Apple, because they can't use their own accounts. There is no sign-up: the account comes from `REVIEW_ACCOUNT_USERNAME` and `REVIEW_ACCOUNT_PASSWORD_HASH` (and optional `REVIEW_ACCOUNT_NAME`) on the table service, written to `password_accounts` at every start. Only an Argon2id hash is ever stored; make one with `npm run hash-password --prefix table`, which reads the password from stdin. To change the password, replace the hash and restart. Deleting the account in the app removes its tables and sign-ins, then the account is made again, empty, for the next reviewer.

Time the server or an engine was down is given back to tables, so an outage does not close them. `docs/runbook.md` says what happens on its own when something is down, and what to do by hand.

An installable APK, from `client/`:

```bash
npx eas-cli@latest build --platform android --profile preview
```

That build talks to `https://loochka.com`. Sideload the APK; it does not need Metro or this Mac.

## Browser

A guest without the app can play in the browser. The table service serves the web build at `/play`, and the share link (`/join`) opens the app when it is installed and `/play/join` when it is not. On an iPhone the link opens the app directly, without the page: `/.well-known/apple-app-site-association` (served when `APPLE_TEAM_ID` is set) and `associatedDomains` in `client/app.json` are its two halves. A player in a browser tab can join a table and use camera and mic, but cannot sign in or open a table, except in Safari or Chrome on an iPhone (see Features below). The server never makes a guest admin. `session.summary` counts `appJoins` and `webJoins`.

The browser version can be installed from `/play` (a web app with its own icon and window: `client/public/manifest.webmanifest` and `sw.js`). A tab opens on the same home as the app, and "Create a new table" there shows how to install. Inside Instagram, Threads or Facebook, which can't install anything, it first asks that app to open the page in the phone's own browser (`leaveAppUrl` in `client/src/pwa/installWay.ts`); the iPhone addresses for that are undocumented, so the page left behind also says how to do it by hand. Once installed, that page signs in with Google or a password and opens tables. `client/src/ui/PageSlide.web.tsx` slides the pages as the phone's navigator does. `client/src/pwa/install.ts` tells an installed app from a tab, and which tabs may sign in. That only decides what is shown; the server asks for a sign-in either way. The host is admin of the table they open, because only they are given its admin secret. Google returns to `/play/auth` on the same origin as `GOOGLE_OAUTH_REDIRECT_URI`. The service worker keeps only pages and scripts under `/play`, so the app opens offline but does not play offline.

The web version, in a browser tab or installed, can show a banner at the table from Google AdSense; the app's banner is AdMob. It has its own switch in `PUBLIC_CONFIG`, off by default: `"ads": { "web": { "mode": "live", "clientId": "ca-pub-…", "slotId": "…" } }`. `test` draws an empty box in its place and asks Google for nothing. It asks for one ad per visit to a table and never swaps or hides it, because AdSense forbids both (`client/src/ads/placement.ts`). Before `live`, publish the European consent message in AdSense, under Privacy & messaging, and leave Auto ads off.

`npm run build --prefix table` (Railway's build command) also builds it, into `table/public/play`, which is not in git. If that step fails, the server still deploys, without `/play`, and the link only opens the app. `SKIP_WEB=1` skips it. Set `REQUIRE_WEB=1` on Railway to make a failed browser build fail the whole build instead, so the deploy is refused and the last working version keeps running. To build only the browser version, from `client/`:

```bash
npm run export:web
```
