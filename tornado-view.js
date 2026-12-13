import * as T from "./vendor/three.module.min.js";

const tau = 2 * Math.PI;
function ribbon(phase, turns, width, color, opacity) {
  const vertices = [],
    indices = [];
  for (let i = 0; i <= 96; i++) {
    const t = i / 96,
      a = phase + t * turns * tau;
    const band =
      width * (0.22 + 0.78 * t) * (0.12 + 0.88 * Math.sin(Math.PI * t) ** 0.5);
    for (const edge of [-1, 1]) {
      const h = Math.max(0, t + edge * band),
        radius = 0.21 + 1.72 * h ** 0.78;
      vertices.push(
        0.25 * Math.sin(h * 5) + radius * Math.cos(a),
        0.08 + 4.7 * h,
        -0.29 * h + radius * Math.sin(a),
      );
    }
    if (i) {
      const n = 2 * i;
      indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  return new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
}
export class TornadoView {
  constructor(scene) {
    this.root = new T.Group();
    scene.add(this.root);
    this.root.visible = false;
    this.spiral = new T.Group();
    this.root.add(this.spiral);
    const profile = Array.from({ length: 18 }, (_, i) => {
      const t = i / 17;
      return new T.Vector2(0.13 + 1.53 * t ** 0.83, 0.08 + 4.7 * t);
    });
    this.spiral.add(
      new T.Mesh(
        new T.LatheGeometry(profile, 36),
        new T.MeshBasicMaterial({
          color: 0x677989,
          transparent: true,
          opacity: 0.17,
          depthWrite: false,
        }),
      ),
    );
    for (const [phase, turns, width, color, opacity] of [
      [0, 2.8, 0.082, 0x566278, 0.67],
      [2.85, 2.7, 0.071, 0x8393ab, 0.72],
      [0.13, 2.8, 0.014, 0xf1f8ff, 0.92],
      [3.2, 2.75, 0.015, 0xcfe9ed, 0.86],
      [4.1, 1.85, 0.022, 0xa3c4d3, 0.76],
    ])
      this.spiral.add(ribbon(phase, turns, width, color, opacity));
    this.debris = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ color: 0xb2a18b }),
      26,
    );
    this.debris.frustumCulled = false;
    this.root.add(this.debris);
    this.particle = new T.Object3D();
  }
  draw(storm, layout) {
    this.root.visible = storm.active;
    if (!storm.active) return;
    this.root.position.set(storm.x, 0, storm.z(layout));
    this.root.scale.setScalar(storm.scale);
    this.spiral.rotation.y = storm.age * 6.8;
    for (let i = 0; i < this.debris.count; i++) {
      const t = (i * 0.618 + storm.age * 0.61) % 1,
        a = i * 2.4 - storm.age * (6 + (i % 3)),
        r = 0.38 + 1.9 * t;
      this.particle.position.set(
        r * Math.cos(a),
        0.13 + t * 4.65,
        r * Math.sin(a),
      );
      this.particle.rotation.set(a, i * 1.5, a * 0.7);
      const size = (0.025 + 0.015 * (i % 4)) * Math.sin(t * Math.PI);
      this.particle.scale.set(size * 1.8, size, size * 0.7);
      this.particle.updateMatrix();
      this.debris.setMatrixAt(i, this.particle.matrix);
    }
    this.debris.instanceMatrix.needsUpdate = true;
  }
}
