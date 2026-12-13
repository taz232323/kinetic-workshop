import * as T from "./vendor/three.module.min.js";
import { flamePosition, spirits, spells } from "./elements.js";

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
      for (let j = 0; j < 3; j++) {
        const stripe = gleam(
          wing,
          "shard",
          moth ? 0xffdc69 : 0xe4ffd9,
          [side * (0.27 + j * 0.15), 0.13, -0.07 + j * 0.055],
          [0.05, 0.018, moth ? 0.11 : 0.145],
        );
        stripe.rotation.y = side * 0.5;
      }
      if (!moth) {
        const streamer = part(
          wing,
          "shard",
          0x41a88b,
          [side * 0.41, 0.045, -0.49],
          [0.075, 0.025, 0.42],
        );
        streamer.rotation.y = -side * 0.27;
      }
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
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      gleam(
        p,
        "pearl",
        0x9affed,
        [0.53 * Math.cos(a), 0.11, 0.5 * Math.sin(a)],
        [0.057, 0.078, 0.057],
      );
    }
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
      gleam(
        p,
        "shard",
        0xe6abff,
        [side * 0.43, 0.1, -0.12],
        [0.11, 0.24, 0.26],
      ).rotation.z = -side * 0.35;
      part(
        p,
        "shard",
        0xbe97de,
        [side * 0.35, 1.05, 0.33],
        [0.055, 0.24, 0.07],
      ).rotation.z = -side * 0.67;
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

const lights = new Map();
function luminous(color) {
  if (!lights.has(color)) lights.set(color, new T.MeshBasicMaterial({ color }));
  return lights.get(color);
}
function gleam(group, form, color, pos, size) {
  const m = new T.Mesh(forms[form], luminous(color));
  m.position.set(...pos);
  m.scale.set(...size);
  group.add(m);
  return m;
}
let haloTexture;
const halos = new Map();
function halo(group, color, size) {
  if (!haloTexture) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d"),
      grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [r, a] of [
      [0, 0.95],
      [0.2, 0.8],
      [0.48, 0.31],
      [1, 0],
    ])
      grad.addColorStop(r, "rgba(255,255,255," + a + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    haloTexture = new T.CanvasTexture(c);
  }
  if (!halos.has(color))
    halos.set(
      color,
      new T.SpriteMaterial({
        color,
        map: haloTexture,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
  const sprite = new T.Sprite(halos.get(color));
  sprite.scale.set(size, size, 1);
  group.add(sprite);
  return sprite;
}
// One instanced draw for the fragments of a single impact. Motion depends on
// simulation age, so particles also pause and resume with the spell.
const particlePose = new T.Object3D();
function fragments(group, form, palette, count) {
  const m = new T.InstancedMesh(forms[form], luminous(0xffffff), count);
  for (let i = 0; i < count; i++)
    m.setColorAt(i, new T.Color(palette[i % palette.length]));
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.userData.fragments = m;
  group.add(m);
}
function scatter(group, t, range, lift, size) {
  const m = group.userData.fragments;
  for (let i = 0; i < m.count; i++) {
    const a = i * 2.39996,
      r = range * (0.33 + 0.67 * ((i * 0.61803) % 1)) * Math.sqrt(t);
    const height =
      Math.sin(t * Math.PI) * lift * (0.4 + 0.6 * ((i * 0.4142) % 1));
    particlePose.position.set(r * Math.cos(a), height + 0.07, r * Math.sin(a));
    particlePose.rotation.set(a + t * 6, a * 0.6 + t * 5, t * 7);
    const k =
      size *
        (0.55 + (0.45 * (i % 4)) / 3) *
        Math.sin(Math.PI * Math.min(1, t * 1.7)) +
      size * 0.25 * (1 - t);
    particlePose.scale.set(k, k * 1.8, k);
    particlePose.updateMatrix();
    m.setMatrixAt(i, particlePose.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
}
function gustRibbon(phase) {
  const verts = [],
    indices = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      a = phase + t * 6.8,
      waist = Math.sin(t * Math.PI);
    for (const edge of [-1, 1])
      verts.push(
        -2.65 + 5.3 * t,
        0.82 + 0.65 * Math.sin(a) + edge * 0.12 * waist,
        Math.cos(a) * 0.73,
      );
    if (i) {
      const n = 2 * i;
      indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  return geo;
}
const ribbons = [gustRibbon(0), gustRibbon(Math.PI)];
const windSheen = new T.MeshBasicMaterial({
  color: 0xb4ffdf,
  transparent: true,
  opacity: 0.82,
  depthWrite: false,
  side: T.DoubleSide,
});
const pearlSkin = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec3 N; varying vec3 V; varying vec3 P;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-p.xyz;P=position;gl_Position=projectionMatrix*p;}`,
  fragmentShader: `varying vec3 N; varying vec3 V; varying vec3 P;
    void main(){float rim=pow(1.-max(0.,dot(normalize(N),normalize(V))),1.6);
    float band=smoothstep(.91,1.,sin(P.y*19.+P.x*4.+sin(P.z*8.)));
    vec3 c=mix(vec3(.05,.46,.66),mix(vec3(.31,.97,1.),vec3(.79,.68,1.),P.y*.5+.5),rim);
    gl_FragColor=vec4(c,.11+.67*rim+.09*band);}`,
});
function effectModel(type) {
  const g = new T.Group();
  if (type === "fire") {
    gleam(g, "pearl", 0xffefae, [0, 0, 0], [0.37, 0.37, 0.48]);
    halo(g, 0xff7c27, 2.4);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        z = 0.15 + i * 0.19;
      gleam(
        g,
        "shard",
        i % 2 ? 0xffa222 : 0xf45426,
        [0.21 * Math.cos(a), 0.21 * Math.sin(a), z],
        [0.16, 0.16, 0.4 + 0.08 * i],
      );
    }
  } else if (type === "earth") {
    const teeth = new T.Group();
    g.add(teeth);
    g.userData.teeth = teeth;
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        r = i ? 1 + (i % 3) * 0.56 : 0;
      const spike = part(
        teeth,
        "shard",
        i % 2 ? 0x826342 : 0xa68a5f,
        [r * Math.sin(a), 0.45, r * Math.cos(a)],
        [0.48, 1.42 + (i % 3) * 0.33, 0.53],
      );
      spike.rotation.z = 0.29 * Math.sin(a);
      gleam(
        teeth,
        "shard",
        0xffc653,
        [spike.position.x + 0.13, 1.02, spike.position.z],
        [0.105, 0.85, 0.16],
      ).rotation.z = spike.rotation.z;
      const crack = gleam(
        g,
        "shard",
        0xffbc4e,
        [1.48 * Math.sin(a), 0.035, 1.48 * Math.cos(a)],
        [0.085, 0.026, 1.47],
      );
      crack.rotation.y = a;
    }
    fragments(g, "stone", [0xc8a378, 0x907355, 0xffce65], 24);
  } else if (type === "wind") {
    for (let j = 0; j < 3; j++) {
      const coil = new T.Group();
      coil.position.set((j - 1) * 0.43, 0.15 + j * 0.18, (j - 1) * 1.35);
      g.add(coil);
      for (const r of ribbons) coil.add(new T.Mesh(r, windSheen));
      gleam(
        coil,
        "spike",
        0xecffde,
        [2.45, 0.83, 0],
        [0.26, 0.57, 0.22],
      ).rotation.z = -Math.PI / 2;
    }
  } else if (type === "bubble") {
    g.add(new T.Mesh(forms.pearl, pearlSkin));
    for (let i = 0; i < 3; i++)
      gleam(
        g,
        "pearl",
        0xf1ffff,
        [-0.38 + i * 0.075, 0.56 + i * 0.082, 0.68 - i * 0.07],
        [0.085 - i * 0.02, 0.045, 0.045],
      );
    hoop(g, 0x94f7f0, 0, -0.4, 0, 0.93);
  } else {
    const fire = type === "flare",
      color = fire ? 0xffa039 : 0x70e8f4;
    const ring = hoop(g, color, 0, 0.07, 0, 1);
    ring.material = luminous(color);
    g.userData.ripple = ring;
    fragments(
      g,
      fire ? "shard" : "pearl",
      fire ? [0xfff1ac, 0xffac35, 0xfc602c] : [0x78eafa, 0xc4fbff, 0xb6b1fc],
      fire ? 32 : 24,
    );
    g.userData.glow = halo(g, color, 1);
    if (fire)
      g.userData.core = gleam(g, "stone", 0xffdf85, [0, 0, 0], [1, 1, 1]);
  }
  return g;
}
const hitMaterials = new Map();
function damageNumber(e) {
  const key = e.element + e.amount;
  if (!hitMaterials.has(key)) {
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.font = "bold 44px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#263b40";
    ctx.strokeText("−" + e.amount, 48, 31);
    ctx.fillStyle = {
      fire: "#ffe29e",
      earth: "#ffcf8b",
      water: "#b4fbff",
      wind: "#c8ffe0",
    }[e.element];
    ctx.fillText("−" + e.amount, 48, 31);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    hitMaterials.set(
      key,
      new T.SpriteMaterial({
        map: texture,
        depthTest: false,
        depthWrite: false,
      }),
    );
  }
  const s = new T.Sprite(hitMaterials.get(key));
  s.renderOrder = 8;
  return s;
}
function releaseEffect(scene, m) {
  scene.remove(m);
  m.userData.fragments?.dispose();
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
      if (m) releaseEffect(this.scene, m);
      m = type === "hit" ? damageNumber(key) : effectModel(type);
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
      if (e.type === "hit") {
        m.position.y += 0.4 + 1.05 * t;
        const k = (1 + 0.18 * Math.sin(t * Math.PI)) * Math.min(1, (1 - t) * 5);
        m.scale.set(1.4 * k, 0.93 * k, 1);
      } else if (e.type === "fire") {
        const p = flamePosition(e, e.age);
        m.position.set(p.x, p.y, p.z);
        m.rotation.y = Math.atan2(1.65 - e.x, 7.1 - e.z);
        m.rotation.z = e.age * 9;
      } else if (e.type === "earth") {
        m.position.y = 0;
        const rise = Math.max(
          0,
          (e.age - spells.earth.delay) / (e.duration - spells.earth.delay),
        );
        m.userData.teeth.scale.y = Math.max(
          0.015,
          Math.min(1, rise * 13, (1 - rise) * 3),
        );
        scatter(m, rise, spells.earth.radius, 2.8, 0.16);
      } else if (e.type === "wind") {
        m.position.y = 0.15;
        m.position.x += e.direction * (t - 0.5) * 6.4;
        m.rotation.y = e.direction === 1 ? 0 : Math.PI;
        m.scale.set(
          1.05,
          0.25 + 0.9 * Math.sin(t * Math.PI),
          0.85 + 0.3 * Math.sin(t * Math.PI),
        );
      } else {
        const fire = e.type === "flare",
          cast = e.type === "water";
        if (cast) m.position.y = 0.09;
        const radius = fire
          ? spells.fire.radius
          : cast
            ? spells.water.radius
            : 1.4;
        const ring = m.userData.ripple;
        ring.scale.setScalar(0.16 + radius * (1 - (1 - t) ** 2));
        ring.scale.z *= Math.max(0.13, 1 - t);
        scatter(m, t, radius, fire ? 2.3 : 1.75, fire ? 0.115 : 0.1);
        const glow = (fire ? 4 : 3) * Math.max(0.01, 1 - t);
        m.userData.glow.scale.set(glow, glow, 1);
        if (fire) m.userData.core.scale.setScalar(0.015 + 1.14 * (1 - t) ** 2);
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
        releaseEffect(this.scene, m);
        this.models.delete(k);
      }
  }
}
