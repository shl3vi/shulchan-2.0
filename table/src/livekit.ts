import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";

const TOKEN_TTL = "5m";

export class VideoUnavailable extends Error {
  constructor() {
    super("Video is not available");
  }
}

function liveKitConfig() {
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.LIVEKIT_URL;
  if (!key || !secret || !url?.startsWith("wss://")) return null;
  return { key, secret, url };
}

export async function liveKitToken(room: string, identity: string, name: string) {
  const config = liveKitConfig();
  if (!config) throw new VideoUnavailable();
  const token = new AccessToken(config.key, config.secret, { identity, name, ttl: TOKEN_TTL });
  token.addGrant({
    roomJoin: true,
    room,
    // Only openRoom makes rooms, so a saved token cannot bring back one that was closed (see openRoom).
    roomCreate: false,
    canPublish: true,
    // A seat sends a camera and a voice. Without this list a token could also share a screen.
    canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
    canPublishData: false,
    canSubscribe: true,
  });
  return {
    token: await token.toJwt(),
    url: config.url,
  };
}

/** Epoch 0 keeps the original room name so a running table is not split across two rooms. */
export function mediaRoom(tableId: string, epoch: number | undefined) {
  const n = epoch ?? 0;
  return n > 0 ? `${tableId}:${n}` : tableId;
}

/**
 * Rooms that must not stay up. A pause deletes only the previous epoch, so an
 * in-flight delete cannot drop the room people join after they resume.
 * Closing the table also deletes the room they are in now.
 */
export function mediaRooms(tableId: string, epoch: number | undefined, includeCurrent: boolean) {
  const rooms = new Set<string>();
  const current = epoch ?? 0;
  if (includeCurrent) {
    rooms.add(mediaRoom(tableId, current));
    rooms.add(tableId);
  }
  if (current > 0) rooms.add(mediaRoom(tableId, current - 1));
  return [...rooms];
}

function roomClient() {
  const config = liveKitConfig();
  if (!config) return null;
  return new RoomServiceClient(config.url.replace(/^wss:/, "https:"), config.key, config.secret);
}

/**
 * Makes the room before anyone is given a token for it. LiveKit runs with automatic room creation off
 * (`room.auto_create: false` in its config, or the project's settings in LiveKit Cloud), so this is the only way a
 * room starts, and a token kept from a room that ended opens nothing. Making a room that is there changes nothing.
 */
export async function openRoom(room: string) {
  const rooms = roomClient();
  if (!rooms) throw new VideoUnavailable();
  await rooms.createRoom({ name: room });
}

const END_TRIES = 3;

/**
 * Drops the room and everyone in it. LiveKit cannot take back a token, so this is also how someone who left or was
 * removed is kept out: the table moves to its next room (releaseSeat), and their token only fits the one that ended.
 */
export async function endRoom(room: string) {
  const rooms = roomClient();
  if (!rooms) return;
  for (let attempt = 1; ; attempt += 1) {
    try {
      await rooms.deleteRoom(room);
      return;
    } catch (error) {
      if ((error as { status?: number }).status === 404) return;
      if (attempt >= END_TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}

export async function stopMedia(tableId: string, epoch: number | undefined, includeCurrent: boolean) {
  for (const room of mediaRooms(tableId, epoch, includeCurrent)) {
    try {
      await endRoom(room);
    } catch (error) {
      console.error("Could not stop table media", room, error instanceof Error ? error.message : error);
    }
  }
}
