import { z } from "zod";

/** The app stops typing at the same length (client/src/game/api.ts). */
export const MAX_REPORT_NOTE = 300;

/**
 * What a player wrote about a report. It is only ever text: it goes to Postgres as a bound value, never as part of
 * the SQL, and the admin site shows it as text, never as HTML. So nothing is searched for or refused by its wording,
 * and "'; DROP TABLE reports; --" is stored exactly as typed.
 *
 * What is taken out are characters nobody can see: control characters (Postgres refuses a NUL in text), and the
 * direction overrides that can make a line read differently from what it says. Line breaks stay.
 */
export function cleanNote(raw: string): string | null {
  const note = raw
    // Half of an emoji, which is not text Postgres can keep.
    .replace(/\p{Surrogate}/gu, "\ufffd")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, " ")
    .replace(/[‪-‮⁦-⁩]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return note || null;
}

export const reportNote = z.string().max(MAX_REPORT_NOTE).transform(cleanNote);
