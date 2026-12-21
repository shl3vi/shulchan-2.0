import assert from "node:assert/strict";
import { test } from "node:test";
import { shareLinkPath } from "./shareLink.ts";

test("a share link opens the join screen with its password", () => {
  assert.equal(shareLinkPath("https://loochka.com/join?game=ABC123#password=123456"), "/join?game=ABC123&password=123456");
  assert.equal(shareLinkPath("https://loochka.com/join/?game=ABC123#password=123456"), "/join?game=ABC123&password=123456");
});

test("a link from before the password moved keeps working, and so does one without a password", () => {
  assert.equal(shareLinkPath("https://loochka.com/join?game=ABC123&password=123456"), "/join?game=ABC123&password=123456");
  assert.equal(shareLinkPath("https://loochka.com/join?game=ABC123"), "/join?game=ABC123");
  assert.equal(shareLinkPath("https://loochka.com/join"), "/join");
});

test("every other link is left alone", () => {
  for (const url of ["shulchan://join?game=ABC123&password=123456", "shulchan://auth?code=abc", "https://loochka.com/joining?game=1", "https://loochka.com/support#password=1", "/", ""]) {
    assert.equal(shareLinkPath(url), url);
  }
});
