import * as T from "./vendor/three.module.min.js";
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
let crateSkin, ballSkin, floorSkin;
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
  floorSkin = canvasMap(768, 1280, (c, w, h) => {
    c.fillStyle = "#d5d7c5";
    c.fillRect(0, 0, w, h);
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
function partModel(b) {
  const p = new T.Group(),
    s = shapes[b.kind],
    k = b.kind;
  const { ink, steel, cream, yellow, rust, green } = palette;
  if (k === "ball") {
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
function environment(scene) {
  const { ink, steel, cream, yellow, green } = palette;
  box(scene, 12.3, 0.35, 20.3, ink, 0, -0.2, -2);
  const floor = mesh(
    scene,
    new T.PlaneGeometry(12, 20),
    floorSkin,
    0,
    0.003,
    -2,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  for (const x of [-6.13, 6.13]) {
    box(scene, 0.18, 0.23, 20.2, steel, x, 0.01, -2);
    for (let z = -11.7; z < 8; z += 2) {
      box(scene, 0.22, 0.24, 0.84, yellow, x, 0.02, z);
    }
  }
  box(scene, 12.4, 0.35, 0.23, steel, 0, 0.08, -12.15);
  // A perimeter fence and hoist frame the playable lane.
  for (let x = -6; x <= 6; x += 2)
    box(scene, 0.1, 1.4, 0.1, ink, x, 0.7, -12.28);
  for (const y of [0.35, 0.98, 1.37])
    box(scene, 12.15, 0.055, 0.08, steel, 0, y, -12.28);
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
  const apron = mesh(
    scene,
    new T.PlaneGeometry(180, 180),
    mat(0xdadfcf),
    0,
    -0.41,
    -2,
  );
  apron.rotation.x = -Math.PI / 2;
  apron.castShadow = false;
  // Low distant warehouses keep the play surface and silhouettes distinct.
  for (const [x, z, w, h, d] of [
    [-15, -23, 7, 3.1, 4],
    [0, -29, 12, 3.4, 4],
    [14, -25, 8, 4.2, 4],
    [-22, -12, 5, 3, 5],
  ]) {
    box(scene, w, h, d, 0xb7c4b4, x, h / 2 - 0.4, z);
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
    this.scene.background = new T.Color(0xdde4d5);
    this.scene.fog = new T.Fog(0xdde4d5, 27, 72);
    this.camera = new T.PerspectiveCamera(39, 1, 0.1, 140);
    this.ray = new T.Raycaster();
    this.models = new Map();
    this.scene.add(new T.HemisphereLight(0xfff6df, 0x94a48f, 1.45));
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
    environment(this.scene);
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
    this.palmLaser = new T.Group();
    const glow = document.createElement("canvas");
    glow.width = glow.height = 96;
    const c = glow.getContext("2d"),
      grad = c.createRadialGradient(48, 48, 0, 48, 48, 47);
    for (const [r, col] of [
      [0, "#ffffff"],
      [0.09, "#fffbdf"],
      [0.18, "#ff5545"],
      [0.38, "#ff3025db"],
      [0.66, "#ff251934"],
      [1, "#ff251900"],
    ])
      grad.addColorStop(r, col);
    c.fillStyle = grad;
    c.fillRect(0, 0, 96, 96);
    const texture = new T.CanvasTexture(glow);
    texture.colorSpace = T.SRGBColorSpace;
    const spot = new T.Mesh(
      new T.PlaneGeometry(1.18, 1.18),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    spot.rotation.x = -Math.PI / 2;
    this.laserRay = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
      new T.LineBasicMaterial({
        color: 0xff3428,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.laserRay.frustumCulled = false;
    this.palmLaser.add(spot, this.laserRay);
    this.palmLaser.visible = false;
    this.scene.add(this.palmLaser);
  }
  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const aspect = w / h;
    const target = new T.Vector3(0, 0.7, aspect < 1.35 ? -1.7 : 0.1);
    const direction = new T.Vector3(
      aspect < 1.35 ? 0.16 : 0.88,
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
      for (const z of [-12.2, 8.2])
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
  }
  prepare(s) {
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
      m.position.copy(b.position);
      m.quaternion.copy(b.quaternion);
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
    p.z = Math.max(-11.7, Math.min(7.7, p.z));
    p.y = y;
    return p;
  }
  project(p) {
    const v = new T.Vector3(p.x, p.y, p.z).project(this.camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
  }
  draw(s, aim, laser = null) {
    this.palmLaser.visible = Boolean(laser);
    if (laser) {
      const floor = this.plane(laser, 0.025);
      this.palmLaser.position.copy(floor);
      const line = this.laserRay.geometry.attributes.position;
      line.setXYZ(0, -floor.x * 0.55, 1.7, 8.2 - floor.z);
      line.needsUpdate = true;
    }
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
  }
}
function halfTop(b) {
  const s = shapes[b.kind];
  return s.size ? s.size[1] / 2 : s.h ? s.h / 2 : s.r;
}
