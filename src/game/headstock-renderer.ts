import {
  BackSide, BufferGeometry, CylinderGeometry, DataTexture, DirectionalLight, Euler, ExtrudeGeometry, type Group, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshToonMaterial, NearestFilter, Quaternion, RedFormat, Shape, SphereGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { FlatScene } from "./flat-scene";

// WebGL cannot read CSS variables: these colours mirror the tokens in globals.css.
const C = { ink: "#0b0710", crimson: "#ff1f4b", neck: "#8f1433", board: "#2f1c40", paper: "#f6f1ff", metal: "#a593bb", string: "#b5a4c9", active: "#ffffff" };

// The model is drawn in units of 1/72 of the distance between pegs, x = 0 in the middle and y = 0 on the second row, y up.
const ROW = 72;
/** Pegs: string, side and row. */
const PEGS = [
  { s: 4, side: -1, row: 1 }, { s: 5, side: -1, row: 0 }, { s: 6, side: -1, row: -1 },
  { s: 3, side: 1, row: 1 }, { s: 2, side: 1, row: 0 }, { s: 1, side: 1, row: -1 },
];
const POST_X = 38;
const NUT_Y = -130;
const TILT = new Euler((-12 * Math.PI) / 180, (-20 * Math.PI) / 180, 0, "YXZ");
/** Hard steps of light instead of a gradient, from facing away to facing the light. 1 is the colour as is: the front of the wood. */
const GLARE = 1.7;
const LIGHT = [0.14, 0.14, 0.14, 0.14, 0.14, 0.14, 0.14, 0.14, 0.3, 0.3, 0.3, 0.5, 0.5, 1, 1, GLARE];
/** Width of the ink outline. */
const OUTLINE = 2.6;

interface Peg { s: number; strings: Mesh[]; width: number; metal: MeshToonMaterial; wire: MeshToonMaterial }

/** Headstock with its six pegs, in flat comic tones. Static: it only needs drawing when something changes. */
export class HeadstockRenderer extends FlatScene<Peg[]> {
  private ink!: MeshBasicMaterial;

  /** rowPx: distance between pegs. middlePx: height of the second row, from the top of the canvas. */
  constructor(canvas: HTMLCanvasElement, private readonly layout: { rowPx: number; middlePx: number }) { super(canvas); }

  render(active: number | null) {
    const pegs = this.fit();
    if (!pegs) return;
    for (const { s, strings, width, metal, wire } of pegs) {
      const on = s === active;
      metal.color.set(on ? C.active : C.metal);
      wire.color.set(on ? C.active : C.string);
      for (const m of strings) m.scale.x = m.scale.z = on ? 2.6 : width;
    }
    this.draw();
  }

  protected build(w: number): Peg[] {
    const { rowPx, middlePx } = this.layout;
    this.ink = this.own(new MeshBasicMaterial({ color: C.ink, side: BackSide }));
    this.look(w / 2, middlePx, rowPx * 12, true);
    const lights = this.layer(0);
    const sun = new DirectionalLight("#fff", Math.PI * GLARE);
    sun.position.set(-0.3, 1, 0.9);
    lights.add(sun);
    const root = this.layer(1, TILT);
    root.scale.setScalar(rowPx / ROW);

    const steps = this.own(new DataTexture(new Uint8Array(LIGHT.map((v) => (v / GLARE) * 255)), LIGHT.length, 1, RedFormat));
    steps.minFilter = steps.magFilter = NearestFilter;
    steps.needsUpdate = true;
    const toon = (color: string) => this.own(new MeshToonMaterial({ color, gradientMap: steps }));

    // Neck and fretboard run off the bottom of the canvas
    const neck = toon(C.neck), board = toon(C.board), paper = toon(C.paper);
    // What lies on the wood gets its outline from a wider ink piece underneath.
    const edge = this.own(new MeshBasicMaterial({ color: C.ink }));
    this.solid(root, new RoundedBoxGeometry(62, 160, 18, 3, 5), neck, 0, NUT_Y - 72, -10);
    this.solid(root, new RoundedBoxGeometry(66, 150, 8, 3, 2), board, 0, NUT_Y - 78, 1);
    this.solid(root, new RoundedBoxGeometry(64, 3.5, 4, 2, 1.5), toon(C.metal), 0, NUT_Y - 46, 5, false);
    this.solid(root, new ExtrudeGeometry(bodyShape(), { depth: 12, bevelEnabled: true, bevelSize: 6, bevelOffset: -4, bevelThickness: 6, bevelSegments: 5, curveSegments: 32 }), toon(C.crimson), 0, 0, -18);
    this.solid(root, new ExtrudeGeometry(coverShape(), { depth: 1.5, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2, curveSegments: 24 }), board, 0, 0, 0.5, false);
    this.solid(root, new ExtrudeGeometry(coverShape(), { depth: 0.5, bevelEnabled: true, bevelSize: 1 + OUTLINE, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 24 }), edge, 0, 0, 0, false);
    this.solid(root, new RoundedBoxGeometry(70, 11, 14, 3, 2.5), paper, 0, NUT_Y, 3);

    return PEGS.map(({ s, side, row }) => {
      const metal = toon(C.metal), wire = toon(C.string);
      const x = side * POST_X, y = row * ROW;
      // Button and its shaft, coming out of the side
      this.solid(root, new CylinderGeometry(3.4, 3.4, 40, 20).rotateZ(Math.PI / 2), metal, side * 70, y, -8);
      this.solid(root, new SphereGeometry(1, 40, 28).scale(12, 13, 7), metal, side * 86, y, -8);
      // Washer and post
      this.solid(root, turned(11 + OUTLINE, 1.5), edge, x, y, 0, false);
      this.solid(root, turned(11, 4), metal, x, y, 0, false);
      this.solid(root, turned(6 + OUTLINE / 2, 1.5), edge, x, y, 3.5, false);
      this.solid(root, turned(6, 15), metal, x, y, 2, false);
      // String: from the post to the nut, and on along the neck
      const nutX = (3.5 - s) * 9.6, width = 0.75 + s * 0.13;
      const top = new Vector3(x - side * 5, y, 12), nut = new Vector3(nutX, NUT_Y, 11), end = new Vector3(nutX, NUT_Y - 150, 9);
      const thread = this.own(new CylinderGeometry(1, 1, 1, 10));
      const strings = [[top, nut], [nut, end]].map(([from, to]) => {
        const mesh = new Mesh(thread, wire);
        const along = to.clone().sub(from);
        mesh.position.copy(from).addScaledVector(along, 0.5);
        mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()));
        mesh.scale.y = along.length();
        root.add(mesh);
        return mesh;
      });
      return { s, strings, width, metal, wire };
    });
  }

  /** A piece at x, y, z with its ink outline: the same shape, slightly larger and seen from the inside. */
  private solid(parent: Group, source: BufferGeometry, material: MeshToonMaterial | MeshBasicMaterial, x: number, y: number, z: number, outlined = true) {
    source.translate(x, y, z);
    // Rounded edges look smooth and sharp ones stay sharp.
    parent.add(new Mesh(this.own(toCreasedNormals(source, Math.PI / 5)), material));
    if (outlined) {
      const bare = new BufferGeometry().setAttribute("position", source.getAttribute("position"));
      if (source.index) bare.setIndex(source.index);
      const hull = this.own(mergeVertices(bare, 1e-3));
      hull.computeVertexNormals();
      const p = hull.getAttribute("position"), n = hull.getAttribute("normal");
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * OUTLINE, p.getY(i) + n.getY(i) * OUTLINE, p.getZ(i) + n.getZ(i) * OUTLINE);
      parent.add(new Mesh(hull, this.ink));
    }
    source.dispose();
  }
}

/** Short cylinder facing the player, with a chamfered edge. */
function turned(radius: number, height: number) {
  const c = 1.2;
  return new LatheGeometry([new Vector2(0, 0), new Vector2(radius, 0), new Vector2(radius, height - c), new Vector2(radius - c, height), new Vector2(0, height)], 40).rotateX(Math.PI / 2);
}

/** Outline symmetrical about x = 0, from the right half: a start point and curves of two controls and an end. */
function mirrored(start: [number, number], curves: [number, number, number, number, number, number][]) {
  const shape = new Shape().moveTo(...start);
  for (const c of curves) shape.bezierCurveTo(...c);
  // Back up the left side
  for (let i = curves.length - 1; i >= 0; i--) {
    const [ax, ay, bx, by] = curves[i];
    const [x, y] = i ? curves[i - 1].slice(4) : start;
    shape.bezierCurveTo(-bx, by, -ax, ay, -x, y);
  }
  return shape;
}

/** Two horns, a slim waist and shoulders that run into the neck. */
function bodyShape() {
  return mirrored([0, 113], [
    [10, 113, 16, 104, 30, 105],
    [46, 107, 54, 116, 64, 122],
    [71, 126, 78, 122, 74, 114],
    [68, 104, 60, 100, 59, 84],
    [57, 40, 62, -20, 63, -62],
    [63, -92, 34, -98, 29, -127],
    [29, -128, 0, -128, 0, -128],
  ]);
}

/** Small cover between the strings, in the shape of a drop. */
function coverShape() {
  return mirrored([0, -66], [[6, -78, 11, -92, 11, -104], [11, -114, 5, -117, 0, -117]]);
}
