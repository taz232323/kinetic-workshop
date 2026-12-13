import test from "node:test";
import assert from "node:assert/strict";
import { DepthWorld, launchVelocity } from "../dist/yard-physics.js";
import { Vec3 } from "../dist/vendor/cannon-es.js";
const steps = (s, n) => {
  for (let i = 0; i < n; i++) s.step();
};
const send = (s, b, to) => {
  s.hold(b, b.position);
  s.release(launchVelocity(b.position, to).velocity);
};
test("a throw starting on the floor travels the length of the yard and hits the elevated drum", () => {
  const s = new DepthWorld();
  s.reset();
  steps(s, 260);
  const b = s.parts[0];
  send(s, b, s.target.position);
  steps(s, 220);
  assert.ok(s.won);
  assert.ok(b.position.z < -5);
});
test("a ball passes a stack without hitting a target in another lane", () => {
  const s = new DepthWorld();
  s.reset(false);
  const b = s.add("ball", [-3, 0.48, 6]);
  s.target = s.add("crate", [2, 0.69, -5]);
  send(s, b, new Vec3(-3, 0.5, -6));
  steps(s, 165);
  assert.ok(b.position.z < -5);
  assert.equal(s.won, false);
  assert.ok(Math.abs(s.target.position.x - 2) < 0.01);
});
test("a throw from the far end returns toward the foreground", () => {
  const s = new DepthWorld();
  s.reset(false);
  const b = s.add("ball", [0, 0.48, -8]);
  send(s, b, new Vec3(0, 0.48, 4));
  steps(s, 150);
  assert.ok(b.position.z > 2);
});
test("snapshots restore depth, orientation, flight, and jointed dummy", () => {
  const s = new DepthWorld();
  s.reset();
  steps(s, 100);
  const b = s.parts[0];
  send(s, b, s.target.position);
  steps(s, 35);
  const snap = s.snapshot();
  s.restore(JSON.parse(JSON.stringify(snap)));
  assert.deepEqual(s.snapshot(), snap);
  steps(s, 210);
  assert.ok(s.won);
});

test("freeze arrests a throw in midair for four seconds, then gravity takes over", () => {
  const s = new DepthWorld();
  const ball = s.add("ball", [0, 3, 4]);
  ball.velocity.set(1, 4, -8);
  const start = ball.position.clone();
  for (let i = 0; i < 15; i++) s.step(ball);
  steps(s, 479);
  assert.deepEqual(ball.position, start);
  steps(s, 60);
  assert.ok(ball.position.y < start.y - 1);
  assert.ok(ball.mass > 0);
});

test("burn melts the ice before heating a crate and dropping its stack", () => {
  const s = new DepthWorld();
  const base = s.add("crate", [0, 0.7, 0]);
  const top = s.add("crate", [0, 2.1, 0]);
  steps(s, 260);
  s.step(base);
  s.laserMode = "burn";
  for (let i = 0; i < 15; i++) s.step(base);
  assert.ok(base.frost > 0);
  assert.equal(base.heat, 0);
  for (let i = 0; i < 90; i++) s.step(base);
  const hot = base.heat;
  assert.ok(hot > 0 && hot < 1);
  steps(s, 15);
  assert.ok(base.heat < hot);
  for (let i = 0; i < 150 && s.parts.includes(base); i++) s.step(base);
  assert.deepEqual(s.parts, [top]);
  steps(s, 135);
  assert.ok(top.position.y < 0.8);
});

test("a frozen ragdoll and laser mode survive save/load, and legacy saves still load", () => {
  const s = new DepthWorld();
  s.add("dummy", [0, 4, 0]);
  s.step(s.parts[1]);
  assert.ok(s.parts.every((b) => b.frost === 4));
  s.laserMode = "burn";
  const save = JSON.parse(JSON.stringify(s.snapshot()));
  s.restore(save);
  assert.deepEqual(s.snapshot(), save);
  s.hold(s.parts[0], s.parts[0].position);
  assert.ok(s.parts.every((b) => !b.frost && b.mass > 0));
  delete save.laserMode;
  for (const p of save.parts) {
    delete p.frost;
    delete p.heat;
  }
  s.restore(save);
  assert.equal(s.laserMode, "freeze");
  assert.ok(s.parts.every((b) => b.frost === 0 && b.heat === 0));
});

test("a bow shot travels down the 3D yard, survives a reload and topples its target", () => {
  const s = new DepthWorld();
  s.reset(false);
  s.target = s.add("crate", [1.65, 0.7, -7]);
  const original = s.target.position.clone();
  s.shootArrow(s.target.position, 0.8);
  steps(s, 12);
  assert.ok(s.shot.position.z < 6 && s.shot.position.z > -7);
  const save = JSON.parse(JSON.stringify(s.snapshot()));
  s.restore(save);
  assert.ok(s.shot.airborne);
  steps(s, 180);
  assert.ok(s.won);
  assert.ok(original.distanceTo(s.target.position) > 0.2);
});
