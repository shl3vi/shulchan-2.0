import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { endRoom, liveKitToken, openRoom, stopMedia, VideoUnavailable } from "./livekit.js";

type Sent = { method: string; body: Record<string, unknown> };
let sent: Sent[] = [];
let answer: (method: string) => Response;
const realFetch = globalThis.fetch;

/** Stands in for LiveKit: keeps every room service call and answers it. */
beforeEach(() => {
  process.env.LIVEKIT_URL = "wss://video.test";
  process.env.LIVEKIT_API_KEY = "key";
  process.env.LIVEKIT_API_SECRET = "a-secret-long-enough-for-hs256-signing";
  sent = [];
  answer = () => Response.json({});
  globalThis.fetch = async (input, init) => {
    const method = String(input instanceof Request ? input.url : input).split("/").at(-1)!;
    sent.push({ method, body: JSON.parse(String(init?.body ?? "{}")) });
    return answer(method);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const name of ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]) delete process.env[name];
});

const refusal = (status: number, code: string) => Response.json({ code, msg: code }, { status });

test("a token joins one room with a camera and a mic, and nothing else", async () => {
  const { token } = await liveKitToken("ABC123", "player", "Dana");
  const { video } = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString());
  assert.deepEqual(video, {
    roomJoin: true,
    room: "ABC123",
    roomCreate: false,
    canPublish: true,
    canPublishSources: ["camera", "microphone"],
    canPublishData: false,
    canSubscribe: true,
  });
});

test("the server makes the room, and says video is off when LiveKit is not set up", async () => {
  await openRoom("ABC123");
  assert.equal(sent[0]!.method, "CreateRoom");
  assert.equal(sent[0]!.body.name, "ABC123");
  delete process.env.LIVEKIT_URL;
  await assert.rejects(openRoom("ABC123"), VideoUnavailable);
});

test("a room that is already gone is not an error", async () => {
  answer = () => refusal(404, "not_found");
  await endRoom("ABC123");
  assert.equal(sent.length, 1);
});

test("ending a room is tried again when LiveKit stumbles, and reported when it keeps failing", async () => {
  answer = () => (sent.length === 1 ? refusal(503, "unavailable") : Response.json({}));
  await endRoom("ABC123");
  assert.equal(sent.length, 2);
  sent = [];
  answer = () => refusal(503, "unavailable");
  await assert.rejects(endRoom("ABC123"));
  assert.equal(sent.length, 3);
});

test("closing a table after a pause ends its current, first and previous rooms", async () => {
  await stopMedia("ABC123", 2, true);
  const deleted = sent.filter((call) => call.method === "DeleteRoom").map((call) => call.body.room);
  assert.deepEqual(deleted.sort(), ["ABC123", "ABC123:1", "ABC123:2"]);
});
