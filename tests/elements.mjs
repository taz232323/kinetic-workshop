import test from "node:test";
import assert from "node:assert/strict";
import { DepthWorld } from "../dist/yard-physics.js";
import { ElementGesture, castElement, spirits } from "../dist/elements.js";
function yard() {
  const s = new DepthWorld();
  s.resetBattle(true);
  s.startWave();
  s.battle.remaining = 0;
  return s;
}
function step(s, n) {
  for (let i = 0; i < n; i++) s.step();
}
function spawn(s, v, x = 0, y = 1, z = -3) {
  return s.piece("runner", [x, y, z], 0, v);
}
test("all three elemental waves spawn spirits and award a gate victory", () => {
  const s = yard();
  s.resetBattle(true);
  let seen = new Set();
  for (let wave = 1; wave <= 3; wave++) {
    s.startWave();
    for (let i = 0; i < 3600 && s.battle.phase === "active"; i++) {
      s.step();
      for (const b of s.parts.filter((b) => b.kind === "runner")) {
        seen.add(b.variant);
        s.defeat(b);
      }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(spirits).sort());
  assert.equal(s.battle.stopped, 17);
  assert.equal(s.battle.phase, "won");
  s.resetBattle();
  assert.equal(s.elements, null);
  s.startWave();
  s.step();
  assert.equal(s.parts.at(-1).variant, "scout");
});
test("fire travels before impact, splashes and reloads mid-flight; earth erupts only under grounded enemies", () => {
  const s = yard();
  const hart = spawn(s, "hart"),
    moth = spawn(s, "kiln", 0.3, 2.5);
  assert.ok(castElement(s, "fire", hart.position));
  assert.equal(castElement(s, "fire", hart.position), false);
  step(s, 6);
  assert.equal(hart.health, 5);
  const copy = new DepthWorld();
  copy.restore(s.snapshot());
  step(copy, 95);
  step(s, 95);
  assert.equal(s.parts.find((b) => b.variant === "hart").health, 1);
  assert.equal(copy.parts.find((b) => b.variant === "hart").health, 1);
  const flying = spawn(s, "kite", hart.position.x + 1, 2.6, hart.position.z);
  castElement(s, "earth", hart.position);
  step(s, 5);
  assert.equal(hart.health, 1);
  step(s, 20);
  assert.equal(hart.health, 0);
  assert.equal(flying.health, 2);
});
test("water suspends a spirit, survives a save and pops once; wind moves it in the chosen direction", () => {
  const s = yard();
  const b = spawn(s, "hart"),
    z = b.position.z;
  castElement(s, "water", b.position);
  step(s, 100);
  assert.ok(b.pearl > 0.4 && b.position.y > 1.7);
  assert.ok(Math.abs(z - b.position.z) < 0.1);
  const copy = new DepthWorld();
  copy.restore(s.snapshot());
  step(copy, 180);
  assert.equal(b.health, 3);
  assert.equal(copy.parts[0].health, 1);
  for (const sign of [-1, 1]) {
    const w = yard(),
      actor = spawn(w, "hart"),
      miss = spawn(w, "bell", 5);
    castElement(w, "wind", actor.position, sign);
    step(w, 45);
    assert.ok(actor.position.x * sign > 1);
    assert.ok(actor.lane * sign > 2.5);
    assert.equal(actor.health, 3);
    assert.equal(miss.lane, 5);
    assert.equal(miss.stun, 0);
  }
});
test("holds and swipes cast different elements with either swipe direction, once per pose", () => {
  for (const [pose, dx, expect] of [
    ["palm", 0, "fire"],
    ["fist", 0, "earth"],
    ["palm", -0.18, "wind"],
    ["palm", 0.18, "wind"],
    ["pair", -0.18, "water"],
    ["pair", 0.18, "water"],
  ]) {
    const g = new ElementGesture(),
      casts = [];
    for (let i = 0; i < 35; i++) {
      const cast = g.sample(
        pose,
        { x: 0.5 + dx * Math.min(1, i / 9), y: 0.5 },
        1,
        i * 32,
      );
      if (cast) casts.push(cast);
    }
    assert.equal(casts.length, 1);
    assert.equal(casts[0].type, expect);
    if (dx) {
      assert.equal(casts[0].direction, Math.sign(dx));
      assert.equal(casts[0].point.x, 0.5);
    }
  }
  const g = new ElementGesture();
  for (let i = 0; i < 8; i++)
    assert.equal(g.sample("fist", { x: 0.5, y: 0.5 }, 1, i * 30), null);
  assert.equal(g.sample("fist", { x: 0.5, y: 0.5 }, 1, 780, true), null);
});

test("a quarter-second hold fires; moving into a swipe still selects wind", () => {
  const p = { x: 0.5, y: 0.5 };
  for (const [pose, type] of [
    ["palm", "fire"],
    ["fist", "earth"],
  ]) {
    const g = new ElementGesture();
    for (let now = 0; now < 240; now += 30)
      assert.equal(g.sample(pose, p, 1, now), null);
    assert.equal(g.sample(pose, p, 1, 240)?.type, type);
  }
  const g = new ElementGesture();
  g.sample("palm", p, 1, 0);
  g.sample("palm", { x: 0.55, y: 0.5 }, 1, 40);
  assert.equal(g.sample("palm", { x: 0.6, y: 0.5 }, 1, 80)?.type, "wind");
});
test("Faultline can stop a fresh cluster of Harts and shows a single impact for each", () => {
  const s = yard();
  spawn(s, "hart", -1.6, 1, -3);
  spawn(s, "hart", 1.6, 1, -3);
  const outside = spawn(s, "hart", 4.5, 1, -3);
  castElement(s, "earth", { x: 0, y: 0, z: -3 });
  step(s, 14);
  assert.equal(s.battle.stopped, 2);
  assert.equal(outside.health, 5);
  assert.deepEqual(
    s.elements.effects.filter((e) => e.type === "hit").map((e) => e.amount),
    [5, 5],
  );
});
