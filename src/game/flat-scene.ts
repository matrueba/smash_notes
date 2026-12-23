import {
  type BufferGeometry, Camera, type CanvasTexture, DoubleSide, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, Scene, Vector3, WebGLRenderer,
} from "three";

/**
 * Base for the Three.js views: flat colours, painted back to front, seen in perspective.
 * Solid models can bring their own materials and use the depth buffer.
 * One unit is one CSS pixel at the depth of the origin, y points down and z towards the viewer.
 */
export abstract class FlatScene<Stage> {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new Camera();
  protected readonly size = { width: 0, height: 0, dpr: 0 };
  protected stage: Stage | null = null;
  /** GPU resources of the current stage. */
  private resources: { dispose(): void }[] = [];
  private readonly flats = new Map<string, MeshBasicMaterial>();
  protected quad!: PlaneGeometry;

  /** Throws if the browser has no WebGL. */
  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  }

  /** Creates everything that depends on the canvas size. */
  protected abstract build(width: number, height: number): Stage;

  /** Rebuilds the stage if the canvas changed size. Returns null while it has no size. */
  protected fit(): Stage | null {
    const dpr = devicePixelRatio || 1, { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === this.size.width && height === this.size.height && dpr === this.size.dpr) return this.stage;
    Object.assign(this.size, { width, height, dpr });
    this.clear();
    if (!width || !height) return null;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.quad = this.own(new PlaneGeometry(1, 1));
    return this.stage = this.build(width, height);
  }

  protected draw() { this.renderer.render(this.scene, this.camera); }

  dispose() {
    this.clear();
    this.renderer.dispose();
  }

  private clear() {
    for (const r of this.resources) r.dispose();
    this.resources = [];
    this.flats.clear();
    this.scene.clear();
    this.stage = null;
  }

  /** Puts the origin at pixel x, y of the canvas, seen from the given distance. up: y points up, as solid models need. */
  protected look(x: number, y: number, distance: number, up = false) {
    const { width, height } = this.size, near = distance / 20, k = near / distance;
    this.camera.position.z = distance;
    this.camera.projectionMatrix.makePerspective(-x * k, (width - x) * k, ...(up ? [y * k, (y - height) * k] as const : [-y * k, (height - y) * k] as const), near, distance * 40);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  // Building blocks for flat pieces. They do not use the depth buffer: renderOrder alone decides what covers what.

  protected own<T extends { dispose(): void }>(resource: T): T {
    this.resources.push(resource);
    return resource;
  }

  protected layer(renderOrder: number, tilt?: Euler) {
    const group = new Group();
    group.renderOrder = renderOrder;
    if (tilt) group.rotation.copy(tilt);
    this.scene.add(group);
    return group;
  }

  protected material(p: { color: string; map?: CanvasTexture; vertexColors?: boolean; opacity?: number }) {
    // Double side: pointing y down flips the triangles.
    return this.own(new MeshBasicMaterial({ ...p, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide }));
  }

  /** Shared material for a solid colour. */
  protected flat(color: string) {
    let m = this.flats.get(color);
    if (!m) this.flats.set(color, m = this.material({ color }));
    return m;
  }

  /** By default each piece covers the ones added before it: on a tie, Three.js would sort by distance. */
  protected add(parent: Object3D, geometry: BufferGeometry, material: MeshBasicMaterial, x: number, y: number, z = 0, renderOrder = parent.children.length) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.renderOrder = renderOrder;
    parent.add(mesh);
    return mesh;
  }

  /** Rectangle centred on x, y. */
  protected rect(parent: Object3D, color: string, x: number, y: number, w: number, h: number, z = 0) {
    const mesh = this.add(parent, this.quad, this.flat(color), x, y, z);
    mesh.scale.set(w, h, 1);
    return mesh;
  }
}

/** Where a point of a tilted plane lands on the canvas, in pixels from the origin. */
export function project(tilt: Euler, distance: number, x: number, y: number, z = 0) {
  const p = new Vector3(x, y, z).applyMatrix4(new Matrix4().makeRotationFromEuler(tilt));
  const k = distance / (distance - p.z);
  return { x: p.x * k, y: p.y * k };
}
