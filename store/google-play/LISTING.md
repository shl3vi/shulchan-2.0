# Google Play Console setup for LOOCHKA

Everything Play Console asks for before the first release, in the order the console's
**Dashboard → Set up your app** list shows it. Copy the text, upload the files in this folder.

- Package: `com.loochka`
- Privacy policy: https://loochka.com/privacy
- Account deletion: https://loochka.com/account
- Website: https://loochka.com
- Support email: support@loochka.com

---

## 1. Create app

| Field | Answer |
| --- | --- |
| App name | `LOOCHKA` (the store title; you can add search words later, e.g. `LOOCHKA: Poker & Backgammon`, up to 30 characters) |
| Default language | English (United States) – en-US |
| App or game | **Game** |
| Free or paid | **Free** (it cannot be changed to paid later) |
| Declarations | Tick Developer Program Policies and US export laws |

## 2. Store listing (Grow → Store presence → Main store listing)

**Short description** (75 of 80):

```
Private poker, backgammon, Yatzy and rummy tables for you and your friends.
```

**Full description:**

```
Open a table. Send the link. Play.

LOOCHKA is a private game table on your phone. Pick a game, drop the link in the group chat, and play together, cameras on if you like.

FOUR GAMES
• Texas Hold'em: real seats, blinds and buy-ins for up to nine friends. Deal automatically or when you're ready, buy back in when you run dry, and see every stack in Statistics.
• Backgammon: one on one, with the doubling cube, gammons and backgammons. Tap a checker to see where it can go.
• Yatzy: five dice, three rolls, thirteen boxes, up to six players. The scorecard adds itself up.
• Rummy Tiles: runs, groups and a table you can rework, for two to four players.

HOW IT WORKS
1. Sign in with Google or Apple and open a table.
2. Share it: every table gets its own ID and password, sent as one link.
3. Friends open the link and sit down. They don't need an account.
4. Play. The table keeps the chips, the score and every move.

MADE FOR FRIENDS
• Private by default: only people with the table ID and password can sit down.
• Camera and mic for every seat, live only for the people at your table. Nothing is recorded.
• You run the table: set the blinds and buy-in, remove a seat, or hand admin to someone else.
• Cards are dealt and dice are rolled on our server, and every move is checked there too.
• Report a name, a camera or a microphone, or block a seat.
• English, Hebrew, Spanish, Russian and Arabic.

Chips are for the game. They aren't money, nothing can be bought, and nothing can be cashed out. LOOCHKA is for players 18 and over.
```

**Graphics:**

| Asset | File |
| --- | --- |
| App icon, 512 × 512 | `../../AppIcons/playstore-512.png` |
| Feature graphic, 1024 × 500 | `feature-graphic.png` |
| Phone screenshots, 1080 × 1920 | `screenshots/1-poker.png` … `screenshots/7-host.png` (upload in that order) |

Tablet screenshots are optional; leave them empty for now.

**Hebrew listing** (Store listing → Manage translations → Add your own translations → Hebrew – iw-IL):

- Title: `LOOCHKA`
- Short description: `שולחנות פרטיים לפוקר, שש-בש, יאצי ורמי – לכם ולחברים שלכם.`
- Full description:

```
פותחים שולחן. שולחים קישור. משחקים.

LOOCHKA הוא שולחן משחק פרטי בטלפון. בוחרים משחק, שולחים את הקישור לקבוצה, ומשחקים יחד. אפשר גם עם מצלמות.

ארבעה משחקים
• טקסס הולדם: כיסאות, בליינדים וכניסה, עד תשעה חברים. חלוקה אוטומטית או כשמוכנים, קנייה חוזרת כשנגמרים האסימונים, וכל הערימות בסטטיסטיקה.
• שש-בש: אחד על אחד, עם קוביית הכפלה, מארס וטורקי. נוגעים באבן ורואים לאן היא יכולה לזוז.
• יאצי: חמש קוביות, שלוש הטלות, שלוש-עשרה משבצות, עד שישה שחקנים. כרטיס הניקוד סופר לבד.
• רמי: רצפים, קבוצות ושולחן שאפשר לסדר מחדש, לשניים עד ארבעה.

איך זה עובד
1. מתחברים עם Google או Apple ופותחים שולחן.
2. משתפים: לכל שולחן מזהה וסיסמה משלו, שנשלחים כקישור אחד.
3. החברים פותחים את הקישור ומתיישבים, בלי חשבון.
4. משחקים. השולחן שומר את האסימונים, הניקוד וכל מהלך.

בשביל החברים
• פרטי כברירת מחדל: רק מי שיש לו את המזהה והסיסמה יכול לשבת.
• מצלמה ומיקרופון לכל כיסא, בשידור חי רק לאנשים בשולחן. שום דבר לא מוקלט.
• אתם מנהלים את השולחן: בליינדים, כניסה, הוצאת כיסא או העברת ניהול.
• הקלפים מחולקים והקוביות מוטלות אצלנו בשרת, וכל מהלך נבדק שם.
• אפשר לדווח על שם, מצלמה או מיקרופון, או לחסום כיסא.
• עברית, אנגלית, ספרדית, רוסית וערבית.

האסימונים הם חלק מהמשחק. הם לא כסף, אי אפשר לקנות אותם ואי אפשר לפדות אותם. LOOCHKA מיועד לגילאי 18 ומעלה.
```

## 3. Store settings (Grow → Store presence → Store settings)

| Field | Answer |
| --- | --- |
| App category | Game → **Card** |
| Tags | Card, Board, Casual, Multiplayer (pick the closest the console offers) |
| Email | support@loochka.com |
| Website | https://loochka.com |
| Phone | optional, leave empty |
| External marketing | Your choice |

## 4. App content (Policy → App content)

### Privacy policy
`https://loochka.com/privacy`

### App access
Choose **All or some functionality is restricted**, and add one instruction set:

- Name: `Join a demo table`
- Instructions: *Joining a table needs no account. On the home screen tap Join a table and enter the table ID and password below. Opening a new table needs a Google or Apple sign-in, which reviewers can do with any Google account.*
- Username / password fields: the production debug poker table's ID and its 6-digit password (`DEBUG_TABLE_ID` and `DEBUG_TABLE_PASSWORD` in Railway). Keep that table open; reviewers may come back weeks later.

### Ads
**Yes, my app contains ads** (AdMob banner at the table).

### Content rating
Start the IARC questionnaire, category **Games** (not "All other app types"), email support@loochka.com.

| Question | Answer |
| --- | --- |
| Violence, blood, fear | No |
| Sexuality, nudity | No |
| Language (profanity) | No |
| Controlled substances | No |
| Crude humour | No |
| **Simulated gambling** (gambling themes without real money) | **Yes** |
| Real-money gambling, or anything bought that can be gambled | No |
| Users can interact or communicate (live camera and mic) | **Yes** |
| Shares the user's location | No |
| Digital purchases | No |
| Unrestricted web access | No |

Expect a rating around PEGI 12 / USK 12 / ESRB Teen because of simulated gambling. That is fine: the app's own rule of 18+ is stricter.

### Target audience and content
- Target age groups: **18 and over** only.
- Store presence might unintentionally appeal to children: **No**.

### News app
No.

### Data safety
Overview questions:

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | Yes |
| Is all collected data encrypted in transit? | Yes (HTTPS and secure WebSockets; video over LiveKit's encrypted transport) |
| Do you provide a way for users to request that their data is deleted? | Yes: in the app (Settings → Account) and at https://loochka.com/account |

Data types (Railway, Cloudflare, LiveKit and PostHog process data on LOOCHKA's behalf, so they are **collected**, not **shared**. Only AdMob counts as sharing):

| Data type | Collected | Shared | Ephemeral | Required or optional | Purposes |
| --- | --- | --- | --- | --- | --- |
| Personal info → Name | Yes | No | No | Optional (only hosts sign in) | App functionality, Account management |
| Personal info → Email address | Yes | No | No | Optional (only hosts sign in) | App functionality, Account management |
| Photos and videos → Videos (live camera) | Yes | No | **Yes** | Optional | App functionality |
| Audio → Voice or sound recordings (live mic) | Yes | No | **Yes** | Optional | App functionality |
| App activity → App interactions | Yes | No | No | Required | Analytics |
| App info and performance → Crash logs | Yes | No | No | Required | Analytics |
| App info and performance → Diagnostics | Yes | No | No | Required | Analytics |
| Device or other IDs → Device or other IDs (advertising ID) | Yes | **Yes** (Google AdMob) | No | Required | Advertising or marketing, Analytics |

Do not declare: location, contacts, messages, files, calendar, health, financial info, web history, installed apps.

### Advertising ID
**Yes**, the app uses the advertising ID (the Google Mobile Ads SDK adds the `AD_ID` permission). Purposes: Advertising or marketing, Analytics.

### Government apps, Financial features, Health
No, none, and No.

### Real-money gambling, games and contests
**No.** Chips have no value and cannot be bought or cashed out.

### Foreground service permissions
The app's own manifest no longer asks for one: `expo-audio` background playback is turned off. If the console still asks after the first upload, the LiveKit SDK adds a plain `FOREGROUND_SERVICE` permission with no type. Answer that the app has no foreground service tasks.

## 5. Testing and release

1. **Testing → Internal testing**: create a release, upload the production `.aab` (`eas build --platform android --profile production`), add yourself as a tester. Use this to check the store install works.
2. **Testing → Closed testing**: a personal developer account needs **12 testers opted in for 14 days in a row** before it can apply for production. Add them by email list or Google Group, share the opt-in link, and keep them installed.
3. **Production → Apply for production access** once the 14 days have passed, answer the short questionnaire about the test, then roll out.
4. Countries: Production → Countries/regions. Start with the countries where the five languages are spoken, or all.
