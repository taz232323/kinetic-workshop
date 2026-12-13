import { newElements, advanceElements } from "./elements.js";
import { Tornado, spinTime } from "./tornado.js";
import { Flood } from "./flood.js";
import { CraterRecovery, liftFrozen } from "./crater-recovery.js";
import { arrowTypes, craterDepth, ageBursts } from "./arrow-types.js";
import { newBattle, startWave, advanceBattle, runnerTypes } from "./battle.js";
import { expose } from "./thermal.js";
import * as C from "./vendor/cannon-es.js";

import { longYard, battleYard } from "./yard-layout.js";
export const yardLimits = longYard;
export const shapes = {
  runner: { size: [0.87, 1.65, 0.75], mass: 1.4 },
  arrow: { size: [0.14, 0.14, 1.0], mass: 0.55 },
  ball: { r: 0.48, mass: 1.6 },
  crate: { size: [1.38, 1.38, 1.38], mass: 2.1 },
  barrel: { r: 0.58, h: 1.5, mass: 2.2 },
  beam: { size: [3.0, 0.27, 0.59], mass: 2.4 },
  domino: { size: [0.24, 1.45, 0.68], mass: 0.65 },
  pillar: { size: [0.38, 1.5, 0.6], mass: 1.1 },
  head: { r: 0.35, mass: 0.7 },
  torso: { size: [0.73, 0.92, 0.46], mass: 2 },
  hip: { size: [0.61, 0.35, 0.44], mass: 1 },
  arm: { size: [0.23, 0.54, 0.25], mass: 0.45 },
  glove: { size: [0.21, 0.5, 0.23], mass: 0.38 },
  thigh: { size: [0.28, 0.63, 0.31], mass: 0.78 },
  boot: { size: [0.25, 0.6, 0.33], mass: 0.58 },
};
const vec = (a) => new C.Vec3(...a);
export const halfHeight = (kind) => {
  const s = shapes[kind];
  return s.size ? s.size[1] / 2 : s.h ? s.h / 2 : s.r;
};
export function launchVelocity(from, to) {
  const dx = to.x - from.x,
    dz = to.z - from.z,
    dy = to.y - from.y;
  const time = Math.max(
    0.42,
    Math.min(1.65, 0.37 + Math.hypot(dx, dz) * 0.063 + Math.max(0, dy) * 0.08),
  );
  return {
    velocity: new C.Vec3(
      dx / time,
      (dy + 4.905 * time * time) / time,
      dz / time,
    ),
    time,
  };
}

export class DepthWorld {
  constructor(onHit = () => {}, onImpact = () => {}) {
    this.onHit = onHit;
    this.onImpact = onImpact;
    this.reset(false);
  }
  reset(populate = true, battle = false) {
    this.layout = battle ? battleYard : longYard;
    const { center, length, back } = this.layout;
    this.world = new C.World({ gravity: vec([0, -9.81, 0]), allowSleep: true });
    this.world.broadphase = new C.SAPBroadphase(this.world);
    this.world.solver.iterations = 16;
    this.runnerMaterial = new C.Material("runner");
    this.groundMaterial = new C.Material("yard floor");
    this.world.addContactMaterial(
      new C.ContactMaterial(this.runnerMaterial, this.groundMaterial, {
        friction: 0,
        restitution: 0,
      }),
    );
    this.world.defaultContactMaterial.friction = 0.49;
    this.world.defaultContactMaterial.restitution = 0.12;
    this.parts = [];
    this.joints = [];
    this.anchors = [];
    this.group = 0;
    this.battle = null;
    this.elements = null;
    this.arrowType = "foam";
    this.shotHits = new Map();
    this.bursts = [];
    this.tornado = new Tornado();
    this.flood = new Flood();
    this.terrain = null;
    this.recovery = new CraterRecovery();
    this.terrainVersion = 0;
    this.target = null;
    this.won = false;
    this.shot = null;
    this.held = null;
    this.mode = "throw";
    this.laserMode = "freeze";
    const boundary = (loc, half) => {
      const boundaryBody = new C.Body({
        mass: 0,
        position: vec(loc),
        shape: new C.Box(vec(half)),
      });
      this.world.addBody(boundaryBody);
      return boundaryBody;
    };
    this.ground = boundary([0, -0.5, center], [6.3, 0.5, length / 2 + 0.3]);
    this.ground.material = this.groundMaterial;
    this.flatGround = this.ground;
    boundary([-6.15, 5, center], [0.15, 6, length / 2 + 0.3]);
    boundary([6.15, 5, center], [0.15, 6, length / 2 + 0.3]);
    boundary([0, 5, back - 0.15], [6.3, 6, 0.15]);
    boundary([0, 5, 8.15], [6.3, 6, 0.15]);
    if (!populate) return;
    this.add("ball", [-2, 0.49, 5.8]);
    this.add("ball", [0.1, 0.49, 5.55]);
    this.add("dummy", [-4, 2.88, 1.8], 0, true);
    this.add("crate", [3.75, 0.7, 1.3]);
    this.add("crate", [3.75, 2.09, 1.3]);
    for (const x of [-1.42, 0, 1.42]) this.add("crate", [x, 0.7, -6.6]);
    for (const x of [-0.7, 0.7]) this.add("crate", [x, 2.09, -6.6]);
    this.target = this.add("barrel", [0, 3.54, -6.6]);
    for (let i = 0; i < 4; i++)
      this.add("domino", [3.55, 0.73, -4.4 - i * 0.93]);
  }
  resetBattle(elemental = false) {
    this.reset(false, true);
    this.battle = newBattle();
    if (elemental) {
      this.battle.elemental = true;
      this.elements = newElements();
      return;
    }
    for (const [x, z] of [
      [-4.6, -4],
      [4.6, -1],
    ])
      this.add("crate", [x, 0.71, z]);
  }
  startWave() {
    if (this.battle) startWave(this.battle);
  }
  defeat(bot) {
    if (!this.parts.includes(bot)) return;
    if (this.battle) this.battle.stopped++;
    this.remove(bot);
  }
  damageRunner(bot, amount, finishSpin = false) {
    if (!bot.health) return;
    bot.health = Math.max(0, bot.health - amount);
    if (bot.health === 0 && !finishSpin) this.defeat(bot);
  }
  installTerrain(data) {
    if (data && data === this.terrain) {
      this.ground.shapes[0].update();
    } else {
      this.world.removeBody(this.ground);
      this.terrain = data;
      this.ground = this.flatGround;
      if (data) {
        const shape = new C.Heightfield(data, {
          elementSize: 0.5,
          minValue: -2.5,
          maxValue: 0,
        });
        this.ground = new C.Body({
          mass: 0,
          material: this.groundMaterial,
          shape,
          position: vec([-6, 0, 8]),
        });
        this.ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
      }
      this.world.addBody(this.ground);
    }
    this.terrainVersion++;
    for (const b of this.parts) if (!b.frost) b.wakeUp();
  }
  crater(x, z) {
    const grid =
      this.terrain ||
      Array.from({ length: 25 }, () => Array(this.layout.rows).fill(0));
    for (let i = 1; i < 24; i++)
      for (let j = 1; j < this.layout.rows - 1; j++) {
        const d = Math.hypot(i * 0.5 - 6 - x, 8 - j * 0.5 - z);
        const cut = craterDepth(d, 2.45, 1.85);
        if (cut > 0) {
          grid[i][j] = Math.max(-2.4, grid[i][j] - cut);
          this.recovery.disturb(i * this.layout.rows + j, -grid[i][j]);
        }
      }
    if (this.recovery.cells.size) this.installTerrain(grid);
  }
  resolveShot(arrow, hit) {
    const type = arrow.arrowType || "foam";
    if (type === "foam") {
      if (hit.body.kind === "runner") this.damageRunner(hit.body, 1);
      return;
    }
    const p = hit.point,
      quake = type === "quake",
      radius = quake ? 4.3 : 3.2;
    this.remove(arrow);
    if (quake) this.crater(p.x, p.z);
    this.bursts.push({ type, x: p.x, y: p.y, z: p.z, radius, age: 0 });
    for (const b of [...this.parts]) {
      const delta = b.position.vsub(p),
        d = delta.length();
      if (d > radius) continue;
      if (b.kind === "runner" && (!quake || b === hit.body)) {
        this.damageRunner(b, quake ? 2 : 3);
        if (!b.health) continue;
      }
      if (b.frost) continue;
      const force = (1 - d / radius) * (quake ? 8 : 10);
      delta.scale(1 / Math.max(0.1, d), delta);
      delta.y = Math.max(0.5, delta.y);
      b.wakeUp();
      b.applyImpulse(delta.scale(force * b.mass));
      if (b.kind === "runner") b.stun = 1;
    }
  }
  piece(kind, at, group = 0, variant = "striker") {
    const spec = shapes[kind],
      runner = kind === "runner" ? runnerTypes[variant] : null;
    const scale = runner?.scale ?? 1;
    const size = runner?.size || spec.size;
    const shape = size
      ? new C.Box(vec(size.map((n) => (n * scale) / 2)))
      : spec.h
        ? new C.Cylinder(spec.r, spec.r, spec.h, 20)
        : new C.Sphere(spec.r);
    const b = new C.Body({
      mass: spec.mass,
      shape,
      position: vec(at),
      angularDamping: 0.09,
      linearDamping: 0.016,
      sleepSpeedLimit: 0.08,
      sleepTimeLimit: 0.5,
    });
    if (kind === "runner") {
      b.variant = variant;
      b.health = runner.health;
      b.material = this.runnerMaterial;
      b.fixedRotation = true;
      b.updateMassProperties();
      b.stride = 0;
      b.lane = at[0];
    }
    b.airborne = false;
    b.frost = 0;
    b.heat = 0;
    b.kind = kind;
    b.group = group;
    b.addEventListener("collide", ({ body, contact }) => {
      if (b.kind === "arrow" && b.airborne) {
        b.airborne = false;
        this.shotHits.set(b, {
          body,
          point: b.position.vadd(contact.bi === b ? contact.ri : contact.rj),
        });
      }
      const speed = Math.abs(contact.getImpactVelocityAlongNormal());
      if (speed > 2 && (!body.mass || body.id > b.id)) this.onImpact(speed);
      if (
        this.won ||
        b !== this.target ||
        (body !== this.shot && body.kind !== "arrow")
      )
        return;
      if (speed < 0.45) return;
      this.won = true;
      this.onHit();
    });
    this.world.addBody(b);
    this.parts.push(b);
    return b;
  }
  joint(a, b, pa, pb, anchor = false) {
    const c = anchor
      ? new C.PointToPointConstraint(a, vec(pa), b, vec(pb))
      : new C.ConeTwistConstraint(a, b, {
          pivotA: vec(pa),
          pivotB: vec(pb),
          axisA: vec([0, 1, 0]),
          axisB: vec([0, 1, 0]),
          angle: b.kind === "head" ? 0.45 : 1.15,
          twistAngle: 0.65,
          collideConnected: false,
        });
    c.collideConnected = false;
    this.world.addConstraint(c);
    this.joints.push(c);
    return c;
  }
  anchor(at) {
    const a = new C.Body({ mass: 0, position: vec(at) });
    this.world.addBody(a);
    this.anchors.push(a);
    return a;
  }
  add(kind, at, angle = 0, hanging = false) {
    if (kind !== "dummy") {
      const b = this.piece(kind, at);
      b.quaternion.setFromEuler(0, angle, 0);
      return b;
    }
    const [x, y, z] = at,
      g = ++this.group;
    const part = (k, dx, dy) => this.piece(k, [x + dx, y + dy, z], g);
    const torso = part("torso", 0, 0),
      head = part("head", 0, 0.79),
      hip = part("hip", 0, -0.62);
    this.joint(torso, head, [0, 0.46, 0], [0, -0.33, 0]);
    this.joint(torso, hip, [0, -0.46, 0], [0, 0.16, 0]);
    for (const side of [-1, 1]) {
      const arm = part("arm", side * 0.49, 0.03),
        glove = part("glove", side * 0.49, -0.49);
      this.joint(torso, arm, [side * 0.36, 0.3, 0], [-side * 0.13, 0.27, 0]);
      this.joint(arm, glove, [0, -0.27, 0], [0, 0.25, 0]);
      const leg = part("thigh", side * 0.17, -1.1),
        boot = part("boot", side * 0.17, -1.71);
      this.joint(hip, leg, [side * 0.17, -0.17, 0], [0, 0.31, 0]);
      this.joint(leg, boot, [0, -0.31, 0], [0, 0.3, 0]);
    }
    if (hanging)
      this.joint(
        this.anchor([x, y + 1.14, z]),
        head,
        [0, 0, 0],
        [0, 0.35, 0],
        true,
      );
    return torso;
  }
  detach(b) {
    if (!b.group) return;
    for (const joint of [...this.joints]) {
      if (this.anchors.includes(joint.bodyA) && joint.bodyB.group === b.group)
        this.removeJoint(joint);
    }
  }
  removeJoint(c) {
    this.world.removeConstraint(c);
    this.joints.splice(this.joints.indexOf(c), 1);
  }
  remove(b) {
    if (this.held?.body === b) this.release();
    const removed = new Set(
      b.group ? this.parts.filter((p) => p.group === b.group) : [b],
    );
    for (const c of [...this.joints])
      if (removed.has(c.bodyA) || removed.has(c.bodyB)) this.removeJoint(c);
    for (const item of removed) {
      if (item === this.target) this.target = null;
      if (item === this.shot) this.shot = null;
      this.world.removeBody(item);
    }
    this.parts = this.parts.filter((p) => !removed.has(p));
    for (const part of this.parts) if (!part.frost) part.wakeUp();
  }
  hold(b, point) {
    this.release();
    if (b.frost)
      for (const part of this.parts) {
        if (part === b || (b.group && b.group === part.group))
          this.setFrost(part, 0);
      }
    b.airborne = false;
    this.detach(b);
    b.wakeUp();
    const anchor = new C.Body({
      mass: 0,
      type: C.Body.KINEMATIC,
      position: point.clone(),
    });
    const pivot = b.pointToLocalFrame(point);
    const joint = new C.PointToPointConstraint(
      b,
      pivot,
      anchor,
      new C.Vec3(),
      800,
    );
    this.world.addBody(anchor);
    this.world.addConstraint(joint);
    this.held = { body: b, anchor, joint };
    if (this.shot === b) this.shot = null;
  }
  move(to, paused) {
    if (!this.held) return;
    const { body, anchor } = this.held;
    if (paused) {
      const delta = to.vsub(anchor.position);
      for (const b of body.group
        ? this.parts.filter((b) => b.group === body.group)
        : [body]) {
        b.position.vadd(delta, b.position);
        b.velocity.setZero();
        b.angularVelocity.setZero();
        b.aabbNeedsUpdate = true;
      }
    }
    anchor.position.copy(to);
    body.wakeUp();
  }
  release(velocity = null) {
    if (!this.held) return;
    const { body, anchor, joint } = this.held;
    this.held = null;
    this.world.removeConstraint(joint);
    this.world.removeBody(anchor);
    if (velocity) {
      // Clear floor contact on liftoff so its friction impulse does not shorten the shot.
      if (velocity.y > 0) {
        body.updateAABB();
        if (body.aabb.lowerBound.y < 0.012) {
          body.position.y += 0.012 - body.aabb.lowerBound.y;
          body.aabbNeedsUpdate = true;
        }
      }
      body.velocity.copy(velocity);
      body.wakeUp();
      this.shot = body;
    }
  }
  bowOrigin() {
    return vec([1.65, 1.85, 7.1]);
  }
  shootArrow(to, charge, type = this.arrowType) {
    if (!Object.hasOwn(arrowTypes, type) || (type !== "foam" && charge < 1))
      return false;
    const arrows = this.parts.filter((b) => b.kind === "arrow");
    if (arrows.length >= 16) this.remove(arrows[0]);
    if (this.parts.length >= 160) return false;
    const from = this.bowOrigin();
    const flight = Math.max(
      0.13,
      Math.min(1.5, from.distanceTo(to) / (13 + 11 * charge)),
    );
    const arrow = this.add("arrow", from.toArray());
    to.vsub(from, arrow.velocity);
    arrow.velocity.scale(1 / flight, arrow.velocity);
    arrow.velocity.y += 4.905 * flight;
    arrow.arrowType = type;
    arrow.linearDamping = 0;
    arrow.airborne = true;
    this.orientArrow(arrow);
    this.shot = arrow;
    return true;
  }
  orientArrow(b) {
    if (b.airborne && !b.frost && b.velocity.lengthSquared() > 0.01) {
      b.quaternion.setFromVectors(new C.Vec3(0, 0, -1), b.velocity.unit());
      b.aabbNeedsUpdate = true;
    }
  }
  setFrost(body, remaining) {
    const frozen = remaining > 0;
    if (frozen !== Boolean(body.frost)) {
      body.type = frozen ? C.Body.STATIC : C.Body.DYNAMIC;
      body.mass = frozen ? 0 : shapes[body.kind].mass;
      body.velocity.setZero();
      body.angularVelocity.setZero();
      body.force.setZero();
      body.torque.setZero();
      body.updateMassProperties();
      body.updateSolveMassProperties();
      body.aabbNeedsUpdate = true;
      body.wakeUp();
    }
    body.frost = Math.max(0, remaining);
  }
  step(hit = null) {
    const dt = 1 / 120;
    if (
      this.recovery.advance((i, depth) => {
        this.terrain[Math.floor(i / this.layout.rows)][i % this.layout.rows] =
          -depth || 0;
      })
    ) {
      this.installTerrain(this.recovery.cells.size ? this.terrain : null);
      liftFrozen(
        this.parts,
        (b) => b.group,
        (b) => {
          b.updateAABB();
          const floor = this.terrain
            ? this.ground.shapes[0].getHeightAt(
                b.position.x + 6,
                8 - b.position.z,
                true,
              )
            : 0;
          return floor - b.aabb.lowerBound.y;
        },
        (b, dy) => {
          b.position.y += dy;
          b.aabbNeedsUpdate = true;
        },
      );
    }
    let spent = null;
    for (const b of this.parts) {
      const exposed =
        hit &&
        (b === hit || (hit.group && b.group === hit.group)) &&
        !this.held;
      if (expose(b, exposed ? this.laserMode : null, this.setFrost)) spent = b;
    }
    if (spent) {
      if (spent.kind === "runner") {
        spent.heat = 0;
        this.damageRunner(spent, 1);
      } else this.remove(spent);
    }
    for (const b of this.parts) {
      if (b.spinLeft > 0 && !b.frost) {
        b.spinLeft = Math.max(0, b.spinLeft - dt);
        if (!b.spinLeft && !b.health) this.defeat(b);
      }
    }
    const storm = this.tornado;
    if (storm.active) {
      const z = storm.z(this.layout);
      for (const b of this.parts) {
        if (this.held?.body === b || (b.kind === "runner" && !b.health))
          continue;
        const dx = b.position.x - storm.x;
        if (
          !storm.catches(
            b,
            Math.hypot(dx, b.position.z - z),
            b.position.y,
            Math.min(0.6, b.boundingRadius * 0.65),
          )
        )
          continue;
        if (b.frost) this.setFrost(b, 0);
        b.wakeUp();
        b.velocity.set(dx > 0 ? -1.55 : 1.55, 3.5, -6);
        if (b.kind === "runner") {
          b.spinLeft = spinTime;
          b.stun = Math.max(b.stun || 0, spinTime + 0.13);
          this.damageRunner(b, 1, true);
        } else {
          b.angularVelocity.set(-4, 9, 2);
        }
      }
    }
    storm.step(dt);
    if (this.elements) advanceElements(this, dt);
    if (this.battle) advanceBattle(this, dt);
    if (this.flood.active) {
      const crest =
        this.layout.front - this.flood.progress * this.layout.length;
      for (const b of this.parts) {
        if (b.frost || this.held?.body === b) continue;
        const strength = this.flood.strength(
          (b.position.z - crest) / this.layout.length,
          b.position.y / 3.1,
        );
        if (!strength) continue;
        b.wakeUp();
        if (b.kind === "runner") b.stun = Math.max(b.stun || 0, 0.8);
        b.velocity.z -= Math.max(0, 7.3 + b.velocity.z) * strength * 12 * dt;
        b.velocity.y += Math.max(0, 2.1 - b.velocity.y) * strength * 9 * dt;
      }
    }
    this.flood.step(dt);
    ageBursts(this.bursts, dt);
    for (const b of this.parts) if (b.airborne) this.orientArrow(b);
    this.world.step(dt);
    for (const [arrow, hit] of this.shotHits)
      if (this.parts.includes(arrow)) this.resolveShot(arrow, hit);
    this.shotHits.clear();
  }
  snapshot() {
    const bodies = [...this.parts, ...this.anchors];
    return {
      key: this.elements ? "elemental" : this.battle ? "battle" : "depth",
      ...(this.elements ? { elements: structuredClone(this.elements) } : {}),
      arrowType: this.arrowType,
      ...(this.terrain
        ? {
            terrain: this.terrain.map((row) => [...row]),
            recovery: this.recovery.snapshot(),
          }
        : {}),
      ...(this.battle ? { battle: { ...this.battle } } : {}),
      version: 1,
      ...(this.tornado.wait ? { tornado: this.tornado.snapshot() } : {}),
      ...(this.flood.wait ? { floodAge: this.flood.age } : {}),
      mode: this.mode,
      laserMode: this.laserMode,
      won: this.won,
      target: this.parts.indexOf(this.target),
      shot: this.parts.indexOf(this.shot),
      parts: this.parts.map((b) => ({
        kind: b.kind,
        ...(this.tornado.active && this.tornado.hit.has(b)
          ? { tornadoHit: true }
          : {}),
        ...(b.kind === "arrow" ? { arrowType: b.arrowType || "foam" } : {}),
        ...(b.kind === "runner"
          ? {
              variant: b.variant,
              health: b.health,
              ...(b.pearl ? { pearl: b.pearl } : {}),
              stride: b.stride,
              ...(b.spinLeft ? { spinLeft: b.spinLeft } : {}),
              lane: b.lane,
              stun: b.stun || 0,
            }
          : {}),
        ...(b.airborne ? { airborne: true } : {}),
        frost: b.frost,
        heat: b.heat,
        group: b.group,
        p: b.position.toArray(),
        q: b.quaternion.toArray(),
        v: b.velocity.toArray(),
        w: b.angularVelocity.toArray(),
      })),
      anchors: this.anchors.map((a) => a.position.toArray()),
      joints: this.joints.map((c) => ({
        a: bodies.indexOf(c.bodyA),
        b: bodies.indexOf(c.bodyB),
        pa: c.pivotA.toArray(),
        pb: c.pivotB.toArray(),
      })),
    };
  }
  restore(data) {
    this.reset(false, data.key === "battle" || data.key === "elemental");
    this.laserMode = data.laserMode === "burn" ? "burn" : "freeze";
    this.tornado = new Tornado(data.tornado);
    this.flood = new Flood(data.floodAge);
    this.arrowType = Object.hasOwn(arrowTypes, data.arrowType)
      ? data.arrowType
      : "foam";
    if (data.key === "elemental")
      this.elements = structuredClone(data.elements ?? newElements());
    if (data.key === "battle" || data.key === "elemental")
      this.battle = { ...newBattle(), ...data.battle };
    if (data.terrain) {
      const rows = this.layout.rows,
        savedRows = data.terrain[0].length;
      const terrain = data.terrain.map((row) =>
        Array.from({ length: rows }, (_, j) => row[j] ?? 0),
      );
      this.installTerrain(terrain);
      let recovery = data.recovery;
      if (recovery && savedRows !== rows) {
        recovery = {
          ...recovery,
          cells: recovery.cells.map(([i, depth, start]) => [
            Math.floor(i / savedRows) * rows + (i % savedRows),
            depth,
            start,
          ]),
        };
      }
      this.recovery.restore(
        recovery,
        terrain.flat().map((h) => -h),
      );
    }
    this.mode = data.mode === "grab" ? "grab" : "throw";
    for (const p of data.parts) {
      const b = this.piece(
        p.kind,
        p.p,
        p.group,
        Object.hasOwn(runnerTypes, p.variant) ? p.variant : "striker",
      );
      if (p.tornadoHit) this.tornado.hit.add(b);
      b.quaternion.set(...p.q);
      b.velocity.set(...p.v);
      b.angularVelocity.set(...p.w);
      b.airborne = p.kind === "arrow" && !!p.airborne;
      if (p.kind === "arrow") {
        b.linearDamping = 0;
        b.arrowType = p.arrowType || "foam";
      }
      if (p.kind === "runner") {
        b.health = p.health ?? (p.variant ? runnerTypes[b.variant].health : 1);
        b.pearl = p.pearl || 0;
        b.stride = p.stride || 0;
        b.spinLeft = p.spinLeft || 0;
        b.stun = p.stun || 0;
        b.lane = p.lane ?? p.p[0];
      }
      b.heat = p.heat || 0;
      this.setFrost(b, p.frost || 0);
      this.group = Math.max(this.group, p.group);
    }
    for (const a of data.anchors) this.anchor(a);
    const bodies = [...this.parts, ...this.anchors];
    for (const j of data.joints)
      this.joint(
        bodies[j.a],
        bodies[j.b],
        j.pa,
        j.pb,
        j.a >= this.parts.length,
      );
    this.target = this.parts[data.target];
    this.shot = this.parts[data.shot];
    this.won = data.won;
  }
}
