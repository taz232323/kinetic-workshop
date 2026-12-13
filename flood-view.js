import * as T from "./vendor/three.module.min.js";

// Cross-section from the leading wash, under the curling lip, to the wake.
const profile = [
  [-0.82, 0.025, 0x92e7df],
  [-0.36, 0.1, 0x39b9c2],
  [0.05, 0.35, 0x13849b],
  [0.22, 0.58, 0x159aaa],
  [0.03, 0.75, 0x45cdd1],
  [-0.3, 0.82, 0xd2fff3],
  [-0.37, 0.9, 0xffffff],
  [-0.13, 0.99, 0xd9fffa],
  [0.19, 1, 0x8ce9e3],
  [0.57, 0.87, 0x32bfca],
  [1.02, 0.57, 0x188dab],
  [1.6, 0.25, 0x1295aa],
  [2.14, 0.12, 0x42bec2],
  [2.52, 0.09, 0xb4ece6],
  [3.2, 0.035, 0x68d5d0],
];
const columns = 47;
export class FloodView {
  constructor(scene) {
    this.root = new T.Group();
    scene.add(this.root);
    this.root.visible = false;
    const g = new T.BufferGeometry(),
      count = columns * profile.length;
    const positions = new T.Float32BufferAttribute(
      new Float32Array(count * 3),
      3,
    );
    positions.setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", positions);
    const colors = [],
      indices = [];
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < profile.length; j++) {
        const shade = new T.Color(profile[j][2]).multiplyScalar(
          0.96 + 0.04 * Math.sin(i * 0.87 + j * 0.6),
        );
        colors.push(shade.r, shade.g, shade.b);
        if (i + 1 < columns && j + 1 < profile.length) {
          const k = i * profile.length + j,
            n = k + profile.length;
          indices.push(k, k + 1, n, n, k + 1, n + 1);
        }
      }
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    this.surf = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.89,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    this.surf.frustumCulled = false;
    this.root.add(this.surf);
    this.drops = new T.InstancedMesh(
      new T.SphereGeometry(1, 6, 5),
      new T.MeshBasicMaterial({
        color: 0xe2fffa,
        transparent: true,
        opacity: 0.94,
      }),
      62,
    );
    this.drops.frustumCulled = false;
    this.root.add(this.drops);
    this.drop = new T.Object3D();
  }
  draw(flood, layout) {
    this.root.visible = flood.active;
    if (!flood.active) return;
    const t = flood.age,
      h = flood.height,
      crest = layout.front - flood.progress * layout.length;
    const zAt = (z) => Math.min(layout.front, Math.max(layout.back, crest + z));
    const position = this.surf.geometry.attributes.position;
    for (let i = 0; i < columns; i++) {
      const x = -5.98 + (11.96 * i) / (columns - 1),
        chop = Math.sin(x * 1.75 - t * 5) + 0.46 * Math.sin(x * 3.97 + t * 6.2);
      for (let j = 0; j < profile.length; j++) {
        const [z, y] = profile[j];
        position.setXYZ(
          i * profile.length + j,
          x,
          0.025 + y * h * (2.72 + 0.24 * chop),
          zAt(z + 0.18 * chop),
        );
      }
    }
    position.needsUpdate = true;
    this.surf.material.opacity = 0.87 * Math.min(1, h * 3);
    this.drops.material.opacity = 0.95 * Math.min(1, h * 3);
    for (let i = 0; i < this.drops.count; i++) {
      const f = (i * 0.618034 + t * (1.4 + (i % 5) * 0.08)) % 1;
      const x = -5.85 + 11.7 * ((i * 0.381966) % 1);
      const chop =
        Math.sin(x * 1.75 - t * 5) + 0.46 * Math.sin(x * 3.97 + t * 6.2);
      this.drop.position.set(
        x + 0.12 * f * Math.sin(i),
        0.03 + h * (2.42 + 0.24 * chop + 2.5 * f - 3.2 * f * f),
        zAt(-0.12 + 0.18 * chop - 0.85 * f),
      );
      const r = (0.035 + (0.035 * (i % 4)) / 3) * Math.sin(f * Math.PI) * h;
      this.drop.scale.set(r, r * 1.5, r);
      this.drop.updateMatrix();
      this.drops.setMatrixAt(i, this.drop.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }
}
