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
