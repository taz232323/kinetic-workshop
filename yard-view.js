import { ElementView, spiritModel } from "./element-view.js";
import { spirits } from "./elements.js";
import { TornadoView } from "./tornado-view.js";
import { spinTime } from "./tornado.js";
import { FloodView } from "./flood-view.js";
import { runnerTypes } from "./battle.js";
import { arrowTypes } from "./arrow-types.js";
import * as T from "./vendor/three.module.min.js";
import { PalmEffects } from "./palm-effects.js";
import { longYard, battleYard } from "./yard-layout.js";
import { shapes } from "./yard-physics.js";

const palette = {
  ink: 0x36453f,
  steel: 0x608692,
  cream: 0xf0e7d2,
  yellow: 0xf5bc39,
  rust: 0xdb6f44,
  green: 0x649085,
};
const materials = new Map(),
  geometry = new Map();
function mat(color) {
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshStandardMaterial({ color, roughness: 0.78 }),
    );
  return materials.get(color);
}
function geo(key, make) {
  if (!geometry.has(key)) geometry.set(key, make());
  return geometry.get(key);
}
function mesh(parent, shape, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(shape, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function box(p, w, h, d, color, x = 0, y = 0, z = 0) {
  return mesh(
    p,
    geo([w, h, d].join(":"), () => new T.BoxGeometry(w, h, d)),
    typeof color === "object" ? color : mat(color),
    x,
    y,
    z,
  );
}
function pipe(p, r, h, color, x, y, z) {
  return mesh(
    p,
    geo("c" + [r, h].join(":"), () => new T.CylinderGeometry(r, r, h, 24)),
    mat(color),
    x,
    y,
    z,
  );
}
function canvasMap(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return new T.MeshStandardMaterial({ map: tex, roughness: 0.89 });
}
let crateSkin, ballSkin;
function surfaces() {
  if (crateSkin) return;
  crateSkin = canvasMap(192, 192, (c, w, h) => {
    c.fillStyle = "#c59359";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = "#86613e";
      c.lineWidth = 3;
      c.strokeRect(4, i * 47 + 2, 184, 47);
    }
    for (let i = 0; i < 145; i++) {
      c.fillStyle = i % 2 ? "#a2785048" : "#eed3a540";
      c.fillRect((i * 73) % w, (i * 131) % h, 8 + (i % 33), 1.5);
    }
    for (const [a, b] of [
      [15, 177],
      [177, 15],
    ]) {
      c.beginPath();
      c.moveTo(15, a);
      c.lineTo(177, b);
      c.lineWidth = 24;
      c.strokeStyle = "#785c3e";
      c.stroke();
      c.lineWidth = 17;
      c.strokeStyle = "#e9bd82";
      c.stroke();
    }
    c.lineWidth = 11;
    c.strokeStyle = "#dca86e";
    c.strokeRect(6, 6, 180, 180);
    c.lineWidth = 4;
    c.strokeStyle = "#68553d";
    c.strokeRect(2, 2, 188, 188);
    for (const x of [12, 180])
      for (const y of [12, 180]) {
        c.beginPath();
        c.arc(x, y, 3.4, 0, 7);
        c.fillStyle = "#4b493b";
        c.fill();
      }
  });
  ballSkin = canvasMap(256, 128, (c, w, h) => {
    c.fillStyle = "#eb8742";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#493e30";
    c.lineWidth = 3;
    for (const y of [0, 64, 128]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    for (const x of [0, 64, 128, 192, 256]) {
      c.beginPath();
      for (let i = 0; i <= 128; i++) {
        const u = x + Math.sin((i / 128) * Math.PI * 2) * 16;
        i ? c.lineTo(u, i) : c.moveTo(u, i);
      }
      c.stroke();
    }
  });
}
function floorMaterial(length) {
  return canvasMap(768, length * 64, (c, w, h) => {
    c.fillStyle = "#bfcbbd";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = i % 2 ? "#49665c15" : "#fff9dc32";
      c.fillRect(
        (i * 71 + (i % 113)) % w,
        (i * 131 + (i % 59)) % h,
        2 + (i % 5),
        1.4,
      );
    }
    for (let x = 0; x <= w; x += 64)
      for (let y = 0; y <= h; y += 64) {
        c.strokeStyle = "#aeb8a74d";
        c.lineWidth = 1.7;
        c.strokeRect(x, y, 64, 64);
      }
    for (const z of [0, 5, 10, 15, 20]) {
      const y = h - z * 64;
      c.fillStyle = "#f3f0d9";
      c.fillRect(20, y - 2, w - 40, 4);
      c.fillStyle = "#5b6a61";
      c.font = "bold 28px monospace";
      c.textAlign = "left";
      c.fillText(z + " m", 35, Math.max(32, y - 11));
    }
    for (const x of [17, w - 25]) {
      c.fillStyle = "#f8cf54";
      c.fillRect(x, 0, 8, h);
    }
    c.setLineDash([21, 25]);
    c.lineWidth = 3;
    c.strokeStyle = "#f9f6dc";
    c.beginPath();
    c.moveTo(w / 2, 48);
    c.lineTo(w / 2, h - 18);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#af603b";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(384, 350, 96, 0, 7);
    c.stroke();
  });
}
const thermalMaterials = new Map();
function thermalMaterial(original, stage) {
  const key = original.uuid + stage;
  if (thermalMaterials.has(key)) return thermalMaterials.get(key);
  const ice = stage < 0;
  const material = canvasMap(160, 160, (c, w, h) => {
    c.fillStyle = "#" + original.color.getHexString();
    c.fillRect(0, 0, w, h);
    if (original.map?.image) c.drawImage(original.map.image, 0, 0, w, h);
    c.fillStyle = ice
      ? "rgba(127,210,244,.82)"
      : "rgba(46,26,22," + (0.22 + stage * 0.1) + ")";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = (i * 71) % 160,
        y = (i * 113) % 160;
      c.strokeStyle = ice
        ? "#e9ffffab"
        : "rgba(255,131,39," + stage * 0.1 + ")";
      c.lineWidth = ice ? 1.6 : 1.2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 7, y - 9);
      c.lineTo(x + 4, y - 17);
      c.lineTo(x + 14, y - 28);
      c.moveTo(x + 7, y - 9);
      c.lineTo(x + 18, y - 10);
      c.stroke();
    }
  });
  material.roughness = ice ? 0.23 : 0.92;
  material.metalness = ice ? 0.22 : 0.05;
  material.emissive.setHex(ice ? 0x154755 : 0x6b1800);
  material.emissiveIntensity = ice ? 0.48 : stage * 0.11;
  thermalMaterials.set(key, material);
  return material;
}
function oval(parent, color, x, y, z, rx, ry, rz) {
  const part = mesh(
    parent,
    geo("creature-shell", () => new T.SphereGeometry(1, 14, 10)),
    mat(color),
    x,
    y,
    z,
  );
  part.scale.set(rx, ry, rz);
  return part;
}

function skimmerModel(p, color) {
  const shell = 0x233c57;
  oval(p, shell, 0, 0, 0, 0.27, 0.19, 0.46);
  oval(p, color, 0, 0.09, 0.01, 0.24, 0.17, 0.39);
  oval(p, 0xa5f8ff, 0, 0.045, 0.35, 0.19, 0.09, 0.09);
  p.userData.wings = [-1, 1].map((side) => {
    const hinge = new T.Group();
    hinge.position.set(side * 0.17, 0.06, -0.03);
    p.add(hinge);
    const wing = oval(hinge, color, side * 0.28, 0, -0.09, 0.36, 0.055, 0.19);
    wing.rotation.y = side * 0.3;
    oval(hinge, 0x8fe3ff, side * 0.47, 0.025, -0.18, 0.17, 0.038, 0.105);
    const fin = oval(p, shell, side * 0.16, 0.06, -0.34, 0.09, 0.13, 0.21);
    fin.rotation.z = -side * 0.5;
    return hinge;
  });
  return p;
}

function viperModel(p, color) {
  p.userData.segments = [];
  for (let i = 0; i < 7; i++) {
    const section = new T.Group(),
      taper = 1 - i / 8;
    section.position.z = 0.43 - i * 0.19;
    p.add(section);
    p.userData.segments.push(section);
    oval(
      section,
      i % 2 ? 0x538754 : color,
      0,
      -0.09,
      0,
      0.22 * taper + 0.045,
      0.14 * taper + 0.035,
      0.205,
    );
    if (i % 2 === 0)
      oval(
        section,
        0xf5d96d,
        0,
        0.02 * taper,
        0.015,
        0.12 * taper,
        0.047,
        0.095,
      );
  }
  const head = p.userData.segments[0];
  oval(head, color, 0, 0.06, 0.12, 0.29, 0.185, 0.25);
  for (const side of [-1, 1]) {
    oval(head, 0x2b4338, side * 0.18, 0.15, 0.225, 0.07, 0.065, 0.071);
    oval(head, 0xffdb58, side * 0.19, 0.167, 0.26, 0.039, 0.039, 0.04);
    const tongue = box(
      head,
      0.032,
      0.027,
      0.13,
      0xe56a64,
      side * 0.028,
      0.004,
      0.4,
    );
    tongue.rotation.y = side * 0.32;
  }
  p.userData.armor = [-1, 1].map((side) =>
    oval(head, 0xffed9c, side * 0.065, 0.228, 0.115, 0.043, 0.022, 0.049),
  );
  return p;
}
function partModel(b) {
  const p = new T.Group(),
    s = shapes[b.kind],
    k = b.kind;
  const { ink, steel, cream, yellow, rust, green } = palette;
  if (k === "arrow") {
    box(p, 0.063, 0.063, 0.92, 0xd2a65f);
    mesh(
      p,
      geo("arrow-cap", () => new T.SphereGeometry(0.105, 12, 8)),
      mat(arrowTypes[b.arrowType || "foam"].color),
      0,
      0,
      -0.46,
    );
    for (const angle of [0, Math.PI / 2]) {
      const fin = box(p, 0.25, 0.04, 0.24, 0x399e8c, 0, 0, 0.36);
      fin.rotation.z = angle;
    }
  } else if (k === "runner") {
    const type = runnerTypes[b.variant];
    if (spirits[b.variant]) return spiritModel(b.variant);
    p.scale.setScalar(type.scale);
    if (b.variant === "skimmer") return skimmerModel(p, type.color);
    if (b.variant === "viper") return viperModel(p, type.color);
    const enamel = type.color,
      shell = 0x334849,
      mint = 0x69f7cf;
    box(p, 0.76, 0.49, 0.57, enamel, 0, 0.02, 0);
    box(p, 0.54, 0.32, 0.5, 0xeab65f, 0, 0.47, 0);
    box(p, 0.49, 0.14, 0.07, shell, 0, 0.49, 0.25);
    for (const side of [-1, 1]) {
      box(p, 0.125, 0.055, 0.045, mint, side * 0.13, 0.49, 0.295);
      box(p, 0.17, 0.32, 0.26, shell, side * 0.42, 0.015, 0);
    }
    if (b.variant === "scout") {
      const antenna = box(p, 0.047, 0.24, 0.055, shell, 0.19, 0.7, 0);
      antenna.rotation.z = -0.2;
      box(p, 0.085, 0.085, 0.085, enamel, 0.215, 0.82, 0);
    } else if (b.variant === "bulwark") {
      for (const x of [-0.37, 0.37])
        box(p, 0.29, 0.25, 0.51, enamel, x, 0.24, 0);
      box(p, 0.67, 0.11, 0.55, enamel, 0, 0.62, 0.015);
    }
    // Armor lights sit across the upper chest, tilted toward the yard camera.
    const badge = new T.Group();
    badge.position.set(0, 0.15, 0.32);
    badge.rotation.x = -0.38;
    p.add(badge);
    const count = type.health,
      pitch = 0.155;
    box(badge, count * pitch + 0.065, 0.135, 0.06, shell);
    p.userData.armor = [];
    for (let i = 0; i < count; i++) {
      p.userData.armor.push(
        box(
          badge,
          0.118,
          0.076,
          0.032,
          0xffed9c,
          (i - (count - 1) / 2) * pitch,
          0,
          0.041,
        ),
      );
    }
    const legs = [];
    for (const side of [-1, 1]) {
      const leg = new T.Group();
      p.add(leg);
      leg.position.set(side * 0.22, -0.2, 0);
      box(leg, 0.16, 0.34, 0.17, shell, 0, -0.14, 0);
      box(leg, 0.23, 0.21, 0.22, enamel, 0, -0.38, 0);
      box(leg, 0.27, 0.15, 0.43, shell, 0, -0.53, 0.07);
      legs.push(leg);
    }
    p.userData.legs = legs;
  } else if (k === "ball") {
    mesh(
      p,
      geo("ball", () => new T.SphereGeometry(s.r, 28, 20)),
      ballSkin,
    );
  } else if (k === "crate") box(p, ...s.size, crateSkin);
  else if (k === "barrel") {
    pipe(p, s.r, s.h, green, 0, 0, 0);
    for (const y of [-0.69, -0.35, 0.35, 0.69])
      pipe(p, s.r + 0.022, 0.07, ink, 0, y, 0);
    pipe(p, s.r + 0.009, 0.27, yellow, 0, 0.01, 0);
  } else if (k === "head") {
    mesh(
      p,
      geo("helmet", () => new T.SphereGeometry(s.r, 20, 16)),
      mat(yellow),
    );
    box(p, 0.51, 0.13, 0.2, ink, 0, 0, 0.245);
    box(p, 0.2, 0.04, 0.015, steel, 0.09, 0.025, 0.35);
  } else {
    const color = {
      beam: steel,
      pillar: yellow,
      domino: yellow,
      torso: rust,
      hip: ink,
      arm: rust,
      glove: rust,
      thigh: rust,
      boot: ink,
    }[k];
    const [w, h, d] = s.size;
    box(p, w, h, d, color);
    if (k === "beam") {
      box(p, w, 0.045, d + 0.04, ink, 0, -h * 0.45, 0);
      box(p, w, 0.04, d + 0.04, 0x99b4b9, 0, h * 0.45, 0);
    } else if (k === "domino") {
      for (const y of [-0.39, 0.17, 0.4])
        box(p, w + 0.018, 0.11, 0.12, ink, 0, y, 0);
      box(p, w + 0.008, 0.025, d + 0.012, ink, 0, 0, 0);
    } else if (k === "torso") {
      box(p, w + 0.015, 0.21, d + 0.02, yellow, 0, 0.22, 0);
      box(p, w + 0.02, 0.13, d + 0.02, ink, 0, -0.32, 0);
    } else if (b.group) {
      box(p, w + 0.016, 0.08, d + 0.016, ink, 0, h * 0.29, 0);
    }
  }
  return p;
}
function sanctumFloor(length) {
  return canvasMap(768, length * 64, (c, w, h) => {
    const stones = ["#677983", "#71838a", "#78898c", "#6f8488", "#74868c"];
    c.fillStyle = "#495f69";
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < h / 74; row++)
      for (let col = -1; col < 7; col++) {
        const x = col * 128 + (row % 2) * 64,
          y = row * 74;
        c.fillStyle = stones[Math.abs(row * 11 + col * 7) % stones.length];
        c.fillRect(x + 1, y + 1, 126, 72);
        c.fillStyle = "#d2e1d31c";
        c.fillRect(x + 3, y + 2, 121, 2);
      }
    c.strokeStyle = "#b4d4c5";
    c.lineWidth = 3;
    for (const d of [12, 23]) c.strokeRect(d, d, w - 2 * d, h - 2 * d);
    c.translate(w / 2, h * 0.5);
    for (const r of [69, 81, 101]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.beginPath();
      c.moveTo(0, -99);
      c.lineTo(11, -48);
      c.lineTo(0, -20);
      c.lineTo(-11, -48);
      c.closePath();
      c.stroke();
    }
  });
}
function environment(scene, { length, center, back, rows }, elemental) {
  const { ink, steel, cream, yellow, green } = palette;
  for (const x of [-6.08, 6.08])
    box(scene, 0.16, 0.35, length + 0.3, ink, x, -0.2, center);
  for (const z of [back - 0.08, 8.08])
    box(scene, 12, 0.35, 0.16, ink, 0, -0.2, z);
  const floor = mesh(
    scene,
    new T.PlaneGeometry(12, length, 24, rows - 1),
    elemental ? sanctumFloor(length) : floorMaterial(length),
    0,
    0.003,
    center,
  );
  const fg = floor.geometry,
    indexes = [];
  for (let j = 1; j < rows; j++)
    for (let i = 0; i < 24; i++) {
      const a = j * 25 + i;
      indexes.push(a, a + 1, a - 25, a + 1, a - 24, a - 25);
    }
  fg.setIndex(indexes);
  fg.setAttribute(
    "color",
    new T.Float32BufferAttribute(new Float32Array(25 * rows * 3).fill(1), 3),
  );
  floor.material.vertexColors = true;
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  if (elemental) return floor;
  for (const x of [-6.14, 6.14])
    for (const z of [-10, -5, 0, 5]) {
      box(scene, 0.32, 0.27, 0.76, ink, x, 0.15, z);
      box(scene, 0.34, 0.06, 0.54, 0x9ad9d5, x, 0.3, z);
    }
  for (const x of [-6.13, 6.13]) {
    box(scene, 0.18, 0.23, length + 0.2, steel, x, 0.01, center);
    for (let z = back + 0.3; z < 8; z += 2) {
      box(scene, 0.22, 0.24, 0.84, yellow, x, 0.02, z);
    }
  }
  box(scene, 12.4, 0.35, 0.23, steel, 0, 0.08, back - 0.15);
  // A perimeter fence and hoist frame the playable lane.
  for (let x = -6; x <= 6; x += 2)
    box(scene, 0.1, 1.4, 0.1, ink, x, 0.7, back - 0.28);
  for (const y of [0.35, 0.98, 1.37])
    box(scene, 12.15, 0.055, 0.08, steel, 0, y, back - 0.28);
  for (const x of [-5.95, -4]) {
    box(scene, 0.13, 0.16, 1.22, green, x, 4.68, 1.8);
  }
  box(scene, 0.21, 4.66, 0.24, green, -5.94, 2.33, 1.8);
  box(scene, 2.22, 0.25, 0.36, yellow, -5.02, 4.62, 1.8);
  for (let i = 0; i < 6; i++) {
    const stripe = box(
      scene,
      0.09,
      0.24,
      0.015,
      ink,
      -5.88 + i * 0.33,
      4.62,
      2.0,
    );
    stripe.rotation.z = -0.33;
  }
  const brace = box(scene, 0.1, 1.64, 0.14, green, -5.39, 3.96, 1.8);
  brace.rotation.z = -0.77;
  for (const [w, d, x, z] of [
    [84, 180, -48, -2],
    [84, 180, 48, -2],
    [12, 80, 0, back - 40],
    [12, 80, 0, 48],
  ]) {
    const apron = mesh(
      scene,
      new T.PlaneGeometry(w, d),
      mat(0xbecdc4),
      x,
      -0.41,
      z,
    );
    apron.rotation.x = -Math.PI / 2;
    apron.castShadow = false;
  }
  // Low distant warehouses keep the play surface and silhouettes distinct.
  for (const [x, z, w, h, d] of [
    [-15, -23, 7, 3.1, 4],
    [0, -29, 12, 3.4, 4],
    [14, -25, 8, 4.2, 4],
    [-22, -12, 5, 3, 5],
  ]) {
    box(scene, w, h, d, 0xa5b6ae, x, h / 2 - 0.4, z);
    const facade = z + d * 0.5;
    box(scene, w, 0.19, 0.08, 0x849d95, x, 0.39, facade);
    box(scene, 1.45, 1.6, 0.07, 0x70847e, x + w * 0.29, 0.44, facade + 0.02);
    for (let k = 0; k < 7; k++)
      box(
        scene,
        1.35,
        0.035,
        0.02,
        0x96aaa1,
        x + w * 0.29,
        k * 0.19 - 0.23,
        facade + 0.07,
      );
    pipe(scene, 0.2, 0.76, 0x8c9f97, x - w * 0.3, h + 0.02, z + 0.4);
    box(scene, w + 0.25, 0.19, d + 0.3, 0x99ae9f, x, h - 0.32, z);
    for (let i = 0; i < 4; i++)
      box(
        scene,
        0.56,
        0.67,
        0.03,
        0x8da597,
        x - w * 0.32 + i * w * 0.21,
        h * 0.56,
        z + d * 0.5,
      );
  }
  return floor;
}
// Local -Z follows the nocked arrow, matching the projectile mesh.
class YardBow {
  constructor(scene) {
    const group = (this.group = new T.Group());
    scene.add(group);
    const limbs = (this.limbs = new T.Group());
    group.add(limbs);
    for (const side of [-1, 1]) {
      const curve = new T.CatmullRomCurve3(
        [
          [0, 0, 0],
          [0, 0.34 * side, -0.11],
          [0, 0.71 * side, 0.06],
          [0, 1.04 * side, 0.38],
          [0, 1.14 * side, 0.34],
        ].map((p) => new T.Vector3(...p)),
      );
      mesh(
        limbs,
        new T.TubeGeometry(curve, 20, 0.052, 8, false),
        mat(0xb78242),
      );
      mesh(
        limbs,
        geo("bow-end", () => new T.SphereGeometry(0.067, 10, 8)),
        mat(0xf0bb58),
        0,
        1.14 * side,
        0.34,
      );
    }
    pipe(group, 0.084, 0.41, 0x297c6e, 0, 0, 0);
    for (const y of [-0.19, -0.1, 0, 0.1, 0.19])
      pipe(group, 0.089, 0.025, 0xcda468, 0, y, 0);
    this.arrow = partModel({ kind: "arrow" });
    group.add(this.arrow);
    this.string = new T.Line(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(),
        new T.Vector3(),
        new T.Vector3(),
      ]),
      new T.LineBasicMaterial({ color: 0x484638 }),
    );
    this.string.frustumCulled = false;
    group.add(this.string);
    group.visible = false;
  }
  draw(draw, origin, destination) {
    const group = this.group;
    group.visible = !!draw;
    if (!draw) return;
    group.position.copy(origin);
    // Object3D points its +Z toward lookAt. Reverse it for the arrow's -Z.
    group.lookAt(destination);
    group.rotateY(Math.PI);
    group.rotateZ(-0.22);
    this.arrow.children[1].material = mat(
      arrowTypes[draw.type || "foam"].color,
    );
    const span = 1 - 0.12 * draw.charge,
      pull = 0.35 + 0.55 * draw.charge;
    this.limbs.scale.y = span;
    const pos = this.string.geometry.attributes.position;
    pos.setXYZ(0, 0, -1.14 * span, 0.34);
    pos.setXYZ(1, 0, 0, pull);
    pos.setXYZ(2, 0, 1.14 * span, 0.34);
    pos.needsUpdate = true;
    this.arrow.position.set(0.07, 0, pull - 0.5);
  }
}
export class YardView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    surfaces();
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xd9e8e7);
    this.scene.fog = new T.Fog(0xd9e8e7, 29, 73);
    this.camera = new T.PerspectiveCamera(39, 1, 0.1, 140);
    this.ray = new T.Raycaster();
    this.models = new Map();
    this.scene.add(new T.HemisphereLight(0xe4f5ff, 0x889681, 1.45));
    const sun = new T.DirectionalLight(0xfff2d4, 1.95);
    sun.position.set(-8, 17, 9);
    sun.target.position.set(0, 0, -2);
    this.scene.add(sun, sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -14,
      right: 14,
      top: 16,
      bottom: -16,
      near: 1,
      far: 50,
    });
    sun.shadow.normalBias = 0.025;
    sun.shadow.bias = -0.00025;
    this.layout = longYard;
    this.environments = new Map();
    this.battleDecor = new T.Group();
    this.scene.add(this.battleDecor);
    for (const z of [battleYard.back + 1.1, 6.1]) {
      const color = z < 0 ? 0xff7353 : 0x4feac3;
      for (const x of [-5.1, 5.1]) {
        box(this.battleDecor, 0.4, 1.65, 0.5, 0x354c4a, x, 0.8, z);
        box(this.battleDecor, 0.46, 0.24, 0.56, color, x, 1.55, z);
      }
      for (let i = -8; i <= 8; i++)
        box(this.battleDecor, 0.38, 0.018, 0.1, color, i * 0.57, 0.018, z);
    }
    // The far loading bays frame each incoming lane. Gate lights at the
    // near end show the remaining defense points directly in the playfield.
    const depot = new T.Group();
    this.battleDecor.add(depot);
    this.depot = depot;
    box(depot, 10.8, 2.7, 1.35, 0x455953, 0, 0.98, battleYard.back - 0.98);
    box(depot, 11.15, 0.21, 1.6, 0x32443e, 0, 2.42, battleYard.back - 0.98);
    for (const x of [-3.25, 0, 3.25]) {
      box(depot, 2.48, 1.99, 0.16, 0x283e3d, x, 0.84, battleYard.back - 0.22);
      for (let k = 0; k < 5; k++)
        box(
          depot,
          2.16,
          0.21,
          0.09,
          k % 2 ? 0x5d746a : 0x688074,
          x,
          0.14 + k * 0.34,
          battleYard.back - 0.1,
        );
      box(depot, 1.55, 0.11, 0.13, 0xff9859, x, 2.03, battleYard.back - 0.1);
    }
    this.gateLights = [];
    for (let i = 0; i < 3; i++)
      this.gateLights.push(
        box(
          this.battleDecor,
          0.36,
          0.14,
          0.2,
          0x67e7bb,
          4.55 + i * 0.43,
          0.2,
          6.48,
        ),
      );
    this.burstModels = new Map();
    this.elementView = new ElementView(this.scene);
    this.tornado = new TornadoView(this.scene);
    this.flood = new FloodView(this.scene);
    this.marker = mesh(
      this.scene,
      new T.TorusGeometry(0.38, 0.055, 10, 32),
      new T.MeshBasicMaterial({ color: 0xf4ae21 }),
    );
    this.marker.rotation.x = Math.PI / 2;
    this.marker.castShadow = false;
    this.cable = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
      new T.LineBasicMaterial({ color: 0x3c4c43 }),
    );
    this.scene.add(this.cable);
    this.dots = new T.InstancedMesh(
      new T.SphereGeometry(0.067, 8, 6),
      new T.MeshBasicMaterial({ color: 0xb95427 }),
      21,
    );
    this.dots.frustumCulled = false;
    this.scene.add(this.dots);
    this.landing = mesh(
      this.scene,
      new T.TorusGeometry(0.34, 0.044, 8, 32),
      new T.MeshBasicMaterial({ color: 0xb95427 }),
    );
    this.landing.rotation.x = Math.PI / 2;
    this.landing.castShadow = false;
    this.bow = new YardBow(this.scene);
    this.effects = new PalmEffects(this.scene);
    this.beamOrigin = new T.Vector3();
  }
  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const aspect = w / h;
    const target = new T.Vector3(0, 0.7, aspect < 1.35 ? -1.7 : 0.1);
    target.z += this.layout.center - longYard.center;
    const direction = new T.Vector3(
      this.battleDecor.visible ? 0.18 : aspect < 1.35 ? 0.16 : 0.88,
      aspect < 1.35 ? 0.68 : 0.53,
      1,
    ).normalize();
    this.camera.position.copy(target).addScaledVector(direction, 25);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    // Fit all four yard corners at any aspect ratio with a perspective lens.
    const right = new T.Vector3().setFromMatrixColumn(
        this.camera.matrixWorld,
        0,
      ),
      up = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const tangent = Math.tan((this.camera.fov * Math.PI) / 360);
    let distance = 10;
    for (const x of [-6.2, 6.2])
      for (const z of [this.layout.back - 0.2, 8.2])
        for (const y of [0, 1.5]) {
          const p = new T.Vector3(x, y, z).sub(target);
          distance = Math.max(
            distance,
            p.dot(direction) +
              Math.max(
                Math.abs(p.dot(right)) / (tangent * aspect * 0.94),
                Math.abs(p.dot(up)) / (tangent * 0.93),
              ),
          );
        }
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    // Positive local Z is behind the viewer; the shoulder offset brings the
    // stream into frame from the foreground rather than from the board edge.
    this.beamOrigin
      .set(0.95, -0.88, 0.84)
      .applyMatrix4(this.camera.matrixWorld);
  }
  prepare(s) {
    this.battleDecor.visible = !!s.battle;
    const environmentKey = s.elements ? "sanctum" : s.layout;
    if (this.environmentKey !== environmentKey) {
      this.environmentKey = environmentKey;
      this.depot.visible = !s.elements;
      this.scene.background.setHex(s.elements ? 0xc3cfdd : 0xd9e8e7);
      this.scene.fog.color.copy(this.scene.background);
      if (this.floor) this.floor.parent.visible = false;
      this.layout = s.layout;
      if (!this.environments.has(environmentKey)) {
        const group = new T.Group();
        this.scene.add(group);
        this.environments.set(
          environmentKey,
          environment(group, s.layout, !!s.elements),
        );
      }
      this.floor = this.environments.get(environmentKey);
      this.floor.parent.visible = true;
      this.terrainVersion = -1;
    }
    if (s.battle)
      this.gateLights.forEach(
        (lamp, i) =>
          (lamp.material = mat(i < s.battle.gate ? 0x67e7bb : 0x9d5141)),
      );
    if (
      this.terrainRef !== s.terrain ||
      this.terrainVersion !== s.terrainVersion
    ) {
      this.terrainRef = s.terrain;
      this.terrainVersion = s.terrainVersion;
      const g = this.floor.geometry,
        { position, color } = g.attributes;
      for (let j = 0; j < this.layout.rows; j++)
        for (let i = 0; i <= 24; i++) {
          const h = s.terrain?.[i][this.layout.rows - 1 - j] || 0,
            n = j * 25 + i,
            t = Math.min(1, -h * 1.2);
          position.setZ(n, h);
          color.setXYZ(n, 1 - 0.49 * t, 1 - 0.69 * t, 1 - 0.77 * t);
        }
      position.needsUpdate = color.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      g.computeBoundingBox();
    }
    for (const [b, m] of this.models)
      if (!s.parts.includes(b)) {
        this.scene.remove(m);
        this.models.delete(b);
      }
    for (const b of s.parts) {
      let m = this.models.get(b);
      if (!m) {
        m = partModel(b);
        m.userData.body = b;
        this.scene.add(m);
        this.models.set(b, m);
      }
      const stage = b.frost > 0 ? -1 : Math.ceil(b.heat * 6);
      if (stage !== (m.userData.stage ?? 0)) {
        m.traverse((node) => {
          if (!node.isMesh) return;
          node.userData.baseMaterial ??= node.material;
          node.material = stage
            ? thermalMaterial(node.userData.baseMaterial, stage)
            : node.userData.baseMaterial;
        });
        m.userData.stage = stage;
      }
      m.userData.fins?.forEach(
        (w, i) =>
          (w.rotation.z =
            (i ? 1 : -1) * (0.13 + 0.49 * Math.sin(b.stride * 1.8))),
      );
      m.userData.tendrils?.forEach(
        (w, i) => (w.rotation.z = 0.27 * Math.sin(b.stride * 0.7 + i)),
      );
      if (m.userData.armor)
        m.userData.armor.forEach((light, i) => (light.visible = i < b.health));
      if (m.userData.legs)
        m.userData.legs.forEach(
          (leg, i) =>
            (leg.rotation.x = Math.sin(b.stride + i * Math.PI) * 0.47),
        );
      m.userData.wings?.forEach((wing, i) => {
        wing.rotation.z =
          (i ? 1 : -1) * (0.15 + 0.48 * Math.sin(b.stride * 2.5));
      });
      m.userData.segments?.forEach((segment, i) => {
        const phase = b.stride * 0.8 - i * 0.67;
        segment.position.x = Math.sin(phase) * (0.07 + i * 0.012);
        segment.rotation.y = Math.cos(phase) * 0.24;
      });
      m.position.copy(b.position);
      m.quaternion.copy(b.quaternion);
      if (b.spinLeft) {
        const t = 1 - b.spinLeft / spinTime;
        m.rotateY(2 * Math.PI * t);
        m.rotateX(-0.65 * Math.sin(t * Math.PI));
      }
      m.updateMatrixWorld(true);
    }
  }
  cast(uv) {
    this.ray.setFromCamera({ x: uv.x * 2 - 1, y: 1 - uv.y * 2 }, this.camera);
  }
  pick(uv, ignore = null) {
    this.cast(uv);
    const roots = [...this.models]
      .filter(
        ([b]) => b !== ignore && (!ignore?.group || b.group !== ignore.group),
      )
      .map(([, m]) => m);
    const hit = this.ray.intersectObjects(roots, true)[0];
    if (!hit) return null;
    let obj = hit.object;
    while (!obj.userData.body) obj = obj.parent;
    return { body: obj.userData.body, p: hit.point };
  }
  vertical(uv, z) {
    this.cast(uv);
    const p = new T.Vector3();
    this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -z), p);
    p.x = Math.max(-5.8, Math.min(5.8, p.x));
    p.y = Math.max(0.15, Math.min(8, p.y));
    p.z = z;
    return p;
  }
  plane(uv, y) {
    this.cast(uv);
    const p = new T.Vector3();
    if (
      !this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), p)
    )
      this.ray.ray.at(100, p);
    p.x = Math.max(-5.7, Math.min(5.7, p.x));
    p.z = Math.max(this.layout.back + 0.3, Math.min(7.7, p.z));
    p.y = y;
    return p;
  }
  project(p) {
    const v = new T.Vector3(p.x, p.y, p.z).project(this.camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
  }
  contact(uv) {
    if (!uv) return null;
    const aimed = this.pick(uv);
    const end = aimed ? aimed.p : this.groundPoint(uv);
    const direction = end.clone().sub(this.beamOrigin);
    this.ray.set(this.beamOrigin, direction.clone().normalize());
    this.ray.far = direction.length() + 0.008;
    const hit = this.ray.intersectObjects([...this.models.values()], true)[0];
    this.ray.far = Infinity;
    if (!hit) return { point: end, normal: new T.Vector3(0, 1, 0), body: null };
    let root = hit.object;
    while (!root.userData.body) root = root.parent;
    return {
      point: hit.point,
      normal: hit.face.normal
        .clone()
        .transformDirection(hit.object.matrixWorld),
      body: root.userData.body,
    };
  }
  groundPoint(uv) {
    this.cast(uv);
    return (
      this.ray.intersectObject(this.floor)[0]?.point || this.plane(uv, 0.016)
    );
  }
  bowTarget(uv) {
    return this.pick(uv)?.p || this.groundPoint(uv);
  }
  drawBursts(bursts) {
    for (const [burst, g] of this.burstModels)
      if (!bursts.includes(burst)) {
        this.scene.remove(g);
        g.userData.ring.material.dispose();
        g.userData.flash?.material.dispose();
        this.burstModels.delete(burst);
      }
    for (const b of bursts) {
      let g = this.burstModels.get(b);
      const quake = b.type === "quake";
      if (!g) {
        g = new T.Group();
        this.scene.add(g);
        this.burstModels.set(b, g);
        const ring = mesh(
          g,
          geo("impact-halo", () => new T.TorusGeometry(1, 0.037, 6, 60)),
          new T.MeshBasicMaterial({
            color: quake ? 0xb080ff : 0xffb15c,
            transparent: true,
            depthWrite: false,
          }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.castShadow = false;
        g.userData.ring = ring;
        if (b.type === "blast") {
          const flash = mesh(
            g,
            geo("blast-flash", () => new T.IcosahedronGeometry(1, 1)),
            new T.MeshBasicMaterial({
              color: 0xffd478,
              transparent: true,
              depthWrite: false,
            }),
          );
          flash.castShadow = false;
          g.userData.flash = flash;
        }
        const shards = (g.userData.shards = []);
        for (let i = 0; i < 17; i++) {
          const chip = mesh(
            g,
            geo("impact-chip", () => new T.OctahedronGeometry(0.14)),
            mat(
              quake
                ? i % 2
                  ? 0x8d69ce
                  : 0xcdb6fe
                : i % 2
                  ? 0xff7941
                  : 0xffca5f,
            ),
          );
          chip.castShadow = false;
          shards.push(chip);
        }
        g.position.set(b.x, b.y + 0.09, b.z);
      }
      const t = b.age / 0.65,
        r = b.radius * (1 - (1 - t) ** 2);
      g.userData.ring.scale.setScalar(Math.max(0.05, r));
      g.userData.ring.material.opacity = 1 - t;
      if (g.userData.flash) {
        const flash = g.userData.flash;
        flash.scale.setScalar(b.radius * (0.18 + 0.47 * Math.sin(t * Math.PI)));
        flash.position.y = 0.58 * t;
        flash.material.color.setRGB(
          1,
          0.37 + 0.56 * (1 - t),
          0.1 + 0.5 * (1 - t),
        );
        flash.material.opacity = Math.max(0, 0.95 - 1.25 * t);
      }
      g.userData.shards.forEach((chip, i) => {
        const a = i * 2.4,
          reach = r * (0.48 + (i % 4) * 0.13);
        chip.position.set(
          Math.cos(a) * reach,
          (0.6 + (i % 5) * 0.24) * Math.sin(Math.PI * t),
          Math.sin(a) * reach,
        );
        chip.scale.setScalar(1.3 * (1 - t));
        chip.rotation.x = a + t * 5;
      });
    }
  }
  draw(s, aim, contact = null, dt = 0, draw = null) {
    const aimed = draw && this.pick(draw.uv);
    this.bow.draw(
      draw,
      draw && s.bowOrigin(),
      draw && (aimed?.p || this.groundPoint(draw.uv)),
    );
    this.drawBursts(s.bursts);
    this.flood.draw(s.flood, s.layout);
    this.tornado.draw(s.tornado, s.layout);
    this.elementView.draw(s);
    this.effects.draw(contact, this.beamOrigin, s.laserMode, dt);
    this.prepare(s);
    this.marker.visible = !!s.target && !s.won;
    if (s.target) {
      this.marker.position.copy(s.target.position);
      this.marker.position.y += halfTop(s.target) + 0.21;
    }
    const attachment = s.joints.find((j) => s.anchors.includes(j.bodyA));
    this.cable.visible = !!attachment;
    if (attachment) {
      const pos = this.cable.geometry.attributes.position;
      const a = attachment.bodyA.position;
      pos.setXYZ(0, a.x, 4.5, a.z);
      pos.setXYZ(1, a.x, a.y, a.z);
      pos.needsUpdate = true;
      this.cable.frustumCulled = false;
    }
    this.dots.visible = this.landing.visible = !!aim;
    if (aim) {
      const { from, to, velocity, time } = aim,
        m = new T.Matrix4();
      for (let i = 0; i < 21; i++) {
        const t = ((i + 1) / 22) * time;
        m.makeTranslation(
          from.x + velocity.x * t,
          from.y + velocity.y * t - 4.905 * t * t,
          from.z + velocity.z * t,
        );
        this.dots.setMatrixAt(i, m);
      }
      this.dots.instanceMatrix.needsUpdate = true;
      this.landing.position.copy(to);
      this.landing.position.y += 0.02;
    }
    this.renderer.render(this.scene, this.camera);
    return aimed?.body;
  }
}
function halfTop(b) {
  const s = shapes[b.kind];
  return s.size ? s.size[1] / 2 : s.h ? s.h / 2 : s.r;
}
