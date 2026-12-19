import type { GameCopy, Lang, YatzySwitch } from "./types.js";

/**
 * The two Yatzy rule sets beside North American (the "yatzy" page): Scandinavian Yatzy and Maxi
 * Yatzy, in every language, and the switcher that links the three pages. Kept together so each
 * translation sits beside the others. Checked against dice-engine/src/rules.ts.
 */
type Variants = { switch: YatzySwitch; sc: GameCopy; maxi: GameCopy };

const en: Variants = {
  switch: { label: "Yatzy rules", names: { yatzy: "North American", "scandinavian-yatzy": "Scandinavian", "maxi-yatzy": "Maxi Yatzy" } },
  sc: {
    name: "Scandinavian Yatzy",
    title: "How to play Scandinavian Yatzy",
    metaTitle: "Scandinavian Yatzy Rules: 15 Boxes, Pairs, 50 Bonus | LOOCHKA",
    description:
      "Scandinavian Yatzy rules in plain words: three rolls a turn, the 15 boxes with pairs and fixed straights, and the 50-point bonus at 63.",
    lede: "Five dice, 15 boxes, and every point comes from the dice. Roll up to three times a turn. After 15 rounds, the highest total wins.",
    facts: [["1–6", "players"], ["5", "dice"], ["15", "rounds"]],
    figure: "One to five: the small straight, worth 15.",
    summary: "Five dice and 15 boxes, with pairs and fixed straights. Every box scores its dice, and 63 on top adds 50.",
    players: "1–6 players",
    length: "About 25 min",
    quick: [
      ["Turn", "Roll up to three times. Keep any dice between rolls."],
      ["Score", "Write the dice in one empty box, even for 0."],
      ["Top", "63 or more in the top six boxes adds 50."],
      ["Yatzy", "Five of a kind is 50. A second one earns nothing extra."],
      ["End", "After 15 rounds the highest total wins."],
    ],
    sections: [
      {
        id: "goal",
        title: "The goal",
        blocks: [
          { p: "Each player has a scorecard with **15 boxes**. Every turn you fill one of them. When every box is full, the player with the highest total wins. Equal totals share the win." },
        ],
      },
      {
        id: "turn",
        title: "Your turn",
        blocks: [
          {
            steps: [
              ["Roll all five dice", "That is your first roll."],
              ["Keep what you like", "Set aside any dice you want to keep, and roll the rest again. You can do this twice, for three rolls in all. You can stop early."],
              ["Score in one box", "Pick one empty box for the dice you ended with. If they don’t fit, you still fill a box, with 0."],
            ],
          },
          { app: "The card shows each straight as its run, 1–5 and 2–6. Tap a die to keep it, and tap it again to let it go." },
        ],
      },
      {
        id: "top",
        title: "The top section",
        blocks: [
          { p: "Six boxes, one for each number. Each counts only the dice that show its number. Three fours in the Fours box score 12." },
          { p: "If your top six boxes add up to **63 or more**, you get a **50-point bonus**. That is three of each number." },
        ],
      },
      {
        id: "bottom",
        title: "The bottom section",
        blocks: [
          {
            table: {
              caption: "What each box needs, and what it scores",
              head: ["Box", "Needs", "Scores"],
              rows: [
                ["One pair", "Two dice the same", "Those 2 dice"],
                ["Two pairs", "Two pairs of different numbers", "Those 4 dice"],
                ["Three of a kind", "Three dice the same", "Those 3 dice"],
                ["Four of a kind", "Four dice the same", "Those 4 dice"],
                ["Full house", "Three of one number and two of another", "All 5 dice"],
                ["Small straight", "1-2-3-4-5", "15"],
                ["Large straight", "2-3-4-5-6", "20"],
                ["Chance", "Anything", "All 5 dice"],
                ["Yatzy", "All five dice the same", "50"],
              ],
            },
          },
          { p: "With more than one way to fill a box, the best one counts: two pairs of sixes and fives in One pair score 12." },
        ],
      },
      {
        id: "differs",
        title: "How it differs from North American",
        blocks: [
          {
            list: [
              "Pairs and kinds count only the matching dice: three fours in Three of a kind score 12, whatever the other two show.",
              "The straights are fixed runs and score their dice: 15 and 20.",
              "Full house scores its dice, not 25.",
              "The top bonus is 50, and there is no extra Yatzy bonus and no joker.",
            ],
          },
        ],
      },
      {
        id: "end",
        title: "End of the game",
        blocks: [
          { p: "After 15 rounds every box is full. Add the top boxes, the 50 bonus if you made it, and the bottom boxes. The highest total wins." },
          { tip: "Pairs are easy to fill and worth little. Save them for a poor roll, and keep Chance for a big one." },
        ],
      },
    ],
    faq: [
      ["Is five the same a full house?", "No. A full house needs three of one number and two of a different one."],
      ["Does Three of a kind count all five dice?", "No. Only the three matching dice count. Three fours score 12."],
      ["Is there a bonus for a second Yatzy?", "No. A second Yatzy scores only in the box you write it in."],
      ["Do I have to use all three rolls?", "No. You can score after the first or second roll."],
      ["Can I play alone?", "Yes. A Yatzy table works with one player up to six."],
    ],
    cta: "Open a Scandinavian Yatzy table",
  },
  maxi: {
    name: "Maxi Yatzy",
    title: "How to play Maxi Yatzy",
    metaTitle: "Maxi Yatzy Rules: Six Dice, 20 Boxes, Saved Rolls | LOOCHKA",
    description:
      "Maxi Yatzy rules in plain words: six dice, three rolls a turn, saved rolls, the 20 boxes from pairs to Maxi Yatzy, and the 100-point bonus at 84.",
    lede: "Six dice, 20 boxes. Roll up to three times a turn, and keep any roll you skip for a later turn. After 20 rounds, the highest total wins.",
    facts: [["1–6", "players"], ["6", "dice"], ["20", "rounds"]],
    figure: "One to six: a full straight, worth 21.",
    summary: "Six dice and 20 boxes, with villa, tower and saved rolls. 84 on top adds 100, and six the same is 100.",
    players: "1–6 players",
    length: "About 40 min",
    quick: [
      ["Turn", "Roll up to three times. Keep any dice between rolls."],
      ["Saved rolls", "A roll you don’t use is saved. Spend it on a later turn."],
      ["Score", "Write the dice in one empty box, even for 0."],
      ["Top", "84 or more in the top six boxes adds 100."],
      ["Maxi Yatzy", "Six of a kind is 100."],
    ],
    sections: [
      {
        id: "goal",
        title: "The goal",
        blocks: [
          { p: "Each player has a scorecard with **20 boxes**. Every turn you fill one of them. When every box is full, the player with the highest total wins. Equal totals share the win." },
        ],
      },
      {
        id: "turn",
        title: "Your turn",
        blocks: [
          {
            steps: [
              ["Roll all six dice", "That is your first roll."],
              ["Keep what you like", "Set aside any dice you want to keep, and roll the rest again, up to three rolls in all. Stop early and the rolls you skipped are saved."],
              ["Score in one box", "Pick one empty box for the dice you ended with. If they don’t fit, you still fill a box, with 0."],
            ],
          },
          { app: "Tap a die to keep it, and tap it again to let it go. The scorecard shows what each box would score." },
        ],
      },
      {
        id: "top",
        title: "The top section",
        blocks: [
          { p: "Six boxes, one for each number. Each counts only the dice that show its number. Four fives in the Fives box score 20." },
          { p: "If your top six boxes add up to **84 or more**, you get a **100-point bonus**. That is four of each number." },
        ],
      },
      {
        id: "bottom",
        title: "The bottom section",
        blocks: [
          {
            table: {
              caption: "What each box needs, and what it scores",
              head: ["Box", "Needs", "Scores"],
              rows: [
                ["One pair", "Two dice the same", "Those 2 dice"],
                ["Two pairs", "Two pairs of different numbers", "Those 4 dice"],
                ["Three pairs", "Three pairs of different numbers", "All 6 dice"],
                ["Three of a kind", "Three dice the same", "Those 3 dice"],
                ["Four of a kind", "Four dice the same", "Those 4 dice"],
                ["Five of a kind", "Five dice the same", "Those 5 dice"],
                ["Full house", "Three of one number and two of another", "Those 5 dice"],
                ["Villa", "Three of one number and three of another", "All 6 dice"],
                ["Tower", "Four of one number and two of another", "All 6 dice"],
                ["Small straight", "1-2-3-4-5", "15"],
                ["Large straight", "2-3-4-5-6", "20"],
                ["Full straight", "1-2-3-4-5-6", "21"],
                ["Chance", "Anything", "All 6 dice"],
                ["Maxi Yatzy", "All six dice the same", "100"],
              ],
            },
          },
          { p: "With more than one way to fill a box, the best one counts: 6-6-6-2-2-1 in Full house scores 22." },
        ],
      },
      {
        id: "saved",
        title: "Saved rolls",
        blocks: [
          {
            list: [
              "Score before your third roll, and the rolls you skipped are saved.",
              "On a later turn, after your three rolls, you can roll again with a saved roll, as many times as you have them. Keep dice between them as usual.",
              "Saved rolls left at the end are worth nothing.",
            ],
          },
          { app: "The Roll button shows your saved rolls in a dark chip beside the three dots. They are used only after this turn’s three rolls." },
        ],
      },
      {
        id: "end",
        title: "End of the game",
        blocks: [
          { p: "After 20 rounds every box is full. Add the top boxes, the 100 bonus if you made it, and the bottom boxes. The highest total wins." },
          { tip: "A good first roll is worth taking: scoring early saves rolls for the turns that need them." },
        ],
      },
    ],
    faq: [
      ["When can I use a saved roll?", "After your turn’s three rolls, as many times as you have saved rolls. You can keep dice between them."],
      ["Are saved rolls worth points at the end?", "No. Rolls still saved when the game ends are worth nothing."],
      ["Can six the same count as three pairs?", "No. The three pairs must be of different numbers."],
      ["Does Five of a kind score all six dice?", "No. Only the five matching dice count."],
      ["Can I play alone?", "Yes. A Yatzy table works with one player up to six."],
    ],
    cta: "Open a Maxi Yatzy table",
  },
};

const he: Variants = {
  switch: { label: "חוקי יאצי", names: { yatzy: "צפון אמריקאי", "scandinavian-yatzy": "סקנדינבי", "maxi-yatzy": "מקסי יאצי" } },
  sc: {
    name: "יאצי סקנדינבי",
    title: "איך משחקים יאצי סקנדינבי",
    metaTitle: "חוקי יאצי סקנדינבי: 15 משבצות, זוגות ובונוס 50 | LOOCHKA",
    description: "חוקי יאצי סקנדינבי במילים פשוטות: שלוש הטלות בתור, 15 המשבצות עם זוגות ורצפים קבועים, ובונוס 50 נקודות ב-63.",
    lede: "חמש קוביות, 15 משבצות, וכל נקודה באה מהקוביות. מטילים עד שלוש פעמים בתור. אחרי 15 סבבים, הסכום הגבוה מנצח.",
    facts: [["1–6", "שחקנים"], ["5", "קוביות"], ["15", "סבבים"]],
    figure: "מאחת עד חמש: הרצף הקטן, ששווה 15.",
    summary: "חמש קוביות ו-15 משבצות, עם זוגות ורצפים קבועים. כל משבצת סופרת את הקוביות שלה, ו-63 למעלה מוסיף 50.",
    players: "1–6 שחקנים",
    length: "כ-25 דקות",
    quick: [
      ["תור", "מטילים עד שלוש פעמים. שומרים קוביות בין ההטלות."],
      ["ניקוד", "רושמים את הקוביות במשבצת ריקה אחת, גם ב-0."],
      ["למעלה", "63 ומעלה בשש המשבצות העליונות מוסיף 50."],
      ["יאצי", "חמש קוביות זהות שוות 50. יאצי נוסף לא נותן בונוס."],
      ["סוף", "אחרי 15 סבבים הסכום הגבוה מנצח."],
    ],
    sections: [
      {
        id: "goal",
        title: "המטרה",
        blocks: [
          { p: "לכל שחקן יש כרטיס ניקוד עם **15 משבצות**. בכל תור ממלאים אחת מהן. כשכל המשבצות מלאות, השחקן עם הסכום הגבוה מנצח. סכומים שווים חולקים את הניצחון." },
        ],
      },
      {
        id: "turn",
        title: "התור שלך",
        blocks: [
          {
            steps: [
              ["מטילים את כל חמש הקוביות", "זו ההטלה הראשונה."],
              ["שומרים מה שטוב", "שמים בצד קוביות שרוצים לשמור, ומטילים שוב את השאר. אפשר לעשות את זה פעמיים, שלוש הטלות בסך הכול. אפשר לעצור קודם."],
              ["רושמים במשבצת אחת", "בוחרים משבצת ריקה לקוביות שנשארו. אם הן לא מתאימות, עדיין ממלאים משבצת, ב-0."],
            ],
          },
          { app: "בכרטיס כל רצף מופיע עם המספרים שלו, 1–5 ו-2–6. מקישים על קובייה כדי לשמור אותה, ושוב כדי לשחרר." },
        ],
      },
      {
        id: "top",
        title: "החלק העליון",
        blocks: [
          { p: "שש משבצות, אחת לכל מספר. כל אחת סופרת רק את הקוביות שמראות את המספר שלה. שלוש ארבע במשבצת הארבע שוות 12." },
          { p: "אם שש המשבצות העליונות מסתכמות ב-**63 ומעלה**, מקבלים **בונוס של 50 נקודות**. זה שלוש מכל מספר." },
        ],
      },
      {
        id: "bottom",
        title: "החלק התחתון",
        blocks: [
          {
            table: {
              caption: "מה כל משבצת צריכה, וכמה היא שווה",
              head: ["משבצת", "צריך", "שווה"],
              rows: [
                ["זוג", "שתי קוביות זהות", "שתי הקוביות"],
                ["שני זוגות", "שני זוגות של מספרים שונים", "ארבע הקוביות"],
                ["שלוש זהות", "שלוש קוביות זהות", "שלוש הקוביות"],
                ["ארבע זהות", "ארבע קוביות זהות", "ארבע הקוביות"],
                ["פול האוס", "שלוש ממספר אחד ושתיים ממספר אחר", "סכום חמש הקוביות"],
                ["רצף קטן", "1-2-3-4-5", "15"],
                ["רצף גדול", "2-3-4-5-6", "20"],
                ["צ׳אנס", "כל דבר", "סכום חמש הקוביות"],
                ["יאצי", "כל חמש הקוביות זהות", "50"],
              ],
            },
          },
          { p: "כשיש יותר מדרך אחת למלא משבצת, הטובה ביותר נספרת: זוג שישיות וזוג חמישיות במשבצת הזוג שווים 12." },
        ],
      },
      {
        id: "differs",
        title: "מה שונה מהחוקים הצפון אמריקאיים",
        blocks: [
          {
            list: [
              "בזוגות ובזהות נספרות רק הקוביות התואמות: שלוש ארבע במשבצת שלוש זהות שוות 12, לא משנה מה מראות האחרות.",
              "הרצפים קבועים ושווים את סכום הקוביות: 15 ו-20.",
              "פול האוס שווה את סכום הקוביות, לא 25.",
              "הבונוס העליון הוא 50, ואין בונוס יאצי נוסף ואין ג׳וקר.",
            ],
          },
        ],
      },
      {
        id: "end",
        title: "סוף המשחק",
        blocks: [
          { p: "אחרי 15 סבבים כל המשבצות מלאות. מחברים את המשבצות העליונות, את בונוס ה-50 אם הגעתם אליו, ואת המשבצות התחתונות. הסכום הגבוה מנצח." },
          { tip: "זוגות קל למלא והם שווים מעט. שמרו אותם להטלה חלשה, ואת הצ׳אנס להטלה גבוהה." },
        ],
      },
    ],
    faq: [
      ["חמש קוביות זהות הן פול האוס?", "לא. פול האוס צריך שלוש ממספר אחד ושתיים ממספר אחר."],
      ["שלוש זהות סופרת את כל חמש הקוביות?", "לא. רק שלוש הקוביות התואמות נספרות. שלוש ארבע שוות 12."],
      ["יש בונוס על יאצי שני?", "לא. יאצי שני שווה רק במשבצת שבה רושמים אותו."],
      ["חייבים להשתמש בכל שלוש ההטלות?", "לא. אפשר לרשום אחרי ההטלה הראשונה או השנייה."],
      ["אפשר לשחק לבד?", "כן. שולחן יאצי עובד עם שחקן אחד ועד שישה."],
    ],
    cta: "פתחו שולחן יאצי סקנדינבי",
  },
  maxi: {
    name: "מקסי יאצי",
    title: "איך משחקים מקסי יאצי",
    metaTitle: "חוקי מקסי יאצי: שש קוביות, 20 משבצות והטלות שמורות | LOOCHKA",
    description: "חוקי מקסי יאצי במילים פשוטות: שש קוביות, שלוש הטלות בתור, הטלות שמורות, 20 המשבצות מזוג ועד מקסי יאצי, ובונוס 100 ב-84.",
    lede: "שש קוביות, 20 משבצות. מטילים עד שלוש פעמים בתור, והטלה שמוותרים עליה נשמרת לתור אחר. אחרי 20 סבבים, הסכום הגבוה מנצח.",
    facts: [["1–6", "שחקנים"], ["6", "קוביות"], ["20", "סבבים"]],
    figure: "מאחת עד שש: רצף מלא, ששווה 21.",
    summary: "שש קוביות ו-20 משבצות, עם וילה, מגדל והטלות שמורות. 84 למעלה מוסיף 100, ושש זהות שוות 100.",
    players: "1–6 שחקנים",
    length: "כ-40 דקות",
    quick: [
      ["תור", "מטילים עד שלוש פעמים. שומרים קוביות בין ההטלות."],
      ["הטלות שמורות", "הטלה שלא משתמשים בה נשמרת. משתמשים בה בתור מאוחר יותר."],
      ["ניקוד", "רושמים את הקוביות במשבצת ריקה אחת, גם ב-0."],
      ["למעלה", "84 ומעלה בשש המשבצות העליונות מוסיף 100."],
      ["מקסי יאצי", "שש קוביות זהות שוות 100."],
    ],
    sections: [
      {
        id: "goal",
        title: "המטרה",
        blocks: [
          { p: "לכל שחקן יש כרטיס ניקוד עם **20 משבצות**. בכל תור ממלאים אחת מהן. כשכל המשבצות מלאות, השחקן עם הסכום הגבוה מנצח. סכומים שווים חולקים את הניצחון." },
        ],
      },
      {
        id: "turn",
        title: "התור שלך",
        blocks: [
          {
            steps: [
              ["מטילים את כל שש הקוביות", "זו ההטלה הראשונה."],
              ["שומרים מה שטוב", "שמים בצד קוביות שרוצים לשמור, ומטילים שוב את השאר, עד שלוש הטלות בסך הכול. עוצרים קודם, וההטלות שוויתרתם עליהן נשמרות."],
              ["רושמים במשבצת אחת", "בוחרים משבצת ריקה לקוביות שנשארו. אם הן לא מתאימות, עדיין ממלאים משבצת, ב-0."],
            ],
          },
          { app: "מקישים על קובייה כדי לשמור אותה, ושוב כדי לשחרר. כרטיס הניקוד מראה כמה כל משבצת תהיה שווה." },
        ],
      },
      {
        id: "top",
        title: "החלק העליון",
        blocks: [
          { p: "שש משבצות, אחת לכל מספר. כל אחת סופרת רק את הקוביות שמראות את המספר שלה. ארבע חמש במשבצת החמש שוות 20." },
          { p: "אם שש המשבצות העליונות מסתכמות ב-**84 ומעלה**, מקבלים **בונוס של 100 נקודות**. זה ארבע מכל מספר." },
        ],
      },
      {
        id: "bottom",
        title: "החלק התחתון",
        blocks: [
          {
            table: {
              caption: "מה כל משבצת צריכה, וכמה היא שווה",
              head: ["משבצת", "צריך", "שווה"],
              rows: [
                ["זוג", "שתי קוביות זהות", "שתי הקוביות"],
                ["שני זוגות", "שני זוגות של מספרים שונים", "ארבע הקוביות"],
                ["שלושה זוגות", "שלושה זוגות של מספרים שונים", "סכום שש הקוביות"],
                ["שלוש זהות", "שלוש קוביות זהות", "שלוש הקוביות"],
                ["ארבע זהות", "ארבע קוביות זהות", "ארבע הקוביות"],
                ["חמש זהות", "חמש קוביות זהות", "חמש הקוביות"],
                ["פול האוס", "שלוש ממספר אחד ושתיים ממספר אחר", "חמש הקוביות"],
                ["וילה", "שלוש ממספר אחד ושלוש ממספר אחר", "סכום שש הקוביות"],
                ["מגדל", "ארבע ממספר אחד ושתיים ממספר אחר", "סכום שש הקוביות"],
                ["רצף קטן", "1-2-3-4-5", "15"],
                ["רצף גדול", "2-3-4-5-6", "20"],
                ["רצף מלא", "1-2-3-4-5-6", "21"],
                ["צ׳אנס", "כל דבר", "סכום שש הקוביות"],
                ["מקסי יאצי", "כל שש הקוביות זהות", "100"],
              ],
            },
          },
          { p: "כשיש יותר מדרך אחת למלא משבצת, הטובה ביותר נספרת: 6-6-6-2-2-1 במשבצת פול האוס שווה 22." },
        ],
      },
      {
        id: "saved",
        title: "הטלות שמורות",
        blocks: [
          {
            list: [
              "רושמים לפני ההטלה השלישית, וההטלות שוויתרתם עליהן נשמרות.",
              "בתור מאוחר יותר, אחרי שלוש ההטלות, אפשר להטיל שוב עם הטלה שמורה, כמה פעמים שיש לכם. שומרים קוביות ביניהן כרגיל.",
              "הטלות שמורות שנשארו בסוף לא שוות נקודות.",
            ],
          },
          { app: "כפתור ההטלה מראה את ההטלות השמורות כאן בעיגול כהה ליד שלוש הנקודות. משתמשים בהן רק אחרי שלוש ההטלות של התור." },
        ],
      },
      {
        id: "end",
        title: "סוף המשחק",
        blocks: [
          { p: "אחרי 20 סבבים כל המשבצות מלאות. מחברים את המשבצות העליונות, את בונוס ה-100 אם הגעתם אליו, ואת המשבצות התחתונות. הסכום הגבוה מנצח." },
          { tip: "הטלה ראשונה טובה שווה לקחת: רישום מוקדם שומר הטלות לתורות שצריכים אותן." },
        ],
      },
    ],
    faq: [
      ["מתי אפשר להשתמש בהטלה שמורה?", "אחרי שלוש ההטלות של התור, כמה פעמים שיש לכם הטלות שמורות. אפשר לשמור קוביות ביניהן."],
      ["הטלות שמורות שוות נקודות בסוף?", "לא. הטלות שעדיין שמורות בסוף המשחק לא שוות כלום."],
      ["שש קוביות זהות נחשבות שלושה זוגות?", "לא. שלושת הזוגות צריכים להיות של מספרים שונים."],
      ["חמש זהות סופרת את כל שש הקוביות?", "לא. רק חמש הקוביות התואמות נספרות."],
      ["אפשר לשחק לבד?", "כן. שולחן יאצי עובד עם שחקן אחד ועד שישה."],
    ],
    cta: "פתחו שולחן מקסי יאצי",
  },
};

const es: Variants = {
  switch: { label: "Reglas del Yatzy", names: { yatzy: "Norteamericano", "scandinavian-yatzy": "Escandinavo", "maxi-yatzy": "Maxi Yatzy" } },
  sc: {
    name: "Yatzy escandinavo",
    title: "Cómo jugar al Yatzy escandinavo",
    metaTitle: "Reglas del Yatzy escandinavo: 15 casillas y bono de 50 | LOOCHKA",
    description:
      "Las reglas del Yatzy escandinavo en palabras sencillas: tres tiradas por turno, las 15 casillas con parejas y escaleras fijas, y el bono de 50 con 63.",
    lede: "Cinco dados, 15 casillas, y cada punto sale de los dados. Tira hasta tres veces por turno. Tras 15 rondas, gana el total más alto.",
    facts: [["1–6", "jugadores"], ["5", "dados"], ["15", "rondas"]],
    figure: "Del uno al cinco: la escalera corta, que vale 15.",
    summary: "Cinco dados y 15 casillas, con parejas y escaleras fijas. Cada casilla suma sus dados, y 63 arriba da 50.",
    players: "1–6 jugadores",
    length: "Unos 25 min",
    quick: [
      ["Turno", "Tira hasta tres veces. Guarda los dados que quieras entre tiradas."],
      ["Anotar", "Anota los dados en una casilla vacía, aunque sea con 0."],
      ["Arriba", "63 o más en las seis casillas de arriba suma 50."],
      ["Yatzy", "Cinco iguales valen 50. Un segundo Yatzy no da nada extra."],
      ["Final", "Tras 15 rondas gana el total más alto."],
    ],
    sections: [
      {
        id: "goal",
        title: "El objetivo",
        blocks: [
          { p: "Cada jugador tiene una tarjeta con **15 casillas**. En cada turno llenas una. Cuando todas están llenas, gana el total más alto. Los empates comparten la victoria." },
        ],
      },
      {
        id: "turn",
        title: "Tu turno",
        blocks: [
          {
            steps: [
              ["Tira los cinco dados", "Esa es tu primera tirada."],
              ["Guarda lo que te guste", "Aparta los dados que quieras y vuelve a tirar el resto. Puedes hacerlo dos veces, tres tiradas en total. Puedes parar antes."],
              ["Anota en una casilla", "Elige una casilla vacía para los dados que te quedaron. Si no encajan, igual llenas una casilla, con 0."],
            ],
          },
          { app: "La tarjeta muestra cada escalera con sus números, 1–5 y 2–6. Toca un dado para guardarlo y tócalo otra vez para soltarlo." },
        ],
      },
      {
        id: "top",
        title: "La parte de arriba",
        blocks: [
          { p: "Seis casillas, una por número. Cada una cuenta solo los dados que muestran su número. Tres cuatros en la casilla de cuatros valen 12." },
          { p: "Si tus seis casillas de arriba suman **63 o más**, ganas un **bono de 50 puntos**. Son tres de cada número." },
        ],
      },
      {
        id: "bottom",
        title: "La parte de abajo",
        blocks: [
          {
            table: {
              caption: "Qué necesita cada casilla y cuánto vale",
              head: ["Casilla", "Necesita", "Vale"],
              rows: [
                ["Pareja", "Dos dados iguales", "Esos 2 dados"],
                ["Dobles parejas", "Dos parejas de números distintos", "Esos 4 dados"],
                ["Trío", "Tres dados iguales", "Esos 3 dados"],
                ["Póker", "Cuatro dados iguales", "Esos 4 dados"],
                ["Full", "Tres de un número y dos de otro", "Los 5 dados"],
                ["Escalera corta", "1-2-3-4-5", "15"],
                ["Escalera larga", "2-3-4-5-6", "20"],
                ["Libre", "Cualquier cosa", "Los 5 dados"],
                ["Yatzy", "Los cinco dados iguales", "50"],
              ],
            },
          },
          { p: "Si una casilla se puede llenar de más de una forma, cuenta la mejor: una pareja de seises y otra de cincos en Pareja valen 12." },
        ],
      },
      {
        id: "differs",
        title: "En qué se diferencia del norteamericano",
        blocks: [
          {
            list: [
              "Las parejas, el trío y el póker cuentan solo los dados iguales: tres cuatros en Trío valen 12, muestren lo que muestren los otros dos.",
              "Las escaleras son fijas y valen la suma de sus dados: 15 y 20.",
              "El full vale la suma de sus dados, no 25.",
              "El bono de arriba es 50, y no hay bono por Yatzy extra ni comodín.",
            ],
          },
        ],
      },
      {
        id: "end",
        title: "Final de la partida",
        blocks: [
          { p: "Tras 15 rondas todas las casillas están llenas. Suma las de arriba, el bono de 50 si lo lograste y las de abajo. Gana el total más alto." },
          { tip: "Las parejas son fáciles y valen poco. Guárdalas para una mala tirada, y deja Libre para una buena." },
        ],
      },
    ],
    faq: [
      ["¿Cinco iguales cuentan como full?", "No. El full necesita tres de un número y dos de otro distinto."],
      ["¿El trío cuenta los cinco dados?", "No. Solo cuentan los tres dados iguales. Tres cuatros valen 12."],
      ["¿Hay bono por un segundo Yatzy?", "No. Un segundo Yatzy solo vale en la casilla donde lo anotes."],
      ["¿Tengo que usar las tres tiradas?", "No. Puedes anotar después de la primera o la segunda."],
      ["¿Puedo jugar solo?", "Sí. Una mesa de Yatzy funciona con uno hasta seis jugadores."],
    ],
    cta: "Abrir una mesa de Yatzy escandinavo",
  },
  maxi: {
    name: "Maxi Yatzy",
    title: "Cómo jugar al Maxi Yatzy",
    metaTitle: "Reglas del Maxi Yatzy: seis dados, 20 casillas | LOOCHKA",
    description:
      "Las reglas del Maxi Yatzy en palabras sencillas: seis dados, tres tiradas por turno, tiradas guardadas, las 20 casillas y el bono de 100 con 84.",
    lede: "Seis dados, 20 casillas. Tira hasta tres veces por turno y guarda para otro turno la tirada que no uses. Tras 20 rondas, gana el total más alto.",
    facts: [["1–6", "jugadores"], ["6", "dados"], ["20", "rondas"]],
    figure: "Del uno al seis: una escalera completa, que vale 21.",
    summary: "Seis dados y 20 casillas, con villa, torre y tiradas guardadas. 84 arriba da 100, y seis iguales valen 100.",
    players: "1–6 jugadores",
    length: "Unos 40 min",
    quick: [
      ["Turno", "Tira hasta tres veces. Guarda los dados que quieras entre tiradas."],
      ["Tiradas guardadas", "La tirada que no usas se guarda. Úsala en un turno posterior."],
      ["Anotar", "Anota los dados en una casilla vacía, aunque sea con 0."],
      ["Arriba", "84 o más en las seis casillas de arriba suma 100."],
      ["Maxi Yatzy", "Seis iguales valen 100."],
    ],
    sections: [
      {
        id: "goal",
        title: "El objetivo",
        blocks: [
          { p: "Cada jugador tiene una tarjeta con **20 casillas**. En cada turno llenas una. Cuando todas están llenas, gana el total más alto. Los empates comparten la victoria." },
        ],
      },
      {
        id: "turn",
        title: "Tu turno",
        blocks: [
          {
            steps: [
              ["Tira los seis dados", "Esa es tu primera tirada."],
              ["Guarda lo que te guste", "Aparta los dados que quieras y vuelve a tirar el resto, hasta tres tiradas en total. Si paras antes, las tiradas que no usaste se guardan."],
              ["Anota en una casilla", "Elige una casilla vacía para los dados que te quedaron. Si no encajan, igual llenas una casilla, con 0."],
            ],
          },
          { app: "Toca un dado para guardarlo y tócalo otra vez para soltarlo. La tarjeta muestra cuánto valdría cada casilla." },
        ],
      },
      {
        id: "top",
        title: "La parte de arriba",
        blocks: [
          { p: "Seis casillas, una por número. Cada una cuenta solo los dados que muestran su número. Cuatro cincos en la casilla de cincos valen 20." },
          { p: "Si tus seis casillas de arriba suman **84 o más**, ganas un **bono de 100 puntos**. Son cuatro de cada número." },
        ],
      },
      {
        id: "bottom",
        title: "La parte de abajo",
        blocks: [
          {
            table: {
              caption: "Qué necesita cada casilla y cuánto vale",
              head: ["Casilla", "Necesita", "Vale"],
              rows: [
                ["Pareja", "Dos dados iguales", "Esos 2 dados"],
                ["Dobles parejas", "Dos parejas de números distintos", "Esos 4 dados"],
                ["Tres parejas", "Tres parejas de números distintos", "Los 6 dados"],
                ["Trío", "Tres dados iguales", "Esos 3 dados"],
                ["Póker", "Cuatro dados iguales", "Esos 4 dados"],
                ["Repóker", "Cinco dados iguales", "Esos 5 dados"],
                ["Full", "Tres de un número y dos de otro", "Esos 5 dados"],
                ["Villa", "Tres de un número y tres de otro", "Los 6 dados"],
                ["Torre", "Cuatro de un número y dos de otro", "Los 6 dados"],
                ["Escalera corta", "1-2-3-4-5", "15"],
                ["Escalera larga", "2-3-4-5-6", "20"],
                ["Escalera completa", "1-2-3-4-5-6", "21"],
                ["Libre", "Cualquier cosa", "Los 6 dados"],
                ["Maxi Yatzy", "Los seis dados iguales", "100"],
              ],
            },
          },
          { p: "Si una casilla se puede llenar de más de una forma, cuenta la mejor: 6-6-6-2-2-1 en Full vale 22." },
        ],
      },
      {
        id: "saved",
        title: "Tiradas guardadas",
        blocks: [
          {
            list: [
              "Anota antes de tu tercera tirada y las tiradas que no usaste se guardan.",
              "En un turno posterior, después de tus tres tiradas, puedes volver a tirar con una tirada guardada, tantas veces como tengas. Guarda dados entre ellas como siempre.",
              "Las tiradas guardadas que queden al final no valen nada.",
            ],
          },
          { app: "El botón Tirar muestra tus tiradas guardadas en una ficha oscura junto a los tres puntos. Solo se usan después de las tres tiradas del turno." },
        ],
      },
      {
        id: "end",
        title: "Final de la partida",
        blocks: [
          { p: "Tras 20 rondas todas las casillas están llenas. Suma las de arriba, el bono de 100 si lo lograste y las de abajo. Gana el total más alto." },
          { tip: "Una buena primera tirada merece anotarse: anotar pronto guarda tiradas para los turnos que las necesiten." },
        ],
      },
    ],
    faq: [
      ["¿Cuándo puedo usar una tirada guardada?", "Después de las tres tiradas de tu turno, tantas veces como tiradas guardadas tengas. Puedes guardar dados entre ellas."],
      ["¿Las tiradas guardadas dan puntos al final?", "No. Las tiradas que sigan guardadas al acabar la partida no valen nada."],
      ["¿Seis iguales cuentan como tres parejas?", "No. Las tres parejas deben ser de números distintos."],
      ["¿El repóker cuenta los seis dados?", "No. Solo cuentan los cinco dados iguales."],
      ["¿Puedo jugar solo?", "Sí. Una mesa de Yatzy funciona con uno hasta seis jugadores."],
    ],
    cta: "Abrir una mesa de Maxi Yatzy",
  },
};

const ru: Variants = {
  switch: { label: "Правила Ятзи", names: { yatzy: "Североамериканские", "scandinavian-yatzy": "Скандинавские", "maxi-yatzy": "Макси Ятзи" } },
  sc: {
    name: "Скандинавский Ятзи",
    title: "Как играть в скандинавский Ятзи",
    metaTitle: "Правила скандинавского Ятзи: 15 клеток и бонус 50 | LOOCHKA",
    description:
      "Правила скандинавского Ятзи простыми словами: три броска за ход, 15 клеток с парами и фиксированными стритами и бонус 50 очков за 63.",
    lede: "Пять костей, 15 клеток, и каждое очко дают кости. До трёх бросков за ход. Через 15 раундов побеждает наибольшая сумма.",
    facts: [["1–6", "игроков"], ["5", "костей"], ["15", "раундов"]],
    figure: "От одного до пяти: малый стрит, 15 очков.",
    summary: "Пять костей и 15 клеток, с парами и фиксированными стритами. Каждая клетка считает свои кости, а 63 наверху дают 50.",
    players: "1–6 игроков",
    length: "Около 25 мин",
    quick: [
      ["Ход", "До трёх бросков. Между бросками можно оставить любые кости."],
      ["Очки", "Запишите кости в одну пустую клетку, даже за 0."],
      ["Верх", "63 и больше в шести верхних клетках дают ещё 50."],
      ["Ятзи", "Пять одинаковых — 50. За второй Ятзи бонуса нет."],
      ["Конец", "Через 15 раундов побеждает наибольшая сумма."],
    ],
    sections: [
      {
        id: "goal",
        title: "Цель",
        blocks: [
          { p: "У каждого игрока карточка из **15 клеток**. Каждый ход вы заполняете одну. Когда все клетки заполнены, побеждает наибольшая сумма. При равенстве победу делят." },
        ],
      },
      {
        id: "turn",
        title: "Ваш ход",
        blocks: [
          {
            steps: [
              ["Бросьте все пять костей", "Это ваш первый бросок."],
              ["Оставьте нужные", "Отложите кости, которые хотите оставить, и перебросьте остальные. Так можно сделать дважды, всего три броска. Можно остановиться раньше."],
              ["Запишите в одну клетку", "Выберите пустую клетку для итоговых костей. Если они не подходят, клетку всё равно нужно заполнить, нулём."],
            ],
          },
          { app: "На карточке каждый стрит подписан своими числами, 1–5 и 2–6. Нажмите на кость, чтобы оставить её, и ещё раз, чтобы отпустить." },
        ],
      },
      {
        id: "top",
        title: "Верхняя часть",
        blocks: [
          { p: "Шесть клеток, по одной на каждое число. Каждая считает только кости со своим числом. Три четвёрки в клетке четвёрок дают 12." },
          { p: "Если шесть верхних клеток в сумме дают **63 или больше**, вы получаете **бонус 50 очков**. Это по три каждого числа." },
        ],
      },
      {
        id: "bottom",
        title: "Нижняя часть",
        blocks: [
          {
            table: {
              caption: "Что нужно для каждой клетки и сколько она даёт",
              head: ["Клетка", "Нужно", "Очки"],
              rows: [
                ["Пара", "Две одинаковые кости", "Эти 2 кости"],
                ["Две пары", "Две пары разных чисел", "Эти 4 кости"],
                ["Тройка", "Три одинаковые кости", "Эти 3 кости"],
                ["Каре", "Четыре одинаковые кости", "Эти 4 кости"],
                ["Фулл-хаус", "Три одного числа и две другого", "Все 5 костей"],
                ["Малый стрит", "1-2-3-4-5", "15"],
                ["Большой стрит", "2-3-4-5-6", "20"],
                ["Шанс", "Что угодно", "Все 5 костей"],
                ["Ятзи", "Все пять костей одинаковые", "50"],
              ],
            },
          },
          { p: "Если клетку можно заполнить по-разному, считается лучший вариант: пара шестёрок и пара пятёрок в клетке Пара дают 12." },
        ],
      },
      {
        id: "differs",
        title: "Чем отличается от североамериканских правил",
        blocks: [
          {
            list: [
              "Пары, тройка и каре считают только одинаковые кости: три четвёрки в Тройке дают 12, что бы ни показывали остальные две.",
              "Стриты фиксированные и дают сумму своих костей: 15 и 20.",
              "Фулл-хаус даёт сумму своих костей, а не 25.",
              "Верхний бонус — 50, а бонуса за лишний Ятзи и джокера нет.",
            ],
          },
        ],
      },
      {
        id: "end",
        title: "Конец игры",
        blocks: [
          { p: "Через 15 раундов все клетки заполнены. Сложите верхние клетки, бонус 50, если он есть, и нижние клетки. Побеждает наибольшая сумма." },
          { tip: "Пары заполнить легко, и стоят они мало. Оставьте их для слабого броска, а Шанс — для сильного." },
        ],
      },
    ],
    faq: [
      ["Пять одинаковых — это фулл-хаус?", "Нет. Для фулл-хауса нужны три одного числа и две другого."],
      ["Тройка считает все пять костей?", "Нет. Считаются только три одинаковые кости. Три четвёрки — 12."],
      ["Есть ли бонус за второй Ятзи?", "Нет. Второй Ятзи даёт очки только в той клетке, куда вы его запишете."],
      ["Обязательно ли делать все три броска?", "Нет. Можно записать после первого или второго броска."],
      ["Можно играть одному?", "Да. Стол Ятзи работает с одним игроком и до шести."],
    ],
    cta: "Открыть стол скандинавского Ятзи",
  },
  maxi: {
    name: "Макси Ятзи",
    title: "Как играть в Макси Ятзи",
    metaTitle: "Правила Макси Ятзи: шесть костей и 20 клеток | LOOCHKA",
    description:
      "Правила Макси Ятзи простыми словами: шесть костей, три броска за ход, сохранённые броски, 20 клеток от пары до Макси Ятзи и бонус 100 за 84.",
    lede: "Шесть костей, 20 клеток. До трёх бросков за ход, а неиспользованный бросок сохраняется на потом. Через 20 раундов побеждает наибольшая сумма.",
    facts: [["1–6", "игроков"], ["6", "костей"], ["20", "раундов"]],
    figure: "От одного до шести: полный стрит, 21 очко.",
    summary: "Шесть костей и 20 клеток, с виллой, башней и сохранёнными бросками. 84 наверху дают 100, шесть одинаковых — 100.",
    players: "1–6 игроков",
    length: "Около 40 мин",
    quick: [
      ["Ход", "До трёх бросков. Между бросками можно оставить любые кости."],
      ["Сохранённые броски", "Неиспользованный бросок сохраняется. Потратьте его в следующих ходах."],
      ["Очки", "Запишите кости в одну пустую клетку, даже за 0."],
      ["Верх", "84 и больше в шести верхних клетках дают ещё 100."],
      ["Макси Ятзи", "Шесть одинаковых — 100."],
    ],
    sections: [
      {
        id: "goal",
        title: "Цель",
        blocks: [
          { p: "У каждого игрока карточка из **20 клеток**. Каждый ход вы заполняете одну. Когда все клетки заполнены, побеждает наибольшая сумма. При равенстве победу делят." },
        ],
      },
      {
        id: "turn",
        title: "Ваш ход",
        blocks: [
          {
            steps: [
              ["Бросьте все шесть костей", "Это ваш первый бросок."],
              ["Оставьте нужные", "Отложите кости, которые хотите оставить, и перебросьте остальные, всего до трёх бросков. Остановитесь раньше — и пропущенные броски сохранятся."],
              ["Запишите в одну клетку", "Выберите пустую клетку для итоговых костей. Если они не подходят, клетку всё равно нужно заполнить, нулём."],
            ],
          },
          { app: "Нажмите на кость, чтобы оставить её, и ещё раз, чтобы отпустить. Карточка показывает, сколько даст каждая клетка." },
        ],
      },
      {
        id: "top",
        title: "Верхняя часть",
        blocks: [
          { p: "Шесть клеток, по одной на каждое число. Каждая считает только кости со своим числом. Четыре пятёрки в клетке пятёрок дают 20." },
          { p: "Если шесть верхних клеток в сумме дают **84 или больше**, вы получаете **бонус 100 очков**. Это по четыре каждого числа." },
        ],
      },
      {
        id: "bottom",
        title: "Нижняя часть",
        blocks: [
          {
            table: {
              caption: "Что нужно для каждой клетки и сколько она даёт",
              head: ["Клетка", "Нужно", "Очки"],
              rows: [
                ["Пара", "Две одинаковые кости", "Эти 2 кости"],
                ["Две пары", "Две пары разных чисел", "Эти 4 кости"],
                ["Три пары", "Три пары разных чисел", "Все 6 костей"],
                ["Тройка", "Три одинаковые кости", "Эти 3 кости"],
                ["Каре", "Четыре одинаковые кости", "Эти 4 кости"],
                ["Пять одинаковых", "Пять одинаковых костей", "Эти 5 костей"],
                ["Фулл-хаус", "Три одного числа и две другого", "Эти 5 костей"],
                ["Вилла", "Три одного числа и три другого", "Все 6 костей"],
                ["Башня", "Четыре одного числа и две другого", "Все 6 костей"],
                ["Малый стрит", "1-2-3-4-5", "15"],
                ["Большой стрит", "2-3-4-5-6", "20"],
                ["Полный стрит", "1-2-3-4-5-6", "21"],
                ["Шанс", "Что угодно", "Все 6 костей"],
                ["Макси Ятзи", "Все шесть костей одинаковые", "100"],
              ],
            },
          },
          { p: "Если клетку можно заполнить по-разному, считается лучший вариант: 6-6-6-2-2-1 в клетке Фулл-хаус дают 22." },
        ],
      },
      {
        id: "saved",
        title: "Сохранённые броски",
        blocks: [
          {
            list: [
              "Запишите очки до третьего броска, и пропущенные броски сохранятся.",
              "В следующем ходу, после трёх бросков, можно бросить ещё раз за счёт сохранённого броска, столько раз, сколько их у вас есть. Кости между ними оставляются как обычно.",
              "Сохранённые броски, оставшиеся в конце, ничего не стоят.",
            ],
          },
          { app: "Кнопка «Бросить» показывает сохранённые броски в тёмном значке рядом с тремя точками. Они расходуются только после трёх бросков хода." },
        ],
      },
      {
        id: "end",
        title: "Конец игры",
        blocks: [
          { p: "Через 20 раундов все клетки заполнены. Сложите верхние клетки, бонус 100, если он есть, и нижние клетки. Побеждает наибольшая сумма." },
          { tip: "Хороший первый бросок стоит записать: ранняя запись сохраняет броски для ходов, где они понадобятся." },
        ],
      },
    ],
    faq: [
      ["Когда можно использовать сохранённый бросок?", "После трёх бросков своего хода, столько раз, сколько у вас сохранённых бросков. Между ними можно оставлять кости."],
      ["Дают ли сохранённые броски очки в конце?", "Нет. Броски, оставшиеся к концу игры, ничего не стоят."],
      ["Шесть одинаковых считаются тремя парами?", "Нет. Три пары должны быть из разных чисел."],
      ["Клетка «Пять одинаковых» считает все шесть костей?", "Нет. Считаются только пять одинаковых костей."],
      ["Можно играть одному?", "Да. Стол Ятзи работает с одним игроком и до шести."],
    ],
    cta: "Открыть стол Макси Ятзи",
  },
};

const ar: Variants = {
  switch: { label: "قواعد ياتزي", names: { yatzy: "أمريكا الشمالية", "scandinavian-yatzy": "الإسكندنافية", "maxi-yatzy": "ماكسي ياتزي" } },
  sc: {
    name: "ياتزي الإسكندنافي",
    title: "كيف تلعب ياتزي الإسكندنافي",
    metaTitle: "قواعد ياتزي الإسكندنافي: 15 خانة ومكافأة 50 | LOOCHKA",
    description: "قواعد ياتزي الإسكندنافي بكلمات بسيطة: ثلاث رميات في الدور، و15 خانة فيها أزواج وتسلسلات ثابتة، ومكافأة 50 نقطة عند 63.",
    lede: "خمسة أحجار نرد و15 خانة، وكل نقطة تأتي من النرد. ارمِ حتى ثلاث مرات في الدور. بعد 15 جولة يفوز صاحب أعلى مجموع.",
    facts: [["1–6", "لاعبين"], ["5", "أحجار نرد"], ["15", "جولة"]],
    figure: "من واحد إلى خمسة: التسلسل الصغير، ويساوي 15.",
    summary: "خمسة أحجار نرد و15 خانة، مع أزواج وتسلسلات ثابتة. كل خانة تحسب نردها، و63 في الأعلى تضيف 50.",
    players: "1–6 لاعبين",
    length: "نحو 25 دقيقة",
    quick: [
      ["الدور", "ارمِ حتى ثلاث مرات. احتفظ بأي نرد بين الرميات."],
      ["التسجيل", "سجّل النرد في خانة فارغة واحدة، ولو بصفر."],
      ["الأعلى", "63 أو أكثر في الخانات الست العليا تضيف 50."],
      ["ياتزي", "خمسة متشابهة تساوي 50. الياتزي الثاني لا يمنح شيئًا إضافيًا."],
      ["النهاية", "بعد 15 جولة يفوز أعلى مجموع."],
    ],
    sections: [
      {
        id: "goal",
        title: "الهدف",
        blocks: [
          { p: "لكل لاعب بطاقة فيها **15 خانة**. في كل دور تملأ واحدة. عندما تمتلئ كل الخانات يفوز صاحب أعلى مجموع. المجاميع المتساوية تتقاسم الفوز." },
        ],
      },
      {
        id: "turn",
        title: "دورك",
        blocks: [
          {
            steps: [
              ["ارمِ أحجار النرد الخمسة", "هذه رميتك الأولى."],
              ["احتفظ بما يعجبك", "ضع جانبًا النرد الذي تريد الاحتفاظ به وارمِ الباقي. يمكنك فعل ذلك مرتين، ثلاث رميات في المجموع. ويمكنك التوقف قبل ذلك."],
              ["سجّل في خانة واحدة", "اختر خانة فارغة للنرد الذي انتهيت به. إن لم يناسب، تملأ خانة على أي حال، بصفر."],
            ],
          },
          { app: "تُظهر البطاقة كل تسلسل بأرقامه، 1–5 و2–6. اضغط على حجر النرد للاحتفاظ به، واضغط مرة أخرى لتركه." },
        ],
      },
      {
        id: "top",
        title: "القسم العلوي",
        blocks: [
          { p: "ست خانات، واحدة لكل رقم. كل خانة تحسب فقط النرد الذي يُظهر رقمها. ثلاث أربعات في خانة الأربعات تساوي 12." },
          { p: "إذا بلغ مجموع الخانات الست العليا **63 أو أكثر**، تحصل على **مكافأة 50 نقطة**. أي ثلاثة من كل رقم." },
        ],
      },
      {
        id: "bottom",
        title: "القسم السفلي",
        blocks: [
          {
            table: {
              caption: "ما تحتاجه كل خانة وكم تساوي",
              head: ["الخانة", "تحتاج", "تساوي"],
              rows: [
                ["زوج", "حجران متشابهان", "هذان الحجران"],
                ["زوجان", "زوجان من رقمين مختلفين", "هذه الأحجار الأربعة"],
                ["3 متشابهة", "ثلاثة أحجار متشابهة", "هذه الأحجار الثلاثة"],
                ["4 متشابهة", "أربعة أحجار متشابهة", "هذه الأحجار الأربعة"],
                ["فُل هاوس", "ثلاثة من رقم واثنان من رقم آخر", "الأحجار الخمسة"],
                ["تسلسل صغير", "1-2-3-4-5", "15"],
                ["تسلسل كبير", "2-3-4-5-6", "20"],
                ["حظ", "أي شيء", "الأحجار الخمسة"],
                ["ياتزي", "الأحجار الخمسة متشابهة", "50"],
              ],
            },
          },
          { p: "إذا أمكن ملء الخانة بأكثر من طريقة، تُحسب الأفضل: زوج ستات وزوج خمسات في خانة الزوج يساويان 12." },
        ],
      },
      {
        id: "differs",
        title: "ما الذي يختلف عن قواعد أمريكا الشمالية",
        blocks: [
          {
            list: [
              "الأزواج والمتشابهة تحسب النرد المتطابق فقط: ثلاث أربعات في خانة 3 متشابهة تساوي 12، مهما أظهر الحجران الآخران.",
              "التسلسلات ثابتة وتساوي مجموع نردها: 15 و20.",
              "الفُل هاوس يساوي مجموع نرده، لا 25.",
              "المكافأة العليا 50، ولا مكافأة لياتزي إضافي ولا جوكر.",
            ],
          },
        ],
      },
      {
        id: "end",
        title: "نهاية اللعبة",
        blocks: [
          { p: "بعد 15 جولة تمتلئ كل الخانات. اجمع الخانات العليا، ومكافأة الـ50 إن حققتها، والخانات السفلى. يفوز أعلى مجموع." },
          { tip: "الأزواج سهلة الملء وقيمتها قليلة. احتفظ بها لرمية ضعيفة، واترك خانة الحظ لرمية كبيرة." },
        ],
      },
    ],
    faq: [
      ["هل خمسة متشابهة تُحسب فُل هاوس؟", "لا. الفُل هاوس يحتاج ثلاثة من رقم واثنين من رقم آخر."],
      ["هل خانة 3 متشابهة تحسب الأحجار الخمسة؟", "لا. تُحسب الأحجار الثلاثة المتطابقة فقط. ثلاث أربعات تساوي 12."],
      ["هل هناك مكافأة لياتزي ثانٍ؟", "لا. الياتزي الثاني يُحسب فقط في الخانة التي تسجّله فيها."],
      ["هل عليّ استخدام الرميات الثلاث؟", "لا. يمكنك التسجيل بعد الرمية الأولى أو الثانية."],
      ["هل يمكنني اللعب وحدي؟", "نعم. طاولة ياتزي تعمل من لاعب واحد حتى ستة."],
    ],
    cta: "افتح طاولة ياتزي إسكندنافي",
  },
  maxi: {
    name: "ماكسي ياتزي",
    title: "كيف تلعب ماكسي ياتزي",
    metaTitle: "قواعد ماكسي ياتزي: ستة أحجار نرد و20 خانة | LOOCHKA",
    description: "قواعد ماكسي ياتزي بكلمات بسيطة: ستة أحجار نرد، ثلاث رميات في الدور، رميات محفوظة، 20 خانة من الزوج إلى ماكسي ياتزي، ومكافأة 100 عند 84.",
    lede: "ستة أحجار نرد و20 خانة. ارمِ حتى ثلاث مرات في الدور، والرمية التي لا تستخدمها تُحفظ لدور لاحق. بعد 20 جولة يفوز صاحب أعلى مجموع.",
    facts: [["1–6", "لاعبين"], ["6", "أحجار نرد"], ["20", "جولة"]],
    figure: "من واحد إلى ستة: تسلسل كامل، ويساوي 21.",
    summary: "ستة أحجار نرد و20 خانة، مع فيلا وبرج ورميات محفوظة. 84 في الأعلى تضيف 100، وستة متشابهة تساوي 100.",
    players: "1–6 لاعبين",
    length: "نحو 40 دقيقة",
    quick: [
      ["الدور", "ارمِ حتى ثلاث مرات. احتفظ بأي نرد بين الرميات."],
      ["الرميات المحفوظة", "الرمية التي لا تستخدمها تُحفظ. استخدمها في دور لاحق."],
      ["التسجيل", "سجّل النرد في خانة فارغة واحدة، ولو بصفر."],
      ["الأعلى", "84 أو أكثر في الخانات الست العليا تضيف 100."],
      ["ماكسي ياتزي", "ستة متشابهة تساوي 100."],
    ],
    sections: [
      {
        id: "goal",
        title: "الهدف",
        blocks: [
          { p: "لكل لاعب بطاقة فيها **20 خانة**. في كل دور تملأ واحدة. عندما تمتلئ كل الخانات يفوز صاحب أعلى مجموع. المجاميع المتساوية تتقاسم الفوز." },
        ],
      },
      {
        id: "turn",
        title: "دورك",
        blocks: [
          {
            steps: [
              ["ارمِ أحجار النرد الستة", "هذه رميتك الأولى."],
              ["احتفظ بما يعجبك", "ضع جانبًا النرد الذي تريد الاحتفاظ به وارمِ الباقي، حتى ثلاث رميات في المجموع. إن توقفت قبل ذلك تُحفظ الرميات التي لم تستخدمها."],
              ["سجّل في خانة واحدة", "اختر خانة فارغة للنرد الذي انتهيت به. إن لم يناسب، تملأ خانة على أي حال، بصفر."],
            ],
          },
          { app: "اضغط على حجر النرد للاحتفاظ به، واضغط مرة أخرى لتركه. تُظهر البطاقة كم ستساوي كل خانة." },
        ],
      },
      {
        id: "top",
        title: "القسم العلوي",
        blocks: [
          { p: "ست خانات، واحدة لكل رقم. كل خانة تحسب فقط النرد الذي يُظهر رقمها. أربع خمسات في خانة الخمسات تساوي 20." },
          { p: "إذا بلغ مجموع الخانات الست العليا **84 أو أكثر**، تحصل على **مكافأة 100 نقطة**. أي أربعة من كل رقم." },
        ],
      },
      {
        id: "bottom",
        title: "القسم السفلي",
        blocks: [
          {
            table: {
              caption: "ما تحتاجه كل خانة وكم تساوي",
              head: ["الخانة", "تحتاج", "تساوي"],
              rows: [
                ["زوج", "حجران متشابهان", "هذان الحجران"],
                ["زوجان", "زوجان من رقمين مختلفين", "هذه الأحجار الأربعة"],
                ["ثلاثة أزواج", "ثلاثة أزواج من أرقام مختلفة", "الأحجار الستة"],
                ["3 متشابهة", "ثلاثة أحجار متشابهة", "هذه الأحجار الثلاثة"],
                ["4 متشابهة", "أربعة أحجار متشابهة", "هذه الأحجار الأربعة"],
                ["5 متشابهة", "خمسة أحجار متشابهة", "هذه الأحجار الخمسة"],
                ["فُل هاوس", "ثلاثة من رقم واثنان من رقم آخر", "هذه الأحجار الخمسة"],
                ["فيلا", "ثلاثة من رقم وثلاثة من رقم آخر", "الأحجار الستة"],
                ["برج", "أربعة من رقم واثنان من رقم آخر", "الأحجار الستة"],
                ["تسلسل صغير", "1-2-3-4-5", "15"],
                ["تسلسل كبير", "2-3-4-5-6", "20"],
                ["تسلسل كامل", "1-2-3-4-5-6", "21"],
                ["حظ", "أي شيء", "الأحجار الستة"],
                ["ماكسي ياتزي", "الأحجار الستة متشابهة", "100"],
              ],
            },
          },
          { p: "إذا أمكن ملء الخانة بأكثر من طريقة، تُحسب الأفضل: 6-6-6-2-2-1 في خانة الفُل هاوس تساوي 22." },
        ],
      },
      {
        id: "saved",
        title: "الرميات المحفوظة",
        blocks: [
          {
            list: [
              "سجّل قبل رميتك الثالثة، فتُحفظ الرميات التي لم تستخدمها.",
              "في دور لاحق، بعد رمياتك الثلاث، يمكنك الرمي مجددًا برمية محفوظة، بعدد ما لديك منها. احتفظ بالنرد بينها كالمعتاد.",
              "الرميات المحفوظة المتبقية في النهاية لا قيمة لها.",
            ],
          },
          { app: "يُظهر زر الرمي رمياتك المحفوظة في شارة داكنة بجانب النقاط الثلاث. لا تُستخدم إلا بعد رميات الدور الثلاث." },
        ],
      },
      {
        id: "end",
        title: "نهاية اللعبة",
        blocks: [
          { p: "بعد 20 جولة تمتلئ كل الخانات. اجمع الخانات العليا، ومكافأة الـ100 إن حققتها، والخانات السفلى. يفوز أعلى مجموع." },
          { tip: "الرمية الأولى الجيدة تستحق التسجيل: التسجيل المبكر يحفظ رميات للأدوار التي تحتاجها." },
        ],
      },
    ],
    faq: [
      ["متى يمكنني استخدام رمية محفوظة؟", "بعد رميات دورك الثلاث، بعدد ما لديك من رميات محفوظة. يمكنك الاحتفاظ بالنرد بينها."],
      ["هل للرميات المحفوظة قيمة في النهاية؟", "لا. الرميات التي ما زالت محفوظة عند نهاية اللعبة لا قيمة لها."],
      ["هل ستة متشابهة تُحسب ثلاثة أزواج؟", "لا. يجب أن تكون الأزواج الثلاثة من أرقام مختلفة."],
      ["هل خانة 5 متشابهة تحسب الأحجار الستة؟", "لا. تُحسب الأحجار الخمسة المتطابقة فقط."],
      ["هل يمكنني اللعب وحدي؟", "نعم. طاولة ياتزي تعمل من لاعب واحد حتى ستة."],
    ],
    cta: "افتح طاولة ماكسي ياتزي",
  },
};

export const YATZY_VARIANTS: Record<Lang, Variants> = { en, he, es, ru, ar };
