import { Tornado } from "./tornado.js";
import { Flood } from "./flood.js";
import { CraterRecovery, liftFrozen } from "./crater-recovery.js";
import { arrowTypes, ageBursts, craterDepth } from "./arrow-types.js";
import { expose } from "./thermal.js";
const { Engine, Bodies, Body, Composite, Constraint, Query, Vector, Events } =
  Matter;
export const floorY = 320;
export const catalog = {
  dummy: { name: "Dummy" },
  crate: { name: "Crate", w: 44, h: 44 },
  beam: { name: "Beam", w: 135, h: 16 },
  ball: { name: "Ball", r: 23 },
  barrel: { name: "Drum", w: 37, h: 49 },
  domino: { name: "Domino", w: 9, h: 64 },
};
export const scenes = {
  wreck: {
    title: "Wreck Room",
    menu: "Tower yard",
    goal: "Drop the roof",
    setup(s) {
      const x = s.width * 0.7;
      s.dummy(s.width * 0.25, 147, true);
      s.part("ball", s.width * 0.43, floorY - 23);
      let y = floorY;
      for (let i = 0; i < 3; i++) {
        for (const dx of [-55, 55])
          s.piece("pillar", x + dx, y - 26, { w: 21, h: 52 });
        y -= 52;
        s.piece(
          "beam",
          x,
          y - 8,
          { w: 151, h: 16 },
          { target: i === 2 ? "roof" : null },
        );
        y -= 16;
      }
      s.part("crate", x - 27, y - 22);
      s.part("crate", x + 21, y - 22);
      s.part("crate", s.width * 0.91, floorY - 22);
    },
  },
  domino: {
    title: "Chain Reaction",
    menu: "Domino run",
    goal: "Tip every domino",
    setup(s) {
      s.dummy(s.width * 0.15, 146, true);
      const start = s.width * 0.32,
        dx = Math.min(33, s.width * 0.056);
      for (let i = 0; i < 10; i++)
        s.piece(
          "domino",
          start + i * dx,
          floorY - 32,
          { w: 9, h: 64 },
          { target: "domino", shade: i % 3 },
        );
      s.part("ball", s.width * 0.22, floorY - 23);
    },
  },
  moon: {
    title: "Moon Bounce",
    menu: "Low-gravity yard",
    goal: "Bounce a ball to the moon line",
    gravity: 0.25,
    setup(s) {
      s.dummy(s.width * 0.21, 145, true);
      s.part("ball", s.width * 0.41, floorY - 23);
      for (let i = 0; i < 3; i++)
        s.part("crate", s.width * 0.7 + i * 45, floorY - 22);
      for (let i = 0; i < 2; i++)
        s.part("crate", s.width * 0.7 + 22 + i * 45, floorY - 66);
      s.part("barrel", s.width * 0.7 + 45, floorY - 112);
    },
  },
  empty: {
    title: "Open Workshop",
    menu: "Empty workshop",
    goal: "Free build",
    setup() {},
  },
};
export class Sandbox {
  constructor(width, feedback) {
    this.engine = Engine.create({
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 5,
    });
    this.width = width;
    this.feedback = feedback;
    this.cooldown = 0;
    Events.on(this.engine, "beforeUpdate", () => {
      for (const joint of Composite.allConstraints(this.engine.world)) {
        if (!joint.swing || (joint.bodyA.isStatic && joint.bodyB.isStatic))
          continue;
        const a = joint.bodyA,
          b = joint.bodyB;
        const delta = b.angle - a.angle - joint.rest;
        const rel = Math.atan2(Math.sin(delta), Math.cos(delta)),
          beyond = rel - Math.max(-joint.swing, Math.min(joint.swing, rel));
        if (Math.abs(beyond) < 0.001) continue;
        const correction = Math.max(
            -0.19,
            Math.min(
              0.19,
              beyond * 0.23 + (b.angularVelocity - a.angularVelocity) * 0.2,
            ),
          ),
          share = a.inverseInertia / (a.inverseInertia + b.inverseInertia);
        Body.setAngularVelocity(a, a.angularVelocity + correction * share);
        Body.setAngularVelocity(
          b,
          b.angularVelocity - correction * (1 - share),
        );
      }
    });
    Events.on(this.engine, "collisionStart", (e) => {
      for (const { bodyA: a, bodyB: b } of e.pairs) {
        for (const part of [a, b]) {
          if (
            part.airborne &&
            part.plugin.art?.arrowType &&
            part.plugin.art.arrowType !== "foam"
          )
            this.shotHits.add(part);
          part.airborne = false;
        }
        const speed = Vector.magnitude(
          Vector.sub(Body.getVelocity(a), Body.getVelocity(b)),
        );
        const target = this.marked;
        if (
          target &&
          !this.won &&
          this.armed &&
          (a === target || b === target)
        ) {
          const other = a === target ? b : a;
          if (
            !other.isStatic &&
            other !== this.drag?.bodyB &&
            target !== this.drag?.bodyB &&
            (!target.plugin.art.group ||
              other.plugin.art.group !== target.plugin.art.group) &&
            speed > 3
          ) {
            this.won = true;
            this.feedback("win", target.position, 1);
          }
        }
        if (speed > 4.5) {
          const hit = a.isStatic ? b : a;
          this.feedback("impact", hit.position, speed);
        }
      }
    });
  }
  get bodies() {
    return Composite.allBodies(this.engine.world).filter((b) => b.plugin.art);
  }
  clear() {
    this.release();
    Composite.clear(this.engine.world, false);
    Engine.clear(this.engine);
    this.gantry = null;
    this.tether = null;
    this.marked = null;
    this.laserMode = "freeze";
    this.arrowType = "foam";
    this.bursts = [];
    this.tornado = new Tornado();
    this.flood = new Flood();
    this.shotHits = new Set();
    this.profile = null;
    this.recovery = new CraterRecovery();
    this.won = false;
    this.armed = false;
    this.tipped = new Set();
    this.cooldown = 0;
    const walls = [
      Bodies.rectangle(this.width / 2, floorY + 35, this.width + 200, 70),
      Bodies.rectangle(-30, -180, 60, 1100),
      Bodies.rectangle(this.width + 30, -180, 60, 1100),
      Bodies.rectangle(this.width / 2, -380, this.width + 80, 50),
    ];
    for (const b of walls) {
      Body.setStatic(b, true);
      b.friction = 0.85;
    }
    Composite.add(this.engine.world, walls);
    this.flatFloor = walls[0];
    this.floorBodies = [this.flatFloor];
  }
  reset(key) {
    this.clear();
    this.key = key;
    this.engine.gravity.y = scenes[key].gravity || 1;
    scenes[key].setup(this);
  }
  piece(kind, x, y, size, extra = {}) {
    const art = { kind, ...size, ...extra };
    const opts = {
      label: kind,
      friction: kind === "domino" ? 0.38 : 0.65,
      frictionStatic: 1.1,
      frictionAir: 0.006,
      restitution: kind === "ball" ? 0.79 : 0.07,
      density: kind === "beam" ? 0.0017 : 0.0013,
      plugin: { art },
    };
    if (extra.group) opts.collisionFilter = { group: extra.group };
    const b = size.r
      ? Bodies.circle(x, y, size.r, opts, 40)
      : Bodies.rectangle(x, y, size.w, size.h, {
          ...opts,
          chamfer: {
            radius:
              kind === "limb" ? size.w * 0.42 : Math.min(3, size.w * 0.12),
          },
        });
    b.frost = b.heat = 0;
    if (kind === "domino") Body.setInertia(b, b.inertia * 0.25);
    Composite.add(this.engine.world, b);
    return b;
  }
  part(kind, x, y) {
    if (kind === "dummy") return this.dummy(x, y);
    const { w, h, r } = catalog[kind];
    return this.piece(kind, x, y, r ? { r } : { w, h });
  }
  link(a, b, pointA, pointB, opts = {}) {
    const c = Constraint.create({
      bodyA: a,
      bodyB: b,
      pointA,
      pointB,
      length: 0,
      stiffness: 0.86,
      damping: 0.12,
      ...opts,
    });
    if (
      a &&
      b &&
      a.plugin.art.group &&
      a.plugin.art.group === b.plugin.art.group
    ) {
      c.rest = b.angle - a.angle;
      c.swing = { head: 0.58, hip: 0.48 }[b.label] || 1.85;
    }
    Composite.add(this.engine.world, c);
    return c;
  }
  dummy(x, y, hanging = false) {
    const group = Body.nextGroup(true);
    const piece = (k, dx, dy, size, extra) =>
      this.piece(k, x + dx, y + dy, size, { group, ...extra });
    const torso = piece("torso", 0, 0, { w: 37, h: 51 }),
      hip = piece("hip", 0, 34, { w: 34, h: 20 }),
      head = piece("head", 0, -49, { r: 19 });
    this.link(torso, head, { x: 0, y: -22 }, { x: 0, y: 16 });
    this.link(torso, hip, { x: 0, y: 22 }, { x: 0, y: -9 });
    for (const side of [-1, 1]) {
      const limb = (ax, ay, bx, by, w, type) => {
        const h = Math.hypot(bx - ax, by - ay),
          b = piece(
            "limb",
            (ax + bx) / 2,
            (ay + by) / 2,
            { w, h: h + 6 },
            { type, side },
          );
        Body.setAngle(b, Math.atan2(ay - by, ax - bx) + Math.PI / 2);
        return b;
      };
      const chain = (root, anchor, points, widths, types) => {
        let parent = root,
          pin = anchor;
        for (let i = 0; i < widths.length; i++) {
          const [a, b] = points.slice(i, i + 2);
          const child = limb(...a, ...b, widths[i], types[i]);
          const half = (child.plugin.art.h - 6) / 2;
          const off = (cy) => Vector.rotate({ x: 0, y: cy }, child.angle);
          this.link(parent, child, pin, off(-half));
          parent = child;
          pin = off(half);
        }
      };
      chain(
        torso,
        { x: side * 16, y: -15 },
        [
          [side * 16, -15],
          [side * 33, 6],
          [side * 50, 17],
        ],
        [13, 12],
        ["arm", "glove"],
      );
      chain(
        hip,
        { x: side * 10, y: 7 },
        [
          [side * 10, 41],
          [side * 19, 68],
          [side * 26, 96],
        ],
        [17, 15],
        ["thigh", "boot"],
      );
    }
    if (hanging) {
      this.gantry = { x, y: 48 };
      this.tether = this.link(
        null,
        torso,
        { x, y: 48 },
        { x: 0, y: -22 },
        { length: y - 70, stiffness: 0.92, label: "hoist" },
      );
    }
    return torso;
  }
  hit(p) {
    return Query.point(this.bodies, p).at(-1);
  }
  grabTarget(p, radius = 0) {
    const exact = this.hit(p);
    if (exact) return { body: exact, point: p };
    if (radius <= 0) return null;
    let best = radius * radius,
      match = null;
    for (const b of this.bodies) {
      const { min, max } = b.bounds;
      if (
        p.x < min.x - radius ||
        p.x > max.x + radius ||
        p.y < min.y - radius ||
        p.y > max.y + radius
      )
        continue;
      const vertices = b.vertices;
      for (let i = 0; i < vertices.length; i++) {
        const a = vertices[i],
          end = vertices[(i + 1) % vertices.length];
        const dx = end.x - a.x,
          dy = end.y - a.y;
        const u = Math.max(
          0,
          Math.min(
            1,
            ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
          ),
        );
        const x = a.x + dx * u,
          y = a.y + dy * u,
          d = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d < best) {
          best = d;
          match = { body: b, point: { x, y } };
        }
      }
    }
    return match;
  }
  grab(p, radius = 0) {
    const target = this.grabTarget(p, radius);
    if (!target) return false;
    const b = target.body;
    this.release();
    b.airborne = false;
    if (b.frost) for (const part of this.related(b)) this.setFrost(part, 0);
    this.armed = true;
    if (
      b.plugin.art.group &&
      this.tether &&
      this.tether.bodyB.plugin.art.group === b.plugin.art.group
    ) {
      Composite.remove(this.engine.world, this.tether);
      this.tether = null;
    }
    this.drag = this.link(
      null,
      b,
      { ...p },
      Vector.sub(target.point, b.position),
      {
        stiffness: 0.21,
        damping: 0.28,
        label: "grab",
      },
    );
    return true;
  }
  move(p) {
    if (this.drag) this.drag.pointA = { ...p };
  }
  release() {
    if (this.drag) {
      Composite.remove(this.engine.world, this.drag);
      this.drag = null;
    }
  }
  flick(a, b, dt, now) {
    if (this.drag || now < this.cooldown || dt < 1 || dt > 110) return;
    const delta = Vector.sub(b, a),
      distance = Vector.magnitude(delta),
      speed = distance / dt;
    if (speed < 0.47 || distance < 3) return;
    const steps = Math.min(90, Math.ceil(distance / 4));
    for (let i = 1; i <= steps; i++) {
      const p = Vector.add(a, Vector.mult(delta, i / steps)),
        obj = this.hit(p);
      if (!obj || obj.isStatic) continue;
      const v = Vector.mult(Vector.normalise(delta), Math.min(21, speed * 9));
      Body.setVelocity(obj, Vector.add(Vector.mult(obj.velocity, 0.45), v));
      Body.setAngularVelocity(
        obj,
        Math.max(
          -0.34,
          Math.min(
            0.34,
            (Vector.cross(Vector.sub(p, obj.position), v) * obj.mass * 0.45) /
              obj.inertia,
          ),
        ),
      );
      this.cooldown = now + 200;
      this.armed = true;
      this.feedback("flick", p, speed);
      return true;
    }
  }
  related(b) {
    const g = b.plugin.art.group;
    return g ? this.bodies.filter((p) => p.plugin.art.group === g) : [b];
  }
  remove(b) {
    const removed = new Set(this.related(b));
    for (const c of Composite.allConstraints(this.engine.world)) {
      if (removed.has(c.bodyA) || removed.has(c.bodyB)) {
        Composite.remove(this.engine.world, c);
        if (this.tether === c) this.tether = null;
        if (this.drag === c) this.drag = null;
      }
    }
    for (const part of removed) {
      if (part === this.marked) this.marked = null;
      this.tipped.delete(part.id);
      Composite.remove(this.engine.world, part);
    }
  }
  setFrost(b, remaining) {
    if (b.isStatic !== remaining > 0) {
      Body.setVelocity(b, { x: 0, y: 0 });
      Body.setAngularVelocity(b, 0);
      Body.setStatic(b, remaining > 0);
    }
    b.frost = remaining;
  }
  bowOrigin() {
    return { x: this.width * 0.085, y: floorY - 78 };
  }
  surfaceY(x) {
    const i = Math.max(
      0,
      Math.min((this.profile?.length || 1) - 1, Math.floor(x / 10)),
    );
    return floorY + (this.profile?.[i] || 0);
  }
  rebuildFloor() {
    for (const b of this.floorBodies) Composite.remove(this.engine.world, b);
    if (!this.profile) {
      Composite.add(this.engine.world, this.flatFloor);
      this.floorBodies = [this.flatFloor];
      return;
    }
    this.floorBodies = [];
    for (let i = 0; i < this.profile.length; ) {
      const depth = this.profile[i];
      let j = i + 1;
      while (j < this.profile.length && this.profile[j] === depth) j++;
      const w = (j - i) * 10;
      this.floorBodies.push(
        Bodies.rectangle(i * 10 + w / 2, floorY + depth + 55, w, 110, {
          isStatic: true,
          friction: 0.85,
        }),
      );
      i = j;
    }
    Composite.add(this.engine.world, this.floorBodies);
  }
  resolveShot(b) {
    const type = b.plugin.art.arrowType,
      quake = type === "quake",
      p = { ...b.position },
      radius = quake ? 160 : 115;
    this.remove(b);
    if (quake) {
      this.profile ||= Array(Math.ceil(this.width / 10)).fill(0);
      this.profile.forEach((depth, i) => {
        const cut = Math.round(craterDepth(Math.abs(i * 10 + 5 - p.x), 77, 35));
        if (cut > 0) {
          this.profile[i] = Math.min(48, depth + cut);
          this.recovery.disturb(i, this.profile[i]);
        }
      });
      this.rebuildFloor();
    }
    this.bursts.push({ type, ...p, radius, age: 0 });
    for (const part of this.bodies) {
      const d = Vector.sub(part.position, p),
        r = Vector.magnitude(d);
      if (r >= radius || part.isStatic) continue;
      const power = (1 - r / radius) * (quake ? 12 : 16);
      Body.setVelocity(part, {
        x: part.velocity.x + (power * d.x) / Math.max(1, r),
        y: part.velocity.y + power * Math.min(-0.5, d.y / Math.max(1, r)),
      });
    }
  }
  shootArrow(to, charge, type = this.arrowType) {
    if (!Object.hasOwn(arrowTypes, type) || (type !== "foam" && charge < 1))
      return false;
    const arrows = this.bodies.filter((b) => b.label === "arrow");
    if (arrows.length >= 16) this.remove(arrows[0]);
    if (this.bodies.length >= 220) return false;
    const from = this.bowOrigin();
    const delta = Vector.sub(to, from);
    const frames = Math.max(4, Vector.magnitude(delta) / (15 + 14 * charge));
    const v = {
      x: delta.x / frames,
      y:
        delta.y / frames -
        0.5 *
          this.engine.gravity.y *
          this.engine.gravity.scale *
          (1000 / 60) ** 2 *
          frames,
    };
    const b = this.piece(
      "arrow",
      from.x,
      from.y,
      { w: 39, h: 7 },
      { arrowType: type },
    );
    b.frictionAir = 0;
    b.airborne = true;
    Body.setAngle(b, Math.atan2(v.y, v.x));
    Body.setVelocity(b, v);
    this.armed = true;
    return true;
  }
  step(hit = null) {
    if (
      this.recovery.advance((i, depth) => {
        this.profile[i] = depth;
      })
    ) {
      if (!this.recovery.cells.size) this.profile = null;
      this.rebuildFloor();
      liftFrozen(
        this.bodies,
        (b) => b.plugin.art.group,
        (b) => b.bounds.max.y - this.surfaceY(b.position.x),
        (b, dy) => Body.translate(b, { x: 0, y: -dy }),
      );
    }
    let spent;
    const group = hit?.plugin.art.group;
    for (const b of this.bodies) {
      const lit =
        !this.drag && (b === hit || (group && b.plugin.art.group === group));
      if (lit) this.armed = true;
      if (expose(b, lit ? this.laserMode : null, this.setFrost)) spent = b;
      if (b.airborne && !b.frost && b.speed > 0.1)
        Body.setAngle(b, Math.atan2(b.velocity.y, b.velocity.x));
    }
    if (spent) this.remove(spent);
    const storm = this.tornado;
    if (storm.active) {
      const unit = Math.min(this.width / 11, 52);
      for (const b of this.bodies) {
        if (b === this.drag?.bodyB || (b.isStatic && !b.frost)) continue;
        if (
          !storm.catches(
            b,
            Math.abs(b.position.x - this.width * storm.progress) / unit,
            (floorY - b.position.y) / unit,
            0.34,
          )
        )
          continue;
        if (b.frost) this.setFrost(b, 0);
        this.armed = true;
        Body.setVelocity(b, { x: 8.2, y: -6.1 });
        Body.setAngularVelocity(b, -0.19);
      }
    }
    storm.step(1 / 120);
    if (this.flood.active) {
      this.armed = true;
      for (const b of this.bodies) {
        if (b.isStatic || b === this.drag?.bodyB) continue;
        const strength = this.flood.strength(
          b.position.x / this.width - this.flood.progress,
          (floorY - b.position.y) / 155,
        );
        if (strength)
          Body.setVelocity(b, {
            x:
              b.velocity.x +
              Math.max(0, this.width / 165 - b.velocity.x) * strength * 0.14,
            y: b.velocity.y - Math.max(0, 4.2 + b.velocity.y) * strength * 0.19,
          });
      }
    }
    this.flood.step(1 / 120);
    ageBursts(this.bursts, 1 / 120);
    Engine.update(this.engine, 1000 / 120);
    for (const arrow of this.shotHits) this.resolveShot(arrow);
    this.shotHits.clear();
    if (!this.armed || this.won || this.marked) return;
    const bodies = this.bodies;
    let win = false;
    if (this.key === "wreck")
      win = bodies.some(
        (b) => b.plugin.art.target === "roof" && b.position.y > floorY - 70,
      );
    if (this.key === "domino") {
      const targets = bodies.filter((b) => b.plugin.art.target === "domino");
      for (const b of targets)
        if (Math.abs(Math.sin(b.angle)) > 0.68) this.tipped.add(b.id);
      win = targets.length > 0 && this.tipped.size >= targets.length;
    }
    if (this.key === "moon")
      win = bodies.some((b) => b.label === "ball" && b.position.y < 65);
    if (win) {
      this.won = true;
      this.feedback("win", { x: this.width * 0.58, y: 120 }, 1);
    }
  }
  snapshot() {
    const bs = this.bodies;
    return {
      version: 1,
      ...(this.tornado.wait ? { tornado: this.tornado.snapshot() } : {}),
      ...(this.flood.wait ? { floodAge: this.flood.age } : {}),
      width: this.width,
      key: this.key,
      gantry: this.gantry,
      laserMode: this.laserMode,
      arrowType: this.arrowType,
      ...(this.profile
        ? { profile: [...this.profile], recovery: this.recovery.snapshot() }
        : {}),
      won: this.won,
      armed: this.armed,
      tipped: bs
        .map((body, index) => (this.tipped.has(body.id) ? index : -1))
        .filter((i) => i >= 0),
      marked: bs.indexOf(this.marked),
      bodies: bs.map((b) => ({
        art: b.plugin.art,
        ...(this.tornado.active && this.tornado.hit.has(b)
          ? { tornadoHit: true }
          : {}),
        frost: b.frost,
        heat: b.heat,
        airborne: !!b.airborne,
        x: b.position.x,
        y: b.position.y,
        a: b.angle,
        v: { ...b.velocity },
        spin: b.angularVelocity,
      })),
      links: Composite.allConstraints(this.engine.world)
        .filter((c) => c !== this.drag)
        .map((c) => ({
          a: bs.indexOf(c.bodyA),
          b: bs.indexOf(c.bodyB),
          pa: Vector.rotate(c.pointA, c.bodyA ? c.bodyA.angle - c.angleA : 0),
          pb: Vector.rotate(c.pointB, c.bodyB ? c.bodyB.angle - c.angleB : 0),
          len: c.length,
          stiff: c.stiffness,
          label: c.label,
          rest: c.rest,
        })),
    };
  }
  restore(data) {
    this.width = data.width;
    this.clear();
    this.key = data.key;
    this.gantry = data.gantry;
    this.tornado = new Tornado(data.tornado);
    this.flood = new Flood(data.floodAge);
    this.arrowType = Object.hasOwn(arrowTypes, data.arrowType)
      ? data.arrowType
      : "foam";
    if (data.profile) {
      this.profile = [...data.profile];
      this.recovery.restore(data.recovery, this.profile);
      this.rebuildFloor();
    }
    this.laserMode = data.laserMode === "burn" ? "burn" : "freeze";
    this.won = data.won;
    this.armed = Boolean(data.armed);
    this.engine.gravity.y = scenes[this.key].gravity || 1;
    const groups = new Map();
    const bs = data.bodies.map(
      ({ art, x, y, a, v, spin, frost, heat, airborne, tornadoHit }) => {
        let extra = { ...art };
        if (art.group) {
          if (!groups.has(art.group))
            groups.set(art.group, Body.nextGroup(true));
          extra.group = groups.get(art.group);
        }
        const b = this.piece(
          art.kind,
          x,
          y,
          art.r ? { r: art.r } : { w: art.w, h: art.h },
          extra,
        );
        if (tornadoHit) this.tornado.hit.add(b);
        Body.setAngle(b, a);
        Body.setVelocity(b, v);
        Body.setAngularVelocity(b, spin);
        b.heat = heat || 0;
        this.setFrost(b, frost || 0);
        if (b.label === "arrow") {
          b.frictionAir = 0;
          b.airborne = !!airborne;
        }
        return b;
      },
    );
    this.marked = bs[data.marked] || null;
    for (const index of data.tipped || [])
      if (bs[index]) this.tipped.add(bs[index].id);
    for (const c of data.links) {
      const link = this.link(
        bs[c.a],
        bs[c.b],
        { ...c.pa },
        { ...c.pb },
        { length: c.len, stiffness: c.stiff, label: c.label },
      );
      if (c.rest !== undefined) link.rest = c.rest;
      if (c.label === "hoist") this.tether = link;
    }
  }
}
