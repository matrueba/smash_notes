import type { HighwayGame, HighwayNoteState } from "./highway";

// The canvas cannot read CSS variables: these colours mirror the tokens in globals.css.
const C = { ink: "#0b0710", board: "#160c20", paper: "#f6f1ff", crimson: "#ff1f4b", ok: "#46e08c", warn: "#ffb52e", bad: "#ff6a80", muted: "#c3b3d6" };
/** Colour per right-hand finger. */
const FINGER: Record<string, string> = { p: "#ffb52e", i: "#ff1f4b", m: "#a77bff", a: "#45d6e0" };
const STATUS: Partial<Record<HighwayNoteState["status"], string>> = { hit: C.ok, retry: C.warn, early: C.warn, late: C.warn, wrong: C.bad, miss: "#5a4470" };
const PX_PER_BEAT = 150;

/** labels: names of strings 1 to 6. position: song position to draw, in seconds. */
export interface HighwayView { width: number; height: number; position: number; labels: string[]; fonts: { ui: string }; reducedMotion: boolean }

/** Draws one frame. It only reads the game state and never changes it. */
export function drawHighway(g: CanvasRenderingContext2D, game: HighwayGame, v: HighwayView) {
  const { width: w, height: h, position } = v;
  const top = h * 0.27;
  const gap = (h * 0.9 - top) / 5;
  const y = (string: number) => top + (string - 1) * gap;
  const hitX = Math.max(150, w * 0.2);
  const px = PX_PER_BEAT / game.beatSec;
  const x = (time: number) => hitX + (time - position) * px;
  const phase = (((position / game.beatSec) % 1) + 1) % 1;
  // Glow of the hit line: flashes on each beat, steady while waiting.
  const pulse = game.waiting ? 0.5 : Math.max(0, 1 - phase * 3);

  g.clearRect(0, 0, w, h);
  g.fillStyle = C.board;
  g.fillRect(0, top - gap * 0.6, w, gap * 6.2);
  g.fillStyle = C.crimson;
  g.fillRect(0, top - gap * 0.6 - 4, w, 4);

  // Beat lines, stronger every four
  const first = Math.floor((position - hitX / px) / game.beatSec);
  for (let b = first; x(b * game.beatSec) < w; b++) {
    g.fillStyle = b % 4 === 0 ? "#6b4590" : "#2f1c40";
    g.fillRect(x(b * game.beatSec), top - gap * 0.6, b % 4 === 0 ? 3 : 1.5, gap * 6.2);
  }

  // Hit line
  const glow = g.createLinearGradient(hitX - 46, 0, hitX + 46, 0);
  glow.addColorStop(0, "rgba(255,31,75,0)"); glow.addColorStop(0.5, `rgba(255,31,75,${0.3 + pulse * 0.5})`); glow.addColorStop(1, "rgba(255,31,75,0)");
  g.fillStyle = glow;
  g.fillRect(hitX - 46, top - gap * 0.6, 92, gap * 6.2);
  g.fillStyle = C.paper;
  g.fillRect(hitX - 2, top - gap * 0.6, 4, gap * 6.2);

  // Strings, thicker towards the 6th
  for (let s = 1; s <= 6; s++) {
    g.fillStyle = s <= 3 ? "#cdbfdc" : "#a08ab6";
    const t = 1.4 + s * 0.6;
    g.fillRect(0, y(s) - t / 2, w, t);
  }

  // Notes, last to first so the nearest ones end up on top
  g.textAlign = "center";
  g.textBaseline = "middle";
  const current = game.current;
  for (const n of [...game.notes].reverse()) {
    const age = n.status === "pending" ? 0 : Math.max(0, position - n.resolvedAt);
    const nx = x(n.time);
    if (nx < -80 || nx > w + 80) continue;
    const isCurrent = n === current;
    const shake = n.attempts && isCurrent && !v.reducedMotion ? Math.sin(performance.now() / 28) * 3 : 0;
    const size = Math.min(gap * 0.92, 54) * (isCurrent && game.waiting ? 1.12 : 1);
    note(g, nx + shake, y(n.string), size * 1.15, size, STATUS[n.status] ?? (n.attempts ? C.bad : C.paper));
    g.fillStyle = C.ink;
    g.font = `800 ${size * 0.72}px ${v.fonts.ui}`;
    g.fillText(String(n.fret), nx + shake, y(n.string) + 1);
    if (n.finger && n.status === "pending") {
      const by = top - gap * 0.6 - 30;
      g.fillStyle = FINGER[n.finger];
      g.beginPath(); g.arc(nx, by, 19, 0, 7); g.fill();
      g.fillStyle = C.ink;
      g.font = `800 26px ${v.fonts.ui}`;
      g.fillText(n.finger, nx, by - 1);
    }
    if (n.status === "hit" && age < 0.35 && !v.reducedMotion) burst(g, nx, y(n.string), size, age / 0.35);
  }

  // String names, over the notes that leave on the left
  g.fillStyle = C.ink;
  g.fillRect(0, top - gap * 0.6, 78, gap * 6.2);
  g.font = `700 21px ${v.fonts.ui}`;
  v.labels.forEach((label, i) => {
    g.fillStyle = current?.string === i + 1 ? C.paper : C.muted;
    g.fillText(label, 39, y(i + 1));
  });

  // Count-in
  if (position < 0) {
    g.fillStyle = C.paper;
    g.strokeStyle = C.ink; g.lineWidth = 14; g.lineJoin = "round";
    g.font = `800 italic ${h * 0.42}px ${v.fonts.ui}`;
    const count = String(Math.ceil(-position / game.beatSec));
    g.strokeText(count, w / 2, h * 0.58); g.fillText(count, w / 2, h * 0.58);
  }
}

/** Slanted note head with an ink outline. */
function note(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2;
  g.beginPath();
  g.moveTo(l + w * 0.12, t); g.lineTo(r, t + h * 0.06); g.lineTo(r - w * 0.1, b); g.lineTo(l, b - h * 0.05);
  g.closePath();
  g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = C.ink; g.stroke();
  g.fillStyle = fill; g.fill();
}

/** Rays around a hit note. k goes from 0 to 1 as it fades. */
function burst(g: CanvasRenderingContext2D, x: number, y: number, size: number, k: number) {
  g.strokeStyle = C.ok; g.lineWidth = 5 * (1 - k); g.globalAlpha = 1 - k;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2, r1 = size * (0.7 + k), r2 = size * (0.95 + k * 1.5);
    g.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
  }
  g.stroke();
  g.globalAlpha = 1;
}
