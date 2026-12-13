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
test("a shockwave excavates a 3D collision surface that survives save and load", () => {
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
  assert.ok(bot.position.z > s.layout.back + 3.5);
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
  assert.equal(s.battle.stopped, 17);
  assert.equal(s.won, true);
});

test("separate craters recover locally and an overlapping strike refreshes only the disturbed ground", () => {
  const s = new DepthWorld();
  s.crater(-3, 0);
  s.crater(3, 0);
  step(s, 960);
  assert.equal(s.terrain[6][16], -1.85);
  step(s, 180);
  assert.ok(Math.abs(s.terrain[6][16] + 0.925) < 1e-6);
  s.crater(3, 0);
  const copy = new DepthWorld();
  copy.restore(save(s));
  for (const yard of [s, copy]) {
    step(yard, 180);
    assert.equal(yard.terrain[6][16], 0);
    assert.equal(yard.terrain[18][16], -2.4);
    step(yard, 1140);
    assert.equal(yard.terrain, null);
    assert.equal(yard.ground, yard.flatGround);
    assert.equal(
      yard.world.bodies.filter((b) => b === yard.flatGround).length,
      1,
    );
  }
});

test("loose and frozen pieces rise safely with recovering ground in both engines", () => {
  for (const frozen of [false, true]) {
    const s = new DepthWorld();
    s.crater(0, 0);
    const ball = s.add("ball", [0, 0.7, 0]);
    step(s, 950);
    assert.ok(ball.position.y < -1);
    for (let i = 0; i < 500; i++) s.step(frozen ? ball : null);
    assert.equal(s.terrain, null);
    assert.ok(Math.abs(ball.position.y - 0.48) < 0.03);
    const side = new Sandbox(1000, () => {});
    side.reset("empty");
    side.shootArrow({ x: 580, y: 320 }, 1, "quake");
    step(side, 170);
    const x = side.profile.indexOf(Math.max(...side.profile)) * 10 + 5;
    const b = side.part("ball", x, 220);
    step(side, 680);
    assert.ok(b.position.y > floorY);
    for (let i = 0; i < 670; i++) side.step(frozen ? b : null);
    assert.equal(side.profile, null);
    assert.deepEqual(side.floorBodies, [side.flatFloor]);
    assert.ok(Math.abs(b.position.y - (floorY - 23)) < 1);
  }
});
test("old crater saves start recovering and current saves retain partially filled side-view pits", () => {
  const side = new Sandbox(1000, () => {});
  side.reset("empty");
  side.shootArrow({ x: 580, y: 320 }, 1, "quake");
  step(side, 150);
  const old = save(side);
  delete old.recovery;
  side.restore(old);
  step(side, 1080);
  const midway = save(side);
  assert.ok(Math.max(...midway.profile) < 30);
  side.restore(midway);
  assert.deepEqual(save(side), midway);
  step(side, 240);
  assert.equal(side.profile, null);
  const yard = new DepthWorld();
  yard.crater(0, 0);
  const legacy = save(yard);
  delete legacy.recovery;
  yard.restore(legacy);
  step(yard, 1320);
  assert.equal(yard.terrain, null);
});
test("wave one fields three robot types with different ground speed and armor", () => {
  const s = new DepthWorld();
  s.resetBattle();
  s.startWave();
  step(s, 1040);
  const bots = s.parts.filter((b) => b.kind === "runner"),
    bot = (t) => bots.find((b) => b.variant === t);
  assert.ok(bot("scout").velocity.z > bot("striker").velocity.z * 1.4);
  assert.ok(bot("striker").velocity.z > bot("bulwark").velocity.z * 1.35);
  for (const [type, hp] of [
    ["scout", 1],
    ["striker", 2],
    ["bulwark", 4],
  ]) {
    const b = bot(type);
    assert.equal(b.health, hp);
    for (let i = 1; i <= hp; i++) {
      s.resolveShot(
        { arrowType: "foam" },
        { body: b, point: b.position.clone() },
      );
      assert.equal(b.health, hp - i);
      assert.equal(s.parts.includes(b), i < hp);
    }
  }
  assert.equal(s.battle.stopped, 3);
});
test("a Bulwark survives one Blast and its last armor point persists until a Foam arrow hits", () => {
  const s = new DepthWorld();
  s.resetBattle();
  const heavy = s.piece("runner", [0, 1, -4], 0, "bulwark");
  s.shootArrow(heavy.position, 1, "blast");
  step(s, 150);
  assert.equal(heavy.health, 1);
  assert.ok(s.parts.includes(heavy));
  s.restore(save(s));
  const survivor = s.parts.find((p) => p.kind === "runner");
  assert.equal(survivor.variant, "bulwark");
  assert.equal(survivor.health, 1);
  s.resolveShot(
    { arrowType: "foam" },
    { body: survivor, point: survivor.position.clone() },
  );
  assert.equal(s.battle.stopped, 1);
});

test("a Bulwark breach does double damage and an overrun gate stops at zero", () => {
  for (const [variant, initial, after] of [
    ["scout", 3, 2],
    ["striker", 3, 2],
    ["bulwark", 3, 1],
    ["bulwark", 1, 0],
  ]) {
    const s = new DepthWorld();
    s.resetBattle();
    s.startWave();
    s.battle.gate = initial;
    s.piece("runner", [0, 1, 6.1], 0, variant);
    s.step();
    assert.equal(s.battle.gate, after);
    assert.equal(s.battle.phase, after ? "active" : "lost");
  }
});

test("Skimmers cross pits in the air and fall to one Foam hit", () => {
  const s = new DepthWorld();
  s.resetBattle();
  s.startWave();
  s.battle.remaining = 0;
  const flyer = s.piece("runner", [0, 2.45, -12.3], 0, "skimmer");
  s.crater(0, -10);
  step(s, 450);
  assert.ok(flyer.position.z > -8 && flyer.position.y > 2);
  s.resolveShot({ arrowType: "foam" }, { body: flyer, point: flyer.position });
  assert.equal(s.battle.stopped, 1);
});

test("Vipers weave at ground level, retain damage on reload and can fall into pits", () => {
  const s = new DepthWorld();
  s.resetBattle();
  s.startWave();
  s.battle.remaining = 0;
  const snake = s.piece("runner", [0, 0.27, -12.3], 0, "viper");
  const xs = [];
  for (let i = 0; i < 440; i++) {
    s.step();
    xs.push(snake.position.x);
  }
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.85);
  assert.ok(snake.position.y > 0.2 && snake.position.y < 0.32);
  s.resolveShot({ arrowType: "foam" }, { body: snake, point: snake.position });
  s.restore(save(s));
  const survivor = s.parts.find((p) => p.variant === "viper");
  assert.equal(survivor.health, 1);
  s.crater(survivor.position.x, survivor.position.z);
  step(s, 120);
  assert.equal(s.battle.stopped, 1);
});

test("the 22 m battle field supports far-edge craters and preserves older 20 m crater timers", () => {
  const s = new DepthWorld();
  assert.equal(s.layout.length, 20);
  s.crater(1, -8);
  step(s, 1020);
  const legacy = save(s);
  legacy.key = "battle";
  s.restore(legacy);
  assert.equal(s.layout.length, 22);
  assert.equal(s.terrain[14][32], legacy.terrain[14][32]);
  s.crater(-2, -13);
  const ball = s.add("ball", [-2, 0.55, -13]);
  step(s, 300);
  assert.equal(s.terrain[14][32], 0);
  assert.ok(s.terrain[8][42] < -1 && ball.position.y < -0.6);
  step(s, 1020);
  assert.equal(s.terrain, null);
});

test("flood front reaches enemies and crates in sequence and respects frozen bodies", () => {
  const s = new DepthWorld();
  s.resetBattle();
  s.startWave();
  s.battle.remaining = 0;
  const near = s.piece("runner", [0, 0.84, 3], 0, "striker");
  const far = s.add("crate", [1, 0.7, -8]);
  const ice = s.add("ball", [3, 0.48, 0]);
  s.setFrost(ice, 4);
  assert.ok(s.flood.cast());
  assert.equal(s.flood.cast(), false);
  step(s, 92);
  assert.ok(near.velocity.z < -2);
  assert.ok(Math.abs(far.position.z + 8) < 0.02);
  const snap = save(s);
  s.restore(snap);
  assert.equal(s.flood.age, snap.floodAge);
  step(s, 185);
  assert.ok(
    s.parts.find(
      (b) => b.kind === "crate" && b.position.x > 0 && b.position.x < 2,
    ).position.z < -8.5,
  );
  assert.equal(s.parts.find((b) => b.kind === "ball").position.z, 0);
  step(s, 450);
  assert.ok(s.flood.cast());
});
test("a side-view flood lifts and carries a ball across the map", () => {
  const s = new Sandbox(1000, () => {});
  s.reset("empty");
  const b = s.part("ball", 230, floorY - 23);
  assert.ok(s.flood.cast());
  step(s, 115);
  assert.ok(b.position.x > 302);
  assert.ok(b.position.y < floorY - 29);
  s.restore(save(s));
  assert.ok(s.flood.active);
  step(s, 200);
  assert.equal(s.flood.active, false);
});

test("the funnel deals one hit to each enemy type and throws survivors back", () => {
  for (const variant of ["scout", "striker", "bulwark", "viper", "skimmer"]) {
    const s = new DepthWorld();
    s.resetBattle();
    const y = variant === "skimmer" ? 2.45 : 0.85;
    const body = s.piece("runner", [0, y, 3], 0, variant),
      hp = body.health;
    const outside = s.piece("runner", [-4.9, 1, 3], 0, "bulwark");
    if (variant === "skimmer") s.setFrost(body, 4);
    assert.ok(s.tornado.cast());
    let n = 0;
    while (body.health === hp && n++ < 100) s.step();
    assert.equal(body.health, hp - 1, variant);
    assert.ok(body.spinLeft > 0 && body.velocity.z < -4);
    assert.equal(outside.health, 4);
    const z = body.position.z;
    step(s, 12);
    assert.ok(body.position.z < z - 0.25);
    const snap = save(s);
    s.restore(snap);
    assert.deepEqual(save(s), snap);
    const same = s.parts.find((b) => b.variant === variant);
    // Move it back into the funnel after reload: the same cast has already hit it.
    same.position.set(s.tornado.x, 1, s.tornado.z(s.layout));
    s.step();
    assert.equal(same.health, hp - 1);
    step(s, 100);
    assert.equal(s.battle.stopped, hp === 1 ? 1 : 0);
    assert.equal(s.parts.includes(same), hp > 1);
  }
});
test("a second tornado can damage the same enemy after recharge", () => {
  const s = new DepthWorld();
  s.resetBattle();
  const b = s.piece("runner", [1, 1, 2], 0, "bulwark");
  for (const remaining of [3, 2]) {
    b.position.set(1, 1, 2);
    b.velocity.setZero();
    assert.ok(s.tornado.cast(1));
    assert.equal(s.tornado.cast(), false);
    step(s, 850);
    assert.equal(b.health, remaining);
  }
});
test("the side-view tornado spins and throws loose pieces and persists its hit list", () => {
  const s = new Sandbox(1000, () => {});
  s.reset("empty");
  const b = s.part("crate", 270, 295);
  s.tornado.cast();
  let n = 0;
  while (!s.tornado.hit.has(b) && n++ < 140) s.step();
  assert.ok(b.velocity.x > 5 && b.angularVelocity < -0.1);
  s.restore(save(s));
  assert.ok(s.tornado.hit.has(s.bodies[0]));
});
