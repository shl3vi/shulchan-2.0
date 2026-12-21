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
1. Sign in with Google and open a table.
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
1. מתחברים עם Google ופותחים שולחן.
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

The other three app languages use the same title, `LOOCHKA`, and the app's own words for the games and chips.

**Spanish listing** (the same text for Spanish – Latin America es-419, United States es-US and Spain es-ES):

- Short description: `Mesas privadas de póker, backgammon, Yatzy y rummy para ti y tus amigos.`
- Full description:

```
Abre una mesa. Envía el enlace. Juega.

LOOCHKA es una mesa de juego privada en tu teléfono. Elige un juego, comparte el enlace en el chat del grupo y a jugar juntos, con cámara si te apetece.

CUATRO JUEGOS
• Texas Hold'em: sitios de verdad, ciegas y entrada para hasta nueve amigos. Reparte automáticamente o cuando estés listo, vuelve a comprar cuando te quedes sin fichas y mira cada pila en Estadísticas.
• Backgammon: uno contra uno, con el cubo doblador, gammons y backgammons. Toca una ficha para ver adónde puede ir.
• Yatzy: cinco dados, tres tiradas, trece casillas, hasta seis jugadores. La hoja de puntos se suma sola.
• Rummy Tiles: escaleras, grupos y una mesa que puedes reordenar, para dos a cuatro jugadores.

CÓMO FUNCIONA
1. Entra con Google y abre una mesa.
2. Compártela: cada mesa tiene su propio ID y contraseña, enviados en un solo enlace.
3. Tus amigos abren el enlace y se sientan. No necesitan cuenta.
4. A jugar. La mesa guarda las fichas, los puntos y cada jugada.

HECHO PARA AMIGOS
• Privada por defecto: solo quien tiene el ID y la contraseña de la mesa puede sentarse.
• Cámara y micrófono en cada sitio, en vivo solo para quienes están en tu mesa. No se graba nada.
• Tú diriges la mesa: fija las ciegas y la entrada, quita un sitio o pasa el control de admin a otra persona.
• Las cartas se reparten y los dados se tiran en nuestro servidor, y cada jugada también se comprueba allí.
• Reporta un nombre, una cámara o un micrófono, o bloquea un sitio.
• Español, inglés, hebreo, ruso y árabe.

Las fichas son del juego. No son dinero, no se puede comprar nada y no se pueden cobrar. LOOCHKA es para mayores de 18 años.
```

**Russian listing** (Russian – ru-RU):

- Short description: `Закрытые столы для покера, нардов, Ятзи и румми — для вас и ваших друзей.`
- Full description:

```
Откройте стол. Отправьте ссылку. Играйте.

LOOCHKA — это закрытый игровой стол в вашем телефоне. Выберите игру, отправьте ссылку в групповой чат и играйте вместе, если хотите — с камерами.

ЧЕТЫРЕ ИГРЫ
• Техасский холдем: настоящие места, блайнды и бай-ин, до девяти друзей. Раздача автоматически или когда вы готовы, докупка, когда фишки закончились, и все стеки в Статистике.
• Нарды: один на один, с кубом удвоения, марсом и коксом. Нажмите на шашку, чтобы увидеть, куда она может пойти.
• Ятзи: пять кубиков, три броска, тринадцать клеток, до шести игроков. Таблица очков считает сама.
• Румми: ряды, группы и стол, который можно перестраивать, для двух–четырёх игроков.

КАК ЭТО РАБОТАЕТ
1. Войдите через Google и откройте стол.
2. Поделитесь: у каждого стола свой ID и пароль, они отправляются одной ссылкой.
3. Друзья открывают ссылку и садятся за стол. Аккаунт им не нужен.
4. Играйте. Стол хранит фишки, счёт и каждый ход.

ДЛЯ ДРУЗЕЙ
• Закрыто по умолчанию: сесть может только тот, у кого есть ID и пароль стола.
• Камера и микрофон на каждом месте, в прямом эфире только для тех, кто за вашим столом. Ничего не записывается.
• Стол ведёте вы: блайнды и бай-ин, убрать место или передать права админа другому.
• Карты раздаются и кубики бросаются на нашем сервере, и каждый ход тоже проверяется там.
• Пожалуйтесь на имя, камеру или микрофон или заблокируйте место.
• Русский, английский, иврит, испанский и арабский.

Фишки нужны для игры. Это не деньги: ничего нельзя купить и ничего нельзя обналичить. LOOCHKA — для игроков от 18 лет.
```

**Arabic listing** (Arabic – ar):

- Short description: `طاولات خاصة للبوكر والنرد وياتزي والرامي، لك ولأصدقائك.`
- Full description:

```
افتح طاولة. أرسل الرابط. العب.

LOOCHKA طاولة لعب خاصة على هاتفك. اختر لعبة، وأرسل الرابط إلى مجموعة الدردشة، والعبوا معاً، مع الكاميرات إن أردتم.

أربع ألعاب
• تكساس هولدم: مقاعد حقيقية ورهانات ومبلغ دخول، حتى تسعة أصدقاء. وزّع الأوراق تلقائياً أو عندما تكون جاهزاً، واشترِ من جديد عندما تنفد رقائقك، وشاهد رصيد الجميع في الإحصاءات.
• النرد: واحد ضد واحد، مع مكعب المضاعفة والفوز المضاعف والثلاثي. المس قطعة لترى أين يمكنها أن تتحرك.
• ياتزي: خمسة مكعبات نرد، ثلاث رميات، ثلاث عشرة خانة، حتى ستة لاعبين. بطاقة النقاط تجمع نفسها.
• رامي: متتاليات ومجموعات وطاولة يمكنك إعادة ترتيبها، من لاعبَين إلى أربعة.

كيف تعمل
1. سجّل الدخول بحساب Google وافتح طاولة.
2. شاركها: لكل طاولة معرّف وكلمة مرور خاصان بها، يُرسلان في رابط واحد.
3. يفتح أصدقاؤك الرابط ويجلسون. لا يحتاجون إلى حساب.
4. العبوا. تحفظ الطاولة الرقائق والنقاط وكل حركة.

مصممة للأصدقاء
• خاصة افتراضياً: لا يجلس إلا من لديه معرّف الطاولة وكلمة مرورها.
• كاميرا وميكروفون لكل مقعد، بث مباشر فقط لمن هم على طاولتك. لا يُسجَّل أي شيء.
• أنت من يدير الطاولة: حدّد الرهانات ومبلغ الدخول، أو أزل مقعداً، أو انقل الإشراف إلى شخص آخر.
• تُوزَّع الأوراق وتُرمى مكعبات النرد على خادمنا، وتُفحص كل حركة هناك أيضاً.
• أبلغ عن اسم أو كاميرا أو ميكروفون، أو احظر مقعداً.
• العربية والإنجليزية والعبرية والإسبانية والروسية.

الرقائق جزء من اللعبة. ليست مالاً، ولا يمكن شراء أي شيء، ولا يمكن صرف أي شيء. LOOCHKA مخصص لمن هم في سن 18 عاماً فما فوق.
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
Choose **All or some functionality is restricted**, and add two instruction sets.

The first, for opening a table:

- Name: `Open a table (review account)`
- Instructions: *On the home screen tap Create a new table. Under Sign in with Google, enter the username and password below in the Username and Password fields and sign in. This account is only for review: deleting it in Settings → Account empties it, and it is ready again for the next review.*
- Username / password fields: the review account, `REVIEW_ACCOUNT_USERNAME` and its password (Railway keeps only the hash in `REVIEW_ACCOUNT_PASSWORD_HASH`, so take the password from where you stored it).

The second, for joining one:

- Name: `Join a demo table`
- Instructions: *Joining a table needs no account. On the home screen tap Join a table and enter the table ID and password below.*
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

Data types (Railway, Cloudflare, LiveKit and PostHog process data on LOOCHKA's behalf, so they are **collected**, not **shared**. Only AdMob counts as sharing: the Google Mobile Ads SDK sends its own data to Google. Its rows follow Google's [data disclosure for the Google Mobile Ads SDK](https://developers.google.com/admob/android/privacy/play-data-disclosure); check that page again before you submit, in case Google changed it):

| Data type | Collected | Shared | Ephemeral | Required or optional | Purposes |
| --- | --- | --- | --- | --- | --- |
| Personal info → Name (the name a player types to sit at a table, the Google or Apple name of a host, and the name on a support message) | Yes | No | No | Required (a seat needs a name) | App functionality, Account management, Fraud prevention, security and compliance |
| Personal info → Email address (of a host, and the one on a support message) | Yes | No | No | Optional (only hosts sign in or people who write to support) | App functionality, Account management |
| Personal info → User IDs (the Google or Apple account ID, or the username, of a host) | Yes | No | No | Optional (only hosts sign in) | App functionality, Account management |
| Location → Approximate location (the ad SDK estimates it from the IP address) | Yes | **Yes** (Google AdMob) | No | Required | Advertising or marketing, Analytics |
| Photos and videos → Videos (live camera) | Yes | No | **Yes** | Optional | App functionality |
| Audio → Voice or sound recordings (live mic) | Yes | No | **Yes** | Optional | App functionality |
| App activity → App interactions (table events on our side; ad views and taps in the ad SDK) | Yes | **Yes** (Google AdMob) | No | Required | Analytics, Advertising or marketing |
| App activity → Other user-generated content (the optional note on a player report, and what someone writes to support) | Yes | No | No | Optional | App functionality, Fraud prevention, security and compliance |
| App info and performance → Crash logs | Yes | No | No | Required | Analytics |
| App info and performance → Diagnostics (our error counts; the ad SDK's own diagnostics) | Yes | **Yes** (Google AdMob) | No | Required | Analytics, Advertising or marketing |
| Device or other IDs → Device or other IDs (the app's own device ID, used for blocks, reports and bans; the advertising ID, used by the ad SDK) | Yes | **Yes** (Google AdMob, advertising ID only) | No | Required | App functionality, Fraud prevention, security and compliance, Advertising or marketing, Analytics |

Do not declare: precise location, contacts, messages, files, calendar, health, financial info, web history, installed apps.

### Advertising ID
**Yes**, the app uses the advertising ID (the Google Mobile Ads SDK adds the `AD_ID` permission). Purposes: Advertising or marketing, Analytics.

### Government apps, Financial features, Health
No, none, and No.

### Real-money gambling, games and contests
**No.** Chips have no value and cannot be bought or cashed out.

### Foreground service permissions
The app has none. `expo-audio` background playback is off, the screen-sharing service the WebRTC library declares is removed from the manifest (`client/plugins/withoutScreenShareService.js`), and `FOREGROUND_SERVICE` is in `blockedPermissions`. If the console still asks after the first upload, open the bundle in App bundle explorer, see which permission it lists, and add it to `blockedPermissions` in `client/app.json`.

## 5. Testing and release

1. **Testing → Internal testing**: create a release, upload the production `.aab` (`eas build --platform android --profile production`), add yourself as a tester. Use this to check the store install works.
2. **Testing → Closed testing**: a personal developer account needs **12 testers opted in for 14 days in a row** before it can apply for production. Add them by email list or Google Group, share the opt-in link, and keep them installed.
3. **Production → Apply for production access** once the 14 days have passed, answer the short questionnaire about the test, then roll out.
4. Countries: Production → Countries/regions. Start with the countries where the five languages are spoken, or all.
