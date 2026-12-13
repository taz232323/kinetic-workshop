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
