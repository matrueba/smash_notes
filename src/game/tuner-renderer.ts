import { BufferAttribute, BufferGeometry, CircleGeometry, Color, Euler, type Mesh, type MeshBasicMaterial, Vector3 } from "three";
import { FlatScene } from "./flat-scene";
import type { TunerReading } from "./tuner";

// WebGL cannot read CSS variables: these colours mirror the tokens in globals.css.
const C = { ink: "#0b0710", grid: "#3a2450", paper: "#f6f1ff", ok: "#46e08c", off: "#ff1f4b" };
const RGB = { ok: new Color(C.ok), off: new Color(C.off) };
/** Cents shown on each side of the centre. */
const RANGE = 50;
/** Seconds of trace on screen. */
const TRACE_SEC = 4;
/** A longer silence cuts the trace. */
const GAP_SEC = 0.4;
const TRACE_WIDTH = 8;
const TIP_RADIUS = 13;
const MAX_SEGMENTS = 600;
const TILT = new Euler((60 * Math.PI) / 180, 0, 0);

interface Stage { x: (cents: number) => number; y: (age: number) => number; trace: BufferGeometry; tip: { root: ReturnType<TunerRenderer["layer"]>; fill: Mesh } }

/** Trace of the deviation as a road: new readings enter at the front and the trail runs away towards the back. */
export class TunerRenderer extends FlatScene<Stage> {
  private readonly trace: { t: number; cents: number; ok: boolean; s: number }[] = [];
  private seen: TunerReading | null = null;

  /** Draws one frame. t: current time, in seconds. */
  render(t: number, reading: TunerReading | null) {
    if (reading && reading !== this.seen) this.trace.push({ t, cents: Math.max(-RANGE, Math.min(RANGE, reading.cents)), ok: reading.inTune, s: reading.string });
    this.seen = reading;
    while (this.trace.length && (t - this.trace[0].t > TRACE_SEC || this.trace.length > MAX_SEGMENTS)) this.trace.shift();
    const stage = this.fit();
    if (!stage) return;
    this.updateTrace(stage, t);
    const last = this.trace.at(-1);
    stage.tip.root.visible = !!last && t - last.t < 1;
    if (last) {
      // The marker stands upright, facing the player.
      stage.tip.root.position.copy(new Vector3(stage.x(last.cents), stage.y(t - last.t), 0).applyEuler(TILT));
      stage.tip.fill.material = this.flat(last.ok ? C.ok : C.off);
    }
    this.draw();
  }

  protected build(w: number, h: number): Stage {
    const front = 28, distance = h * 2, rise = h - front - 14;
    this.look(w / 2, h - front, distance);
    // Length that ends just below the top edge
    const length = (rise * distance) / (distance * Math.cos(TILT.x) - rise * Math.sin(TILT.x));
    const x = (cents: number) => (cents / RANGE) * (w / 2 - 34);
    const y = (age: number) => (-age / TRACE_SEC) * length;

    const road = this.layer(0, TILT);
    const from = 60, middle = (from - length) / 2, long = length + from; // starts below the bottom edge
    const zone = this.add(road, this.quad, this.material({ color: C.ok, opacity: 0.2 }), 0, middle);
    zone.scale.set(x(5) - x(-5), long, 1);
    for (let c = -RANGE; c <= RANGE; c += 10) this.rect(road, c ? C.grid : C.paper, x(c), middle, c ? 2 : 3, long);

    const trace = this.own(new BufferGeometry());
    trace.setAttribute("position", new BufferAttribute(new Float32Array(MAX_SEGMENTS * 6 * 3), 3));
    trace.setAttribute("color", new BufferAttribute(new Float32Array(MAX_SEGMENTS * 6 * 4), 4));
    this.add(this.layer(1, TILT), trace, this.traceMaterial(), 0, 0).frustumCulled = false; // its bounds change every frame

    const root = this.layer(2);
    this.add(root, this.own(new CircleGeometry(TIP_RADIUS + 4, 40)), this.flat(C.ink), 0, 0);
    const fill = this.add(root, this.own(new CircleGeometry(TIP_RADIUS, 40)), this.flat(C.ok), 0, 0, 0, 1);
    return { x, y, trace, tip: { root, fill } };
  }

  private traceMaterial(): MeshBasicMaterial { return this.material({ color: "#fff", vertexColors: true }); }

  /** One rectangle per pair of readings, fading with age. */
  private updateTrace({ x, y, trace }: Stage, t: number) {
    const position = trace.getAttribute("position") as BufferAttribute, color = trace.getAttribute("color") as BufferAttribute;
    let v = 0;
    for (let i = 1; i < this.trace.length; i++) {
      const a = this.trace[i - 1], b = this.trace[i];
      if (b.t - a.t > GAP_SEC || a.s !== b.s) continue;
      const ax = x(a.cents), ay = y(t - a.t), bx = x(b.cents), by = y(t - b.t);
      const k = TRACE_WIDTH / 2 / (Math.hypot(bx - ax, by - ay) || 1);
      const dx = (bx - ax) * k, dy = (by - ay) * k; // half a width along the segment; (-dy, dx) goes across
      const corners = [[ax - dy, ay + dx], [ax + dy, ay - dx], [bx - dy, by + dx], [bx + dy, by - dx]];
      const { r, g, b: blue } = b.ok ? RGB.ok : RGB.off;
      for (const c of [0, 1, 2, 2, 1, 3]) {
        position.setXYZ(v, corners[c][0], corners[c][1], 0);
        color.setXYZW(v++, r, g, blue, 1 - (t - b.t) / TRACE_SEC);
      }
    }
    trace.setDrawRange(0, v);
    position.needsUpdate = color.needsUpdate = true;
  }
}
