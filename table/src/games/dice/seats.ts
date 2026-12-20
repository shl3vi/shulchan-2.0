import { farthestSeat, freeSeats } from "../../seats.js";

/** Seats at the table: six, all of whom play. Someone seated mid-game watches until the next one starts. */
export const SEATS = 6;
export const MAX_PLAYERS = SEATS;

/** The lowest free seat, or, for someone blocked by a seated player, the one farthest from them. */
export function chooseSeat(taken: number[], avoid: number[]): number | undefined {
  if (avoid.length > 0) return farthestSeat(SEATS, taken, avoid);
  return freeSeats(SEATS, taken)[0];
}
