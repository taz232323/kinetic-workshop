import assert from "node:assert/strict";
import test from "node:test";
import Matter from "../dist/vendor/matter.min.js";

globalThis.Matter = Matter;
const { Sandbox } = await import("../dist/physics.js");

function yard(scene, width = 1000) {
  const world = new Sandbox(width, () => {});
  world.reset(scene);
  return world;
}
function run(world, frames) {
  for (let frame = 0; frame < frames; frame++) world.step();
}

test("the untouched tower stands and a grabbed dummy comes off its hoist", () => {
  const world = yard("wreck");
  run(world, 720);
  const roof = world.bodies.find((b) => b.plugin.art.target === "roof");
  assert.ok(roof.position.y < 140);
  const torso = world.bodies.find((b) => b.label === "torso");
  assert.ok(world.grab(torso.position));
  assert.equal(world.tether, null);
  world.move({ x: 520, y: 80 });
  run(world, 60);
  assert.ok(torso.position.x > 400);
});

for (const width of [490, 1000]) {
  test("one flick can complete the domino run at width " + width, () => {
    const world = yard("domino", width);
    run(world, 240);
    const first = world.bodies.find((b) => b.label === "domino");
    const x = first.position.x;
    assert.ok(
      world.flick({ x: x - 30, y: 265 }, { x: x + 4, y: 265 }, 25, 1000),
    );
    run(world, 900);
    assert.equal(world.tipped.size, 10);
    assert.ok(world.won);
  });
}

test("a saved target still recognizes a hit after loading", () => {
  const world = yard("empty");
  world.marked = world.part("crate", 500, 298);
  world.part("ball", 380, 297);
  const data = JSON.parse(JSON.stringify(world.snapshot()));
  world.restore(data);
  const ball = world.bodies.find((b) => b.label === "ball");
  world.armed = true;
  Matter.Body.setVelocity(ball, { x: 15, y: 0 });
  run(world, 120);
  assert.ok(world.won);
});

test("reloading restores a rotated dummy's pose, joint limits and hoist", () => {
  const world = yard("wreck");
  run(world, 255);
  const before = world.snapshot();
  world.restore(structuredClone(before));
  const after = world.snapshot();
  assert.equal(after.links.length, before.links.length);
  for (let i = 0; i < after.links.length; i++) {
    const a = after.links[i],
      b = before.links[i];
    assert.equal(a.rest, b.rest);
    for (const key of ["pa", "pb"])
      assert.ok(
        Matter.Vector.magnitude(Matter.Vector.sub(a[key], b[key])) < 1e-7,
      );
  }
  assert.ok(world.tether);
});

test("the claw can catch a narrow piece by its edge without grabbing a distant body", () => {
  const world = yard("empty"),
    beam = world.part("beam", 350, 180);
  Matter.Body.setAngle(beam, Math.PI / 4);
  const edge = Matter.Vector.add(
    beam.position,
    Matter.Vector.rotate({ x: 0, y: 13 }, beam.angle),
  );
  assert.equal(world.hit(edge), undefined);
  assert.ok(world.grab(edge, 8));
  assert.equal(world.drag.bodyB, beam);
  assert.ok(Matter.Vector.magnitude(world.drag.pointB) < 10);
  world.release();
  assert.equal(world.grab({ x: 500, y: 80 }, 8), false);
});

for (const scene of ["wreck", "domino", "moon", "empty"]) {
  test(scene + " freezes, saves, thaws and burns a side-view part", () => {
    const s = yard(scene),
      ball = s.part("ball", 600, 45);
    Matter.Body.setVelocity(ball, { x: 4, y: 1 });
    s.step(ball);
    const at = { ...ball.position };
    run(s, 240);
    assert.deepEqual(ball.position, at);
    assert.ok(s.hit(at) === ball && s.bodies.includes(ball));
    s.laserMode = "burn";
    const data = JSON.parse(JSON.stringify(s.snapshot()));
    s.restore(data);
    const reloaded = s.hit(at);
    assert.ok(reloaded.isStatic && reloaded.frost > 1.9);
    assert.equal(s.laserMode, "burn");
    for (let i = 0; i < 35; i++) s.step(reloaded);
    assert.ok(!reloaded.isStatic && reloaded.heat > 0);
    for (let i = 0; i < 160; i++) s.step(reloaded);
    assert.ok(!s.bodies.includes(reloaded));
  });
}
test("frozen side-view ragdolls stay finite, and grabbing a limb thaws the whole group", () => {
  const s = yard("wreck");
  const held = s.bodies.find((b) => b.label === "head");
  const group = s.related(held);
  s.step(held);
  run(s, 300);
  assert.ok(group.every((b) => b.isStatic && Number.isFinite(b.angle)));
  assert.ok(s.grab(held.position));
  assert.ok(group.every((b) => !b.isStatic));
  s.release();
  run(s, 30);
  assert.ok(group.every((b) => Number.isFinite(b.position.x)));
});
test("side-view arrows fly through the simulation, hit a marked crate and survive saving", () => {
  for (const scene of ["empty", "moon"]) {
    const s = yard(scene);
    const target = s.piece("crate", 250, 290, { w: 40, h: 60 });
    s.marked = target;
    s.shootArrow(target.position, 0.85);
    s.step();
    const data = JSON.parse(JSON.stringify(s.snapshot()));
    s.restore(data);
    assert.ok(s.bodies.find((b) => b.label === "arrow").airborne);
    run(s, 130);
    assert.equal(s.won, true);
  }
});
