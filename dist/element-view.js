import * as T from "./vendor/three.module.min.js";
import { flamePosition, spirits } from "./elements.js";

const forms = {
  shard: new T.OctahedronGeometry(1),
  stone: new T.IcosahedronGeometry(1, 0),
  pearl: new T.SphereGeometry(1, 20, 14),
  dome: new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.53),
  spike: new T.ConeGeometry(1, 2, 6),
  ring: new T.TorusGeometry(1, 0.047, 6, 40),
  rod: new T.CylinderGeometry(1, 1, 2, 8),
};
const paints = new Map();
function part(group, form, color, at, size, alpha = 1) {
  const key = color + "-" + alpha + "-" + (form === "stone");
  if (!paints.has(key))
    paints.set(
      key,
      new T.MeshStandardMaterial({
        color,
        flatShading: form === "stone",
        roughness: 0.45,
        metalness: 0.14,
        transparent: alpha < 1,
        opacity: alpha,
        depthWrite: alpha === 1,
      }),
    );
  const m = new T.Mesh(forms[form], paints.get(key));
  m.position.set(...at);
  m.scale.set(...size);
  m.castShadow = alpha === 1;
  m.receiveShadow = true;
  group.add(m);
  return m;
}
function hoop(group, color, x, y, z, r) {
  const m = part(group, "ring", color, [x, y, z], [r, r, r]);
  m.rotation.x = Math.PI / 2;
  return m;
}
export function spiritModel(type) {
  const p = new T.Group(),
    c = spirits[type].color,
    dark = 0x303a49;
  const wings = [],
    tendrils = [];
  if (type === "kiln" || type === "kite") {
    const moth = type === "kiln";
    part(p, "shard", dark, [0, 0, 0], [0.24, 0.27, 0.56]);
    part(
      p,
      moth ? "pearl" : "shard",
      moth ? 0xffca58 : 0xe9ffe6,
      [0, 0.055, 0.18],
      [0.19, 0.19, 0.32],
    );
    for (const side of [-1, 1]) {
      const wing = new T.Group();
      p.add(wing);
      wing.position.x = side * 0.11;
      wings.push(wing);
      part(
        wing,
        "shard",
        c,
        [side * 0.35, 0.04, -0.02],
        [0.46, 0.11, moth ? 0.32 : 0.49],
      ).rotation.y = side * 0.49;
      part(
        wing,
        "shard",
        moth ? 0xffcf70 : 0xf6ffe4,
        [side * 0.48, 0.094, 0.018],
        [0.22, 0.055, 0.22],
      ).rotation.y = side * 0.49;
      part(
        wing,
        "shard",
        moth ? 0x99462c : 0x477b80,
        [side * 0.23, -0.015, -0.34],
        [0.26, 0.09, 0.25],
      );
      if (moth)
        part(
          p,
          "rod",
          dark,
          [side * 0.12, 0.22, 0.31],
          [0.024, 0.16, 0.024],
        ).rotation.z = -side * 0.42;
      else part(p, "shard", c, [side * 0.15, 0, -0.62], [0.078, 0.055, 0.38]);
    }
  } else if (type === "bell") {
    part(p, "dome", c, [0, 0.06, 0], [0.59, 0.62, 0.54], 0.82);
    hoop(p, 0xb9fff1, 0, 0.07, 0, 0.54);
    part(p, "shard", 0xfadcaf, [0, 0.12, 0], [0.22, 0.34, 0.22]);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      tendrils.push(
        part(
          p,
          "shard",
          i % 2 ? 0x78e3da : 0x4989b2,
          [0.39 * Math.cos(a), -0.26, 0.36 * Math.sin(a)],
          [0.063, 0.39, 0.063],
        ),
      );
    }
  } else {
    part(p, "stone", 0x60605f, [0, -0.02, -0.06], [0.46, 0.46, 0.67]);
    part(p, "stone", 0xb1a78a, [0, 0.39, 0.41], [0.29, 0.35, 0.33]);
    for (const side of [-1, 1]) {
      for (const z of [-0.44, 0.32])
        part(p, "rod", 0x5b5656, [side * 0.31, -0.53, z], [0.096, 0.32, 0.096]);
      part(
        p,
        "shard",
        c,
        [side * 0.23, 0.77, 0.35],
        [0.103, 0.44, 0.11],
      ).rotation.z = -side * 0.45;
      part(
        p,
        "shard",
        0xdebeff,
        [side * 0.38, 0.83, 0.27],
        [0.084, 0.23, 0.085],
      ).rotation.z = side * 0.28;
      part(p, "shard", c, [side * 0.22, 0.33, -0.28], [0.12, 0.25, 0.15]);
    }
  }
  for (const side of [-1, 1])
    part(
      p,
      "pearl",
      0x29323c,
      [
        side * (type === "bell" ? 0.19 : 0.082),
        type === "hart" ? 0.47 : 0.14,
        type === "hart" ? 0.69 : type === "bell" ? 0.49 : 0.421,
      ],
      [0.047, 0.045, 0.038],
    );
  p.userData.fins = wings;
  p.userData.tendrils = tendrils;
  return p;
}
function effectModel(type) {
  const g = new T.Group();
  if (type === "fire") {
    part(g, "pearl", 0xffd77b, [0, 0, 0], [0.29, 0.29, 0.29]);
    part(g, "pearl", 0xff6733, [0, 0, 0], [0.43, 0.43, 0.43], 0.46);
    for (let i = 0; i < 5; i++)
      part(
        g,
        "shard",
        i % 2 ? 0xff8a35 : 0xffbc54,
        [0.13 * Math.sin(i * 2), 0.13 * Math.cos(i * 2), 0.28 + i * 0.12],
        [0.11, 0.11, 0.23 + i * 0.045],
      );
  } else if (type === "earth") {
    hoop(g, 0xe8c777, 0, 0.045, 0, 2.05);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        r = i ? 0.54 + (i % 3) * 0.43 : 0;
      part(
        g,
        "shard",
        i % 2 ? 0xc29a62 : 0x827966,
        [r * Math.sin(a), 0.36, r * Math.cos(a)],
        [0.36, 1.3 + (i % 3) * 0.23, 0.42],
      ).rotation.z = 0.23 * Math.sin(a);
    }
  } else if (type === "bubble") {
    part(g, "pearl", 0x68cfe3, [0, 0, 0], [1.04, 1.04, 1.04], 0.31);
    hoop(g, 0xb6fcf2, 0, -0.32, 0, 0.98);
    part(g, "pearl", 0xe9ffff, [-0.32, 0.6, 0.7], [0.13, 0.074, 0.05]);
  } else if (type === "wind") {
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.59,
        y = 0.55 + (i % 2) * 0.5;
      part(
        g,
        "shard",
        i % 2 ? 0xcff8fa : 0x92b8c5,
        [-0.48, y, z],
        [1.27, 0.055, 0.085],
      );
      part(g, "spike", 0xeafffa, [0.84, y, z], [0.19, 0.34, 0.19]).rotation.z =
        -Math.PI / 2;
    }
  } else {
    const water = type === "water";
    hoop(g, water ? 0x80dfe5 : 0xffab49, 0, 0.08, 0, 1);
    part(
      g,
      water ? "dome" : "stone",
      water ? 0x68cde5 : 0xff963d,
      [0, 0.06, 0],
      [1, 0.72, 1],
      0.35,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      part(
        g,
        "shard",
        water ? 0xd3ffff : 0xffcc76,
        [Math.sin(a), 0.38, Math.cos(a)],
        [0.1, 0.22, 0.1],
      );
    }
  }
  return g;
}
export class ElementView {
  constructor(scene) {
    this.scene = scene;
    this.models = new Map();
    this.shrines = new T.Group();
    scene.add(this.shrines);
    this.shrines.visible = false;
    // Basalt bedrock and distant suspended islands frame the crystal arena.
    for (const x of [-4, 0, 4])
      for (const z of [-10, -3, 4]) {
        const rock = part(
          this.shrines,
          "stone",
          0x465b68,
          [x, -1.52, z],
          [3.1, 1.72, 4.55],
        );
        rock.rotation.y = 0.19 * Math.sin(x + z);
      }
    for (const [x, y, z, k] of [
      [-13, -1, -15, 2.4],
      [13, 0, -18, 3.1],
      [-21, 1, -35, 4.8],
      [5, -2, -29, 2.4],
      [18, -2, 0, 1.9],
      [-13, -2, 2, 1.35],
    ]) {
      part(this.shrines, "stone", 0x778694, [x, y, z], [k, k * 0.66, k * 0.9]);
      part(
        this.shrines,
        "shard",
        0x788397,
        [x, y - k * 0.38, z],
        [k * 0.76, k * 1.18, k * 0.64],
      );
      part(
        this.shrines,
        "shard",
        0x9ebdbd,
        [x - k * 0.28, y + k * 0.7, z],
        [k * 0.18, k * 0.56, k * 0.22],
      );
    }

    [0xf49a50, 0x9b89c9, 0x63ccd7, 0xbce2b6].forEach((c, i) => {
      const x = i % 2 ? 6.55 : -6.55,
        z = i < 2 ? -10.9 : 4;
      part(this.shrines, "stone", 0x575f65, [x, 0.37, z], [0.68, 0.55, 0.68]);
      part(this.shrines, "shard", c, [x, 1.55, z], [0.36, 1.06, 0.36]);
      hoop(this.shrines, c, x, 0.7, z, 0.64);
    });
    for (const r of [1.78, 2.1]) {
      const ring = hoop(this.shrines, 0x9acccc, 0, 2.37, -12.88, r);
      ring.rotation.x = 0;
    }
  }
  model(key, type) {
    let m = this.models.get(key);
    if (m?.userData.kind !== type) {
      if (m) this.scene.remove(m);
      m = effectModel(type);
      m.userData.kind = type;
      this.models.set(key, m);
      this.scene.add(m);
    }
    return m;
  }
  draw(sim) {
    this.shrines.visible = !!sim.elements;
    const live = new Set();
    for (const e of sim.elements?.effects || []) {
      live.add(e);
      const m = this.model(e, e.type),
        t = e.age / e.duration;
      m.position.set(e.x, e.y, e.z);
      if (e.type === "fire") {
        const p = flamePosition(e, e.age);
        m.position.set(p.x, p.y, p.z);
        m.rotation.y = Math.atan2(1.65 - e.x, 7.1 - e.z);
        m.rotation.z = e.age * 9;
      } else if (e.type === "earth") {
        m.position.y = 0;
        m.scale.y =
          e.age < 0.19
            ? 0.035
            : Math.max(
                0.035,
                Math.sin((Math.PI * (e.age - 0.19)) / (e.duration - 0.19)) **
                  0.55,
              );
      } else if (e.type === "wind") {
        m.position.y = 0.2;
        m.position.x += e.direction * (t - 0.5) * 4;
        m.rotation.y = e.direction === 1 ? 0 : Math.PI;
        m.scale.setScalar(0.21 + 0.86 * Math.sin(t * Math.PI));
      } else {
        if (e.type === "water") m.position.y = 0.1;
        m.scale.setScalar(
          0.22 + (e.type === "water" ? 2.22 : 1.5) * Math.sin(t * Math.PI),
        );
      }
    }
    if (sim.elements)
      for (const b of sim.parts)
        if (b.pearl > 0) {
          live.add(b);
          const m = this.model(b, "bubble");
          m.position.copy(b.position);
          m.scale.setScalar(1 + 0.045 * Math.sin(b.pearl * 9));
          m.rotation.y = b.pearl;
        }
    for (const [k, m] of this.models)
      if (!live.has(k)) {
        this.scene.remove(m);
        this.models.delete(k);
      }
  }
}
