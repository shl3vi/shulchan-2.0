import assert from "node:assert/strict";
import test from "node:test";
import { cleanNote, MAX_REPORT_NOTE, reportNote } from "./reportNote.js";

test("a note keeps what the player wrote, in any language, with its line breaks", () => {
  for (const note of ["He shouted.\nThen left.", "הוא קילל אותי 😡", "'; DROP TABLE reports; --", "<script>alert(1)</script>", "50% \\ _"]) {
    assert.equal(cleanNote(note), note);
  }
});

test("characters nobody can see are taken out", () => {
  assert.equal(cleanNote("a\u0000b\u001b[31mc"), "a b [31mc");
  assert.equal(cleanNote("safe‮elif⁦"), "safeelif");
  assert.equal(cleanNote("one\r\ntwo\n\n\n\n\nthree"), "one\ntwo\n\nthree");
  assert.equal(cleanNote("half \ud83d"), "half �");
});

test("an empty note is no note, and a long one is refused", () => {
  for (const empty of ["", "  \n ", "\u0000"]) assert.equal(cleanNote(empty), null);
  assert.equal(reportNote.safeParse("x".repeat(MAX_REPORT_NOTE)).success, true);
  assert.equal(reportNote.safeParse("x".repeat(MAX_REPORT_NOTE + 1)).success, false);
  assert.equal(reportNote.safeParse({ $ne: null }).success, false);
});
