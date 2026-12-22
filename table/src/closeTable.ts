import type { Server } from "socket.io";
import { summarizeClosed, summarizeIdle } from "./events/ledger.js";
import { reportCaught } from "./events/report.js";
import { stopMedia } from "./livekit.js";
import { removeTable } from "./store.js";

/**
 * Why a table closed. The app words the first four for whoever is still there: nobody played, it was paused
 * too long, its host opened a new table, or an admin closed it after a report. "deleted" is the host deleting
 * their account; the app only says the table is gone. "empty" has nobody left to tell.
 */
export type CloseReason = "idle" | "paused" | "replaced" | "moderated" | "deleted" | "empty";

let io: Server | null = null;

/** The socket server tables are closed through. Set once at start-up, before anything can close a table. */
export function closeTablesThrough(server: Server) {
  io = server;
}

/** Deletes a table, tells anyone still there why, and ends its video. */
export async function closeTable(tableId: string, epoch: number | undefined, reason: CloseReason) {
  // An empty table's stats were already sent when its last player left.
  if (reason !== "empty") {
    await (reason === "replaced" || reason === "deleted" ? summarizeClosed(tableId) : summarizeIdle(tableId)).catch((error) => {
      reportCaught(tableId, error, "close");
    });
  }
  await removeTable(tableId);
  if (reason !== "empty" && io) {
    const room = io.of("/table");
    room.to(tableId).emit("closed", { reason });
    const drop = setTimeout(() => room.in(tableId).disconnectSockets(true), 400);
    drop.unref();
  }
  await stopMedia(tableId, epoch, true);
}
