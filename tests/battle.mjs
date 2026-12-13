import assert from "node:assert/strict";
import test from "node:test";
import Matter from "../dist/vendor/matter.min.js";
import { DepthWorld } from "../dist/yard-physics.js";
import { Vec3 } from "../dist/vendor/cannon-es.js";
import { drawState } from "../dist/arrow-types.js";
globalThis.Matter = Matter;
const { Sandbox, floorY } = await import("../dist/physics.js");
function step(s, n) {
  for (let i = 0; i < n; i++) s.step();
}
const save = (s) => JSON.parse(JSON.stringify(s.snapshot()));
test("special arrows require their full draw in both engines", () => {
  const yard = new DepthWorld(),
    side = new Sandbox(1000, () => {});
  side.reset("empty");
  for (const [type, ms] of [
    ["blast", 1500],
    ["quake", 2200],
  ]) {
    for (const hand of [true, false]) {
      assert.equal(drawState(type, ms - 1, hand).ready, false);
      assert.equal(drawState(type, ms, hand).ready, true);
    }
    assert.equal(yard.shootArrow(new Vec3(0, 1, 0), 0.99, type), false);
    assert.equal(side.shootArrow({ x: 300, y: 250 }, 0.99, type), false);
  }
});
test("a charged Blast hits once, knocks a nearby crate aside and clears clustered runners", () => {
  const s = new DepthWorld();
  s.resetBattle();
  const bot = s.add("runner", [1, 0.83, -4]);
  s.add("runner", [2.4, 0.83, -4]);
  const crate = s.add("crate", [-0.5, 0.7, -4.7]),
    before = crate.position.clone();
  s.shootArrow(bot.position, 1, "blast");
  step(s, 17);
  s.restore(save(s));
  step(s, 220);
  assert.equal(s.battle.stopped, 2);
  assert.ok(!s.parts.some((b) => b.kind === "arrow"));
  assert.ok(s.parts.at(-1).position.distanceTo(before) > 0.4);
  assert.equal(s.terrain, null);
});
test("a shockwave excavates a persistent 3D collision surface", () => {
  const s = new DepthWorld();
  s.shootArrow(new Vec3(0, 0, -4), 1, "quake");
  step(s, 170);
  assert.ok(s.terrain);
  const lo = Math.min(...s.terrain.flat());
  assert.ok(lo < -1.6);
  const p = s.add("ball", [0, 1, -4]);
  step(s, 220);
  assert.ok(p.position.y < -0.65 && p.position.y > -2);
  const data = save(s);
  s.restore(data);
  assert.deepEqual(save(s), data);
  step(s, 70);
  assert.ok(s.parts.at(-1).position.y < -0.65);
});
test("side-view shockwave holes and Blast impulses use the live Matter world", () => {
  const s = new Sandbox(1000, () => {});
  s.reset("empty");
  s.shootArrow({ x: 560, y: floorY }, 1, "quake");
  step(s, 180);
  const deepest = s.profile.indexOf(Math.max(...s.profile)) * 10 + 5;
  const ball = s.part("ball", deepest, 170);
  step(s, 500);
  assert.ok(ball.position.y > floorY - 5);
  s.restore(save(s));
  assert.ok(s.surfaceY(deepest) > floorY + 25);
  s.reset("empty");
  const box = s.part("crate", 490, 298);
  s.shootArrow(box.position, 1, "blast");
  step(s, 180);
  assert.ok(Math.abs(box.position.x - 490) > 8 || Math.abs(box.angle) > 0.2);
  assert.equal(s.profile, null);
});
test("battle runners advance, freeze, breach the gate and restart", () => {
  const s = new DepthWorld();
  s.resetBattle();
  step(s, 100);
  assert.equal(s.battle.phase, "ready");
  s.startWave();
  step(s, 180);
  const bot = s.parts.find((b) => b.kind === "runner");
  assert.ok(bot.position.z > -10);
  s.step(bot);
  const frozen = bot.position.clone();
  step(s, 200);
  assert.deepEqual(bot.position, frozen);
  const data = save(s);
  s.restore(data);
  assert.deepEqual(save(s), data);
  step(s, 4600);
  assert.equal(s.battle.phase, "lost");
  assert.equal(s.battle.gate, 0);
  s.resetBattle();
  assert.equal(s.battle.gate, 3);
  assert.equal(s.terrain, null);
});
test("a robot falling into a crater counts as stopped, and three cleared waves win", () => {
  const s = new DepthWorld();
  s.resetBattle();
  s.crater(-2.7, -8.3);
  s.startWave();
  step(s, 450);
  assert.ok(s.battle.stopped >= 1);
  for (let i = 0; i < 200 && s.battle.phase !== "won"; i++) {
    if (s.battle.phase === "between") s.startWave();
    step(s, 90);
    for (const b of s.parts.filter((p) => p.kind === "runner")) s.defeat(b);
    assert.notEqual(s.battle.phase, "lost");
  }
  assert.equal(s.battle.stopped, 15);
  assert.equal(s.won, true);
});
