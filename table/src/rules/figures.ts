import type { GameSlug } from "./types.js";

/** Each game's picture at the top of its rules page. Text-free, so one drawing serves every language; the caption says what it shows. */
export function figure(game: GameSlug): string {
  switch (game) {
    case "backgammon":
      return board();
    case "poker":
      return cards();
    case "yatzy":
      return dice([2, 3, 4, 5, 6]);
    case "scandinavian-yatzy":
      return dice([1, 2, 3, 4, 5]);
    case "maxi-yatzy":
      return dice([1, 2, 3, 4, 5, 6]);
    case "rummy-tiles":
      return tiles();
  }
}

const svg = (w: number, h: number, body: string) =>
  `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;

/** The backgammon starting position. Light moves toward the bottom-right, as in the app. */
function board() {
  const W = 440;
  const H = 300;
  const cw = 190 / 6;
  const left = (half: "L" | "R") => (half === "L" ? 20 : 230);
  let s = `<rect width="${W}" height="${H}" rx="18" fill="#3a2416"/><rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="10" fill="#0f5a33"/><rect x="210" y="12" width="20" height="${H - 24}" fill="#3a2416"/>`;
  for (const half of ["L", "R"] as const) {
    for (let i = 0; i < 6; i += 1) {
      const x = left(half) + cw * i + 1;
      const [a, b] = i % 2 === 0 ? ["#c8a468", "#8a2b36"] : ["#8a2b36", "#c8a468"];
      const w = (cw - 2).toFixed(1);
      const half_ = ((cw - 2) / 2).toFixed(1);
      s += `<path d="M${x.toFixed(1)} 18h${w}l-${half_} 112z" fill="${a}"/><path d="M${x.toFixed(1)} ${H - 18}h${w}l-${half_} -112z" fill="${b}"/>`;
    }
  }
  const stack = (half: "L" | "R", i: number, top: boolean, n: number, light: boolean) => {
    let out = "";
    const cx = (left(half) + cw * (i + 0.5)).toFixed(1);
    const [fill, stroke] = light ? ["#f7f2e8", "#7a6545"] : ["#1d1f2b", "#a8b2ff"];
    for (let k = 0; k < n; k += 1) {
      const cy = top ? 29 + 22 * k : H - 29 - 22 * k;
      out += `<circle cx="${cx}" cy="${cy}" r="10.5" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
    }
    return out;
  };
  s += stack("R", 5, true, 2, true) + stack("L", 0, true, 5, true) + stack("L", 4, false, 3, true) + stack("R", 0, false, 5, true);
  s += stack("R", 5, false, 2, false) + stack("L", 0, false, 5, false) + stack("L", 4, true, 3, false) + stack("R", 0, true, 5, false);
  return svg(W, H, s);
}

/** Two hole cards and the five shared cards: a straight, eight to queen. */
function cards() {
  const card = (x: number, y: number, rank: string, suit: string, red: boolean, tilt = 0) => {
    const ink = red ? "#d63a45" : "#1d1f2b";
    return `<g transform="translate(${x} ${y}) rotate(${tilt})"><rect width="58" height="82" rx="7" fill="#fffaf0" stroke="rgba(0,0,0,.25)"/><text x="8" y="22" font-family="Manrope,Arial,sans-serif" font-size="18" font-weight="800" fill="${ink}">${rank}</text><text x="29" y="62" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="${ink}">${suit}</text></g>`;
  };
  let s = `<rect width="440" height="300" rx="22" fill="#0e5a3b"/><ellipse cx="220" cy="150" rx="200" ry="128" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="2"/>`;
  const board: [string, string, boolean][] = [["10", "♦", true], ["9", "♠", false], ["8", "♥", true], ["3", "♣", false], ["2", "♦", true]];
  board.forEach(([rank, suit, red], i) => {
    s += card(52 + i * 68, 58, rank, suit, red);
  });
  s += card(156, 178, "Q", "♥", true, -6) + card(222, 174, "J", "♣", false, 6);
  return svg(440, 300, s);
}

/** Five dice, two to six: a large straight. */
/** A row of dice, as each page's caption describes them. */
function dice(faces: number[]) {
  const pips: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
  };
  let s = `<rect width="440" height="300" rx="22" fill="#15193a"/>`;
  // Five dice as they always were; six a little smaller, so the row keeps its margins.
  const size = faces.length > 5 ? 56 : 66;
  const step = faces.length > 5 ? 66 : 80;
  const left = (440 - (step * (faces.length - 1) + size)) / 2;
  const middle = (faces.length - 1) / 2;
  faces.forEach((face, i) => {
    const x = left + i * step;
    const y = 150 - size / 2 + (i % 2 === 0 ? -14 : 14);
    s += `<g transform="rotate(${(i - middle) * 4} ${x + size / 2} ${y + size / 2})"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.21}" fill="#f3a66f"/>`;
    for (const [px, py] of pips[face]!) s += `<circle cx="${x + px * size}" cy="${y + py * size}" r="${size * 0.09}" fill="#1c120c"/>`;
    s += "</g>";
  });
  return svg(440, 300, s);
}

/** A run and a group, as on the Rummy Tiles table. */
function tiles() {
  const tile = (x: number, y: number, n: string, color: string) =>
    `<g transform="translate(${x} ${y})"><rect width="46" height="64" rx="7" fill="#fffaf0" stroke="rgba(0,0,0,.2)"/><text x="23" y="42" text-anchor="middle" font-family="Manrope,Arial,sans-serif" font-size="26" font-weight="800" fill="${color}">${n}</text></g>`;
  const red = "#d63a45";
  let s = `<rect width="440" height="300" rx="22" fill="#15193a"/>`;
  ["4", "5", "6", "7"].forEach((n, i) => {
    s += tile(60 + i * 52, 60, n, red);
  });
  [["#2f6fd6"], [red], ["#1d1f2b"]].forEach(([color], i) => {
    s += tile(60 + i * 52, 176, "9", color!);
  });
  return svg(440, 300, s);
}
