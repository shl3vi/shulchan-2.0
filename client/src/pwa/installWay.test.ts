import assert from "node:assert/strict";
import test from "node:test";
import { installWay, isIphoneBrowser, leaveAppUrl } from "./installWay.ts";

const way = (agent: string, touchPoints = 0, canPrompt = false) => installWay({ agent, touchPoints, canPrompt });

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

test("a browser that offers to install is asked directly", () => {
  assert.equal(way(ANDROID, 5, true), "prompt");
});

test("iPhone and iPad get the Share steps, in Safari and in Chrome", () => {
  assert.equal(way(`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, 5), "ios");
  assert.equal(way(`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, 5), "ios");
  assert.equal(way(`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15`, 5), "ios");
});

test("Safari on a Mac gets Add to Dock, other browsers there their own menu", () => {
  assert.equal(way(`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15`), "mac");
  assert.equal(way(`${MAC} AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36`), "menu");
});

test("a page open inside another app is sent to a real browser", () => {
  assert.equal(way(`${IPHONE} Mobile/15E148 Snapchat/13.0`, 5), "in-app");
  assert.equal(way(`${IPHONE} Mobile/15E148`, 5), "in-app");
  assert.equal(way("Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36", 5), "in-app");
});

const PAGE = "https://loochka.com/play/create-table";
const WEBVIEW = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36";
const leave = (agent: string, touchPoints = 5) => leaveAppUrl({ agent, touchPoints }, PAGE);

test("Instagram, Threads and Facebook on an iPhone are each asked in their own way to open the browser", () => {
  const encoded = "https%3A%2F%2Floochka.com%2Fplay%2Fcreate-table";
  assert.equal(leave(`${IPHONE} Mobile/15E148 Instagram 400.0.0`), `instagram://extbrowser/?url=${encoded}`);
  assert.equal(leave(`${IPHONE} Mobile/15E148 Barcelona 400.0.0`), `barcelona://extbrowser/?url=${encoded}`);
  assert.equal(leave(`${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0.0]`), "x-safari-https://loochka.com/play/create-table");
  assert.equal(leave(`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Instagram 400.0.0`), `instagram://extbrowser/?url=${encoded}`);
});

test("on Android they get an intent any browser can take", () => {
  for (const app of ["Instagram 400.0.0 Android", "[FB_IAB/FB4A;FBAV/500.0.0;]"]) {
    assert.equal(
      leave(`${WEBVIEW} ${app}`),
      "intent://loochka.com/play/create-table#Intent;scheme=https;action=android.intent.action.VIEW;"
        + "category=android.intent.category.BROWSABLE;S.browser_fallback_url=https%3A%2F%2Floochka.com%2Fplay%2Fcreate-table;end",
    );
    assert.equal(way(`${WEBVIEW} ${app}`, 5), "leave");
  }
});

test("a real browser and other apps are left alone", () => {
  for (const agent of [ANDROID, WEBVIEW, `${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, `${IPHONE} Mobile/15E148 Snapchat/13.0`]) {
    assert.equal(leave(agent), null);
  }
});

test("only a real browser on an iPhone counts as one", () => {
  assert.equal(isIphoneBrowser(`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`), true);
  assert.equal(isIphoneBrowser(`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`), true);
  assert.equal(isIphoneBrowser(`${IPHONE} Mobile/15E148 Instagram 390.0.0`), false, "inside another app");
  assert.equal(isIphoneBrowser(`${IPHONE} Mobile/15E148`), false, "a web view");
  assert.equal(isIphoneBrowser(ANDROID), false);
  assert.equal(isIphoneBrowser(`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15`), false, "a Mac, and an iPad that says it is one");
  assert.equal(isIphoneBrowser("Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1"), false);
});
