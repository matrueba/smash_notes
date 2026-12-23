import {
  BoxGeometry, CanvasTexture, CircleGeometry, Color, Euler, ExtrudeGeometry, Float32BufferAttribute, type Group, type Mesh, type MeshBasicMaterial,
  Object3D, PlaneGeometry, Shape, ShapeGeometry, SRGBColorSpace, Vector2,
} from "three";
import { FlatScene, project } from "./flat-scene";
import { COUNT_IN_BEATS, type HighwayGame, type HighwayNoteState } from "./highway";

// WebGL cannot read CSS variables: these colours mirror the tokens in globals.css.
const C = { ink: "#0b0710", board: "#160c20", paper: "#f6f1ff", crimson: "#ff1f4b", ok: "#46e08c", warn: "#ffb52e", bad: "#ff6a80", muted: "#c3b3d6" };
/** Colour per right-hand finger. */
const FINGER: Record<string, string> = { p: "#ffb52e", i: "#ff1f4b", m: "#a77bff", a: "#45d6e0" };
const STATUS: Partial<Record<HighwayNoteState["status"], string>> = { hit: C.ok, retry: C.warn, early: C.warn, late: C.warn, wrong: C.bad, miss: "#5a4470" };
/** Side of the note blocks for each face colour. */
const SHADE: Record<string, string> = Object.fromEntries([C.bad, ...Object.values(STATUS)].map((c) => [c, `#${new Color(c).multiplyScalar(0.3).getHexString()}`]));
SHADE[C.paper] = "#8a76a6";
const PX_PER_BEAT = 150;
const BURST_SEC = 0.35;
const RAYS = 10;
/** Bursts that can be on screen at once. */
const BURSTS = 4;
/** The board leans back and its right side, where the notes come from, runs away from the player. */
const TILT = new Euler((17 * Math.PI) / 180, (21 * Math.PI) / 180, 0, "YXZ");
/** Thickness of the note blocks and of the board. */
const NOTE_DEPTH = 24, BOARD_DEPTH = 26;
/** Clearance between the board and the centre of the finger discs. */
const FINGER_GAP = 34;

/** Drawing order, back to front. Notes take one step each, from NOTES up. */
const LAYER = { board: 0, glow: 1, strings: 2, notes: 3, bursts: 10_000, labels: 10_001, count: 10_002 };

/** labels: names of strings 1 to 6. ui: font family for all the text. */
export interface HighwayOptions { labels: string[]; ui: string; reducedMotion: boolean }

interface NoteView { state: HighwayNoteState; root: Group; head: Object3D; face: Mesh; side: Mesh; finger?: Object3D }

/** Everything that depends on the canvas size. Rebuilt when it changes. */
interface Stage {
  left: number; right: number; noteSize: number; stringY: (string: number) => number;
  beatLines: Mesh[]; glow: MeshBasicMaterial; notes: NoteView[]; bursts: { root: Group; rays: Mesh[]; material: MeshBasicMaterial }[];
  labels: MeshBasicMaterial[]; counts: Mesh[];
}

/**
 * Three.js view of the highway. It only reads the game state and never changes it.
 * On the board, x = 0 is the hit line and y = 0 the middle of the strings.
 */
export class HighwayRenderer extends FlatScene<Stage> {
  /** Throws if the browser has no WebGL. */
  constructor(canvas: HTMLCanvasElement, private readonly game: HighwayGame, private readonly options: HighwayOptions) { super(canvas); }

  /** Draws one frame. position: song position to draw, in seconds. */
  render(position: number) {
    const stage = this.fit();
    if (!stage) return;
    this.update(stage, position);
    this.draw();
  }

  protected build(w: number, h: number): Stage {
    const { game, options } = this;
    const hitX = Math.max(150, w * 0.2), distance = w * 1.1;
    const { gap, left, right, originY } = frame(w, h, hitX, distance);
    this.look(hitX, originY, distance);
    const stringY = (string: number) => (string - 3.5) * gap;
    const boardH = gap * 6.2, boardTop = -boardH / 2, middle = (left + right) / 2, length = right - left;
    const noteSize = Math.min(gap * 0.92, 60);

    const box = this.own(new BoxGeometry(1, 1, 1));
    const board = this.layer(LAYER.board, TILT);
    this.add(board, box, this.flat("#3a2450"), middle, 0, -BOARD_DEPTH / 2).scale.set(length, boardH, BOARD_DEPTH);
    this.rect(board, C.board, middle, 0, length, boardH);
    this.add(board, box, this.flat(C.crimson), middle, boardTop - 2, 4).scale.set(length, 5, 8);
    const beatLines = Array.from({ length: Math.ceil(length / PX_PER_BEAT) + 1 }, () => this.rect(board, C.board, 0, 0, 1, boardH));

    // Hit line: a glow that fades to both sides, and the line itself
    const hit = this.layer(LAYER.glow, TILT);
    const glow = this.material({ color: C.crimson, vertexColors: true });
    this.add(hit, this.glowGeometry(), glow, 0, 0).scale.set(100, boardH, 1);
    this.rect(hit, C.paper, 0, 0, 5, boardH);

    // Strings, thicker towards the 6th
    const strings = this.layer(LAYER.strings, TILT);
    for (let s = 1; s <= 6; s++) this.rect(strings, s <= 3 ? "#cdbfdc" : "#a08ab6", middle, stringY(s), length, 1.6 + s * 0.7);

    // Notes: blocks lying on the strings, the nearest ones on top
    const corners = headCorners(noteSize * 1.15, noteSize);
    const outline = new Shape(grow(corners, 3.5));
    const block = { depth: NOTE_DEPTH, bevelEnabled: false };
    const hullGeometry = this.own(new ExtrudeGeometry(outline, block));
    const sideGeometry = this.own(new ExtrudeGeometry(new Shape(corners), block));
    const rimGeometry = this.own(new ShapeGeometry(new Shape(grow(corners, 1.5))));
    const faceGeometry = this.own(new ShapeGeometry(new Shape(corners)));
    const disc = this.own(new CircleGeometry(20, 40)), discEdge = this.own(new CircleGeometry(23, 40));
    const glyph = this.cache((text: string, px: number) => this.text(text, `800 ${px}px ${options.ui}`, px, C.ink));
    const notes = game.notes.map((state, i): NoteView => {
      const root = this.layer(LAYER.notes + game.notes.length - i, TILT);
      // Not a Group: a nested one would start its own drawing order.
      const head = new Object3D();
      root.add(head);
      head.position.y = stringY(state.string);
      this.add(head, hullGeometry, this.flat(C.ink), 0, 0);
      const side = this.add(head, sideGeometry, this.flat(C.paper), 0, 0, 0, 1);
      this.add(head, rimGeometry, this.flat(C.ink), 0, 0, NOTE_DEPTH, 2);
      const face = this.add(head, faceGeometry, this.flat(C.paper), 0, 0, NOTE_DEPTH, 3);
      this.sprite(head, glyph(String(state.fret), noteSize * 0.76), 0, 1, NOTE_DEPTH, 4);
      if (!state.finger) return { state, root, head, face, side };
      const finger = new Object3D();
      root.add(finger);
      finger.position.set(0, boardTop - FINGER_GAP, NOTE_DEPTH);
      finger.quaternion.setFromEuler(TILT).invert(); // faces the player
      this.add(finger, discEdge, this.flat(C.ink), 0, 0, 0, 5);
      this.add(finger, disc, this.flat(FINGER[state.finger]), 0, 0, 0, 6);
      this.sprite(finger, glyph(state.finger, 29), 0, -1, 0, 7);
      return { state, root, head, face, side, finger };
    });

    const bursts = Array.from({ length: BURSTS }, () => {
      const root = this.layer(LAYER.bursts, TILT);
      const material = this.material({ color: C.ok });
      return { root, material, rays: Array.from({ length: RAYS }, () => this.add(root, this.quad, material, 0, 0)) };
    });

    // String names, level with the top of the notes that leave on the left
    const names = this.layer(LAYER.labels, TILT);
    const labelX = unproject(45 - hitX, distance), edge = unproject(86 - hitX, distance);
    this.add(names, box, this.flat(C.ink), (left + edge) / 2, 0, NOTE_DEPTH / 2).scale.set(edge - left, boardH, NOTE_DEPTH);
    const labels = options.labels.map((label, i) => {
      const t = this.text(label, `700 23px ${options.ui}`, 23, "#fff");
      this.sprite(names, t, labelX, stringY(i + 1), NOTE_DEPTH);
      return t.material;
    });

    // The count-in faces the player
    const count = this.layer(LAYER.count);
    const countPx = h * 0.42;
    const counts = Array.from({ length: COUNT_IN_BEATS }, (_, i) =>
      this.sprite(count, this.text(String(i + 1), `800 italic ${countPx}px ${options.ui}`, countPx, C.paper, 14), w / 2 - hitX, h * 0.55 - originY));

    return { left, right, noteSize, stringY, beatLines, glow, notes, bursts, labels, counts };
  }

  private update(s: Stage, position: number) {
    const { game, options } = this;
    const px = PX_PER_BEAT / game.beatSec;
    const x = (time: number) => (time - position) * px;
    const phase = (((position / game.beatSec) % 1) + 1) % 1;
    // Glow of the hit line: flashes on each beat, steady while waiting.
    const pulse = game.waiting ? 0.5 : Math.max(0, 1 - phase * 3);
    s.glow.opacity = 0.3 + pulse * 0.5;

    // Beat lines, stronger every four
    const first = Math.ceil((position + s.left / px) / game.beatSec);
    s.beatLines.forEach((line, i) => {
      const strong = (first + i) % 4 === 0;
      line.scale.x = strong ? 4 : 2;
      line.position.x = x((first + i) * game.beatSec) + line.scale.x / 2;
      line.material = this.flat(strong ? "#6b4590" : "#2f1c40");
    });

    const current = game.current;
    let burst = 0;
    for (const { state: n, root, head, face, side, finger } of s.notes) {
      const nx = x(n.time);
      root.visible = nx >= s.left - 80 && nx <= s.right + 80;
      if (!root.visible) continue;
      const isCurrent = n === current;
      // Along the board: moving root would slide the note across the screen instead.
      head.position.x = nx + (n.attempts && isCurrent && !options.reducedMotion ? Math.sin(performance.now() / 28) * 3 : 0);
      head.scale.setScalar(isCurrent && game.waiting ? 1.12 : 1);
      const color = STATUS[n.status] ?? (n.attempts ? C.bad : C.paper);
      face.material = this.flat(color);
      side.material = this.flat(SHADE[color]);
      if (finger) {
        finger.position.x = nx;
        finger.visible = n.status === "pending";
      }
      const age = Math.max(0, position - n.resolvedAt);
      if (n.status === "hit" && age < BURST_SEC && !options.reducedMotion && burst < BURSTS) {
        const b = s.bursts[burst++];
        spread(b.rays, nx, s.stringY(n.string), s.noteSize, age / BURST_SEC);
        b.material.opacity = 1 - age / BURST_SEC;
      }
    }
    s.bursts.forEach((b, i) => { b.root.visible = i < burst; });

    s.labels.forEach((label, i) => label.color.set(current?.string === i + 1 ? C.paper : C.muted));
    const count = position < 0 ? Math.ceil(-position / game.beatSec) : 0;
    s.counts.forEach((mesh, i) => { mesh.visible = i + 1 === Math.min(count, COUNT_IN_BEATS); });
  }

  private sprite(parent: Object3D, t: { material: MeshBasicMaterial; w: number; h: number }, x: number, y: number, z = 0, renderOrder?: number) {
    const mesh = this.add(parent, this.quad, t.material, x, y, z, renderOrder);
    mesh.scale.set(t.w, t.h, 1);
    return mesh;
  }

  /** Text painted once on a texture. outline: width of the ink stroke behind it. */
  private text(text: string, font: string, px: number, color: string, outline = 0) {
    const { dpr } = this.size;
    const w = Math.ceil(px * (text.length * 0.7 + 0.5) + outline), h = Math.ceil(px * 1.4 + outline);
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * dpr); canvas.height = Math.ceil(h * dpr);
    const g = canvas.getContext("2d")!;
    const texture = this.own(new CanvasTexture(canvas));
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4; // stays sharp at an angle
    texture.flipY = false; // y already points down
    const paint = () => {
      g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      g.clearRect(0, 0, w, h);
      g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
      if (outline) { g.strokeStyle = C.ink; g.lineWidth = outline; g.lineJoin = "round"; g.strokeText(text, w / 2, h / 2); }
      g.fillStyle = color;
      g.fillText(text, w / 2, h / 2);
      texture.needsUpdate = true;
    };
    paint();
    // If the font is still on its way, paint again when it arrives.
    if (!document.fonts.check(font, text)) document.fonts.load(font, text).then(paint, () => {});
    return { material: this.material({ color: "#fff", map: texture }), w, h };
  }

  private cache<T>(make: (text: string, px: number) => T) {
    const made = new Map<string, T>();
    return (text: string, px: number) => {
      const key = `${text}/${px}`;
      if (!made.has(key)) made.set(key, make(text, px));
      return made.get(key)!;
    };
  }

  /** Unit square, opaque along the middle and transparent on both sides. */
  private glowGeometry() {
    const geometry = this.own(new PlaneGeometry(1, 1, 2, 1));
    const alpha = [0, 1, 0, 0, 1, 0];
    geometry.setAttribute("color", new Float32BufferAttribute(alpha.flatMap((a) => [1, 1, 1, a]), 4));
    return geometry;
  }
}

/** Board x that lands on canvas x (from the hit line) along the middle of the board. */
function unproject(x: number, distance: number) {
  return (x * distance) / (distance * Math.cos(TILT.y) - x * Math.sin(TILT.y));
}

/** Largest board that fits the canvas, and how far it must reach to run off both sides. */
function frame(w: number, h: number, hitX: number, distance: number) {
  const margin = 6;
  for (let gap = h * 0.16; ; gap *= 0.98) {
    const top = -gap * 3.1 - FINGER_GAP - 24, bottom = gap * 3.1;
    const reach = (step: number, limit: number) => {
      let x = 0;
      while ([top, bottom].some((y) => Math.abs(project(TILT, distance, x, y, NOTE_DEPTH).x) < limit) && Math.abs(x) < distance * 6) x += step;
      return x;
    };
    const left = reach(-20, hitX + 20), right = reach(50, w - hitX + 20);
    // The left side is the closest to the player, so it is the tallest.
    const high = project(TILT, distance, unproject(-hitX, distance), top, NOTE_DEPTH).y, low = project(TILT, distance, left, bottom, -BOARD_DEPTH).y;
    if (low - high <= h - margin * 2 || gap < 8) return { gap, left, right, originY: margin - high };
  }
}

/** Slanted note head, centred on the origin. */
function headCorners(w: number, h: number) {
  const r = w / 2, b = h / 2;
  return [new Vector2(-r + w * 0.12, -b), new Vector2(r, -b + h * 0.06), new Vector2(r - w * 0.1, b), new Vector2(-r, b - h * 0.05)];
}

/** Grows a convex polygon (clockwise on screen) by d, with rounded corners. */
function grow(corners: Vector2[], d: number) {
  const steps = 6;
  const normal = (a: Vector2, b: Vector2) => Math.atan2(a.x - b.x, b.y - a.y);
  return corners.flatMap((p, i) => {
    const from = normal(corners.at(i - 1)!, p);
    let turn = normal(p, corners[(i + 1) % corners.length]) - from;
    if (turn < 0) turn += Math.PI * 2;
    return Array.from({ length: steps + 1 }, (_, k) => {
      const a = from + (turn * k) / steps;
      return new Vector2(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
    });
  });
}

/** Rays around a hit note. k goes from 0 to 1 as they fade. */
function spread(rays: Mesh[], x: number, y: number, size: number, k: number) {
  const r1 = size * (0.7 + k), r2 = size * (0.95 + k * 1.5);
  rays.forEach((ray, i) => {
    const a = (i / rays.length) * Math.PI * 2 + 0.2;
    ray.position.set(x + (Math.cos(a) * (r1 + r2)) / 2, y + (Math.sin(a) * (r1 + r2)) / 2, NOTE_DEPTH);
    ray.rotation.z = a;
    ray.scale.set(r2 - r1, 5 * (1 - k), 1);
  });
}
