/** `npm run dev`: the admin site on this computer, with made-up reports, support messages and a sign-in that always works.
 * Or sign in as `preview` with the password `preview-only`. */
import { fakeModerator, freshDatabase, openTable, report, startSite, supportMessage } from "./site.mjs";

const names = ["Dana", "יוסי כהן", "Иван", "محمد", "<b>bold</b>", "100% real", "Maya_L", "Noa", "Ana Sofía", "A name of 24 characters"];
const notes = [
  "He kept shouting at everyone after losing a hand.\nWe asked him to stop twice.",
  undefined,
  "'; DROP TABLE reports; --",
  "המצלמה שלו הראתה משהו לא מתאים",
  "<img src=x onerror=alert(1)>",
  "x".repeat(300),
];
const key = (i: number) => `${(0x3f2a91c7 + (i % 4) * 0x1111).toString(16)}-bbbb-4bbb-8bbb-bbbbbbbbbbbb`;
const reasons = ["name", "camera", "microphone"];
const { writer, url } = await freshDatabase("shulchan_admin_preview");
for (let i = 0; i < 137; i++) {
  await report(writer, {
    id: `report-${i}`,
    reported: names[i % names.length]!,
    reporter: names[(i * 7 + 3) % names.length]!,
    reason: reasons[(i * 5) % 3]!,
    table: `${(48213 + i * 7919) % 900000 + 100000}`,
    at: new Date(Date.now() - i * 5.3 * 60 * 60 * 1000).toISOString(),
    key: key(i),
    reporterKey: key(i * 3 + 1),
    note: notes[i % notes.length],
  });
}
const categories = ["bug", "suggestion", "complaint"];
for (let i = 0; i < 64; i++) {
  await supportMessage(writer, {
    id: `message-${i}`,
    name: names[i % names.length]!,
    email: `player${i}@example.com`,
    category: categories[(i * 5) % 3]!,
    message: notes[i % notes.length] ?? "Please add a dark table.\n\nThanks!",
    at: new Date(Date.now() - i * 9.1 * 60 * 60 * 1000).toISOString(),
  });
}
// The table of the first report is still open, with the reported device seated, so the actions have something to do.
await openTable(writer, `${48213 % 900000 + 100000}`, "host@example.com", [key(0), key(1)]);
await writer.end();
const { moderator } = fakeModerator(url);
const port = Number(process.env.PORT ?? 4010);
await startSite({ url, admins: ["admin@example.com"], port, signsInAs: "admin@example.com", moderator, login: { username: "preview", password: "preview-only" } });
console.log(`Admin preview on http://localhost:${port}`);
