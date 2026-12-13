import { Vec3 } from "./vendor/cannon-es.js";
import { DepthWorld, halfHeight, launchVelocity } from "./yard-physics.js";
import { HandThrow } from "./hand-throw.js";
import { YardView } from "./yard-view.js";

const asVec = (p) => new Vec3(p.x, p.y, p.z);
export class DepthYard {
  constructor(canvas, toast, impact) {
    this.toast = toast;
    this.view = new YardView(canvas);
    this.sim = new DepthWorld(() => toast("Target hit!", 2200), impact);
  }
  reset(data, battle = false) {
    this.view.effects.reset();
    this.cancel();
    if (data) this.sim.restore(data);
    else if (battle) this.sim.resetBattle(battle === "elemental");
    else this.sim.reset();
    this.view.prepare(this.sim);
  }
  resize(w, h) {
    this.view.resize(w, h);
  }
  cancel() {
    if (this.grip?.motion && this.sim.held)
      this.sim.held.body.velocity.setZero();
    this.sim.release();
    this.aim = null;
    this.grip = null;
  }
  place(uv, kind, angle) {
    if (this.sim.parts.length + (kind === "dummy" ? 11 : 1) > 160) {
      this.toast("Parts limit reached");
      return false;
    }
    const hit = this.view.pick(uv),
      base = hit ? hit.p : this.view.groundPoint(uv);
    if (hit) {
      hit.body.updateAABB();
      base.y = hit.body.aabb.upperBound.y;
    }
    const p = [
      base.x,
      base.y + (kind === "dummy" ? 2.04 : halfHeight(kind)) + 0.025,
      base.z,
    ];
    this.sim.add(kind, p, angle);
    this.view.prepare(this.sim);
    return true;
  }
  edit(uv, tool) {
    const hit = this.view.pick(uv);
    if (!hit) {
      this.toast("Choose a piece in the yard");
      return false;
    }
    const b = hit.body;
    if (tool === "target") {
      this.sim.target = b;
      this.sim.won = false;
      this.sim.shot = null;
      this.toast("Target marked");
    }
    if (tool === "turn") {
      if (b.group) {
        this.toast("Choose a building piece to rotate");
        return false;
      }
      this.turn(b, Math.PI / 12);
      this.toast("Part rotated");
    }
    if (tool === "remove") {
      this.sim.remove(b);
      this.view.prepare(this.sim);
      this.toast("Part removed");
    }
    return true;
  }
  turn(b, angle) {
    const rot = b.quaternion.clone();
    rot.setFromAxisAngle(new Vec3(0, 1, 0), angle);
    rot.mult(b.quaternion, b.quaternion);
    b.angularVelocity.setZero();
    b.wakeUp();
  }
  pick(uv, assist = false) {
    const hit = this.view.pick(uv);
    if (hit || !assist) return hit;
    const { clientWidth: w, clientHeight: h } = this.view.canvas;
    for (const [dx, dy] of [
      [0, 5],
      [5, 0],
      [-5, 0],
      [0, -5],
    ]) {
      const nearby = this.view.pick({ x: uv.x + dx / w, y: uv.y + dy / h });
      if (nearby) return nearby;
    }
  }
  begin(uv, time, palm, assist = false, paused = false) {
    const hit = this.pick(uv, assist);
    if (!hit) return false;
    this.cancel();
    this.sim.hold(hit.body, asVec(hit.p));
    if (!paused && this.sim.mode === "throw") {
      const lifted = asVec(hit.p);
      lifted.y += 0.28;
      this.sim.move(lifted, false);
    }
    this.grip = {
      start: { ...uv },
      origin: asVec(hit.p),
      basePalm: palm,
      motion: assist && hit.body.kind === "ball" ? new HandThrow() : null,
      depth: 0,

      sticky: false,
      lastTime: time,
      last: asVec(hit.p),
      velocity: new Vec3(),
    };
    this.grip.motion?.sample(time, palm, hit.p.x, hit.p.y);
    return true;
  }
  move(uv, time, paused, palm) {
    const g = this.grip;
    if (!g) return;
    if (palm > 0 && g.basePalm > 0) {
      const change = Math.log(palm / g.basePalm),
        raw = Math.sign(change) * Math.max(0, Math.abs(change) - 0.1);
      g.depth += 0.4 * (Math.max(-8, Math.min(8, -raw * 14)) - g.depth);
    }
    const b = this.sim.held.body;
    if (g.motion && !paused) {
      const plane = this.view.vertical(uv, g.origin.z);
      g.motion.sample(time, palm, plane.x, plane.y);
      // Keep the ball with the hand before release. Depth speed is measured
      // independently of the spring and of the oblique camera projection.
      const to = asVec(plane);
      to.y = Math.max(0.5, to.y + 0.28);
      to.z = Math.max(
        this.sim.layout.back + 0.5,
        Math.min(7.5, g.origin.z + g.depth * 0.45),
      );
      this.sim.move(to, false);
      return;
    }
    if (this.sim.mode === "throw" && !paused) {
      const hit = this.view.pick(uv, b),
        to = hit ? asVec(hit.p) : asVec(this.view.groundPoint(uv));
      to.z = Math.max(
        this.sim.layout.back + 0.4,
        Math.min(7.6, to.z + g.depth),
      );
      to.y += hit ? 0.03 : halfHeight(b.kind);
      const travel = Math.hypot(
        (uv.x - g.start.x) * this.view.canvas.clientWidth,
        (uv.y - g.start.y) * this.view.canvas.clientHeight,
      );
      if (travel >= 7 || Math.abs(g.depth) > 0.2) g.sticky = true;
      if (g.sticky) {
        this.aim = { to };
      }
      return;
    }
    this.aim = null;
    const to = asVec(
      this.view.vertical(
        uv,
        Math.max(
          this.sim.layout.back + 0.3,
          Math.min(7.7, g.origin.z + g.depth),
        ),
      ),
    );
    const dt = (time - g.lastTime) / 1000;
    if (dt > 0.003 && dt < 0.16) {
      const v = to.vsub(g.last).scale(1 / dt);
      v.scale(Math.min(1, 16 / (v.length() || 1)), v);
      g.velocity.lerp(v, 0.6, g.velocity);
    } else if (dt >= 0.16) g.velocity.setZero();
    g.last.copy(to);
    g.lastTime = time;
    this.sim.move(to, paused);
  }
  trajectory() {
    if (!this.aim || !this.sim.held) return null;
    const from = this.sim.held.body.position,
      to = this.aim.to;
    return { from, to, ...launchVelocity(from, to) };
  }
  release(time, paused, releaseAt = time) {
    let v = null;
    if (!paused && this.grip?.motion)
      v = asVec(this.grip.motion.velocity(releaseAt));
    else if (!paused && this.aim) v = this.trajectory().velocity;
    else if (
      !paused &&
      this.grip &&
      this.sim.mode === "grab" &&
      time - this.grip.lastTime < 100
    )
      v = this.grip.velocity;
    this.sim.release(v);
    this.grip = null;
    this.aim = null;
  }
  flick(a, b, dt, time) {
    if (dt <= 0 || dt > 110 || time < (this.cooldown || 0)) return;
    const px = Math.hypot(
      (b.x - a.x) * this.view.canvas.clientWidth,
      (b.y - a.y) * this.view.canvas.clientHeight,
    );
    if (px / dt < 0.6) return;
    const steps = Math.min(55, Math.ceil(px / 5));
    for (let i = 0; i <= steps; i++) {
      const t = i / (steps || 1),
        uv = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const hit = this.view.pick(uv);
      if (!hit) continue;
      const p = this.view.plane(a, hit.p.y),
        q = this.view.plane(b, hit.p.y),
        v = asVec(q)
          .vsub(asVec(p))
          .scale(850 / dt);
      v.scale(Math.min(1, 14 / (v.length() || 1)), v);
      v.y = 1.2;
      hit.body.wakeUp();
      hit.body.applyImpulse(
        v.scale(hit.body.mass),
        asVec(hit.p).vsub(hit.body.position),
      );
      this.sim.shot = hit.body;
      this.cooldown = time + 220;
      return;
    }
  }
}
