import test from "node:test";
import assert from "node:assert/strict";
import { HandThrow } from "../dist/hand-throw.js";
import { HandTracker } from "../dist/hands.js";
import { DepthWorld } from "../dist/yard-physics.js";
import { Vec3 } from "../dist/vendor/cannon-es.js";

function release(rise, duration, span = 0.17, gap = 0) {
  const motion = new HandThrow();
  for (let i = 0; i <= 8; i++)
    motion.sample((i * duration) / 8, span * Math.exp((rise * i) / 8), 0, 0.8);
  return motion.velocity(duration + gap);
}
function landing(v) {
  const s = new DepthWorld();
  s.reset(false);
  const b = s.add("ball", [0, 1, 6]);
  s.hold(b, b.position);
  s.release(new Vec3(v.x, v.y, v.z));
  for (let i = 0; i < 300; i++) {
    s.step();
    if (b.position.y < 0.482 && b.velocity.y < 0) return 6 - b.position.z;
  }
  throw Error("Ball did not land");
}
test("the same forward stroke performed faster launches farther", () => {
  const slow = release(0.24, 480),
    fast = release(0.24, 190);
  assert.ok(fast.z < slow.z && slow.z < 0);
  assert.ok(landing(fast) > landing(slow) + 2);
  assert.ok(Math.abs(fast.z - release(0.24, 190, 0.31).z) < 1e-8);
});
test("steady, receding, stale and interrupted hands cannot generate a forward throw", () => {
  for (const v of [
    release(0, 240),
    release(-0.3, 240),
    release(0.28, 240, 0.18, 220),
  ])
    assert.equal(Math.abs(v.z), 0);
  const motion = new HandThrow();
  for (const [t, span] of [
    [0, 0.18],
    [35, 0.19],
    [70, 0.2],
    [105, 0.22],
    [250, 0.3],
    [285, 0.3],
  ])
    motion.sample(t, span, 0, 0.8);
  assert.equal(motion.velocity(285).z, 0);
});

function palm(side = "Right", back = false) {
  // In raw image space the right palm has negative wrist/index/pinky winding.
  const sign = (side === "Right" ? 1 : -1) * (back ? -1 : 1);
  const pts = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 }));
  for (const [i, dx] of [
    [5, 0.085],
    [9, 0.028],
    [13, -0.033],
    [17, -0.085],
  ]) {
    for (let j = 0; j <= 3; j++)
      pts[i + j] = { x: 0.5 + dx * sign, y: 0.51 - j * 0.063, z: 0 };
  }
  pts[4] = { x: 0.5 + 0.19 * sign, y: 0.51, z: 0 };
  return pts;
}
test("front-facing open palms on either hand light the laser; fist, pinch and back turn it off", () => {
  for (const side of ["Left", "Right"]) {
    const tracker = new HandTracker(),
      open = palm(side);
    let time = 0;
    const frames = (pts, n) => {
      let g;
      for (let i = 0; i < n; i++)
        g = tracker.sample(pts, 1, (time += 33), side);
      return g;
    };
    assert.equal(frames(open, 1).laser, null);
    assert.ok(frames(open, 5).laser);
    const moved = open.map((p) => ({ ...p, x: p.x + 0.1 }));
    assert.ok(frames(moved, 6).laser.x < 0.43);
    const curled = open.map((p) => ({ ...p }));
    for (const i of [8, 12, 16, 20]) curled[i].y = 0.61;
    assert.equal(frames(curled, 5).laser, null);
    assert.equal(frames(palm(side, true), 6).laser, null);
    assert.ok(frames(open, 6).laser);
    const pinch = open.map((p) => ({ ...p }));
    pinch[4] = { ...pinch[8] };
    assert.equal(frames(pinch, 1).laser, null);
    assert.equal(frames(pinch, 3).pinched, true);
    assert.equal(frames(open, 1).pinched, true);
    const released = frames(open, 1);
    assert.equal(released.releaseAt, time - 33);
  }
});

function folded(hand, ...tips) {
  const pts = hand.map((p) => ({ ...p }));
  for (const i of tips) {
    pts[i].y = pts[i - 3].y + 0.045;
    pts[i].z = -0.036;
  }
  return pts;
}
for (const side of ["Left", "Right"]) {
  test(
    side +
      " hand draws with index and pinky, then fires exactly once on a confirmed pinky curl",
    () => {
      const tracker = new HandTracker(),
        open = palm(side),
        horns = folded(open, 12, 16),
        point = folded(horns, 20);
      let t = 0;
      const hold = (points, n) =>
        Array.from({ length: n }, () =>
          tracker.sample(points, 1, (t += 32), side),
        );
      hold(open, 7);
      for (const g of hold(horns, 12)) {
        assert.ok(g.bow);
        assert.equal(g.laser, null);
        assert.equal(g.pinched, false);
        assert.equal(g.canFlick, false);
      }
      assert.equal(hold(point, 1)[0].bow.fire, false);
      const result = hold(point, 20);
      assert.equal(result.filter((g) => g.bow?.fire).length, 1);
      assert.equal(result.find((g) => g.bow?.fire).bow.ready, true);
      assert.equal(hold(horns, 32).at(-1).bow.charge, 1);
      assert.equal(
        hold(open, 7).some((g) => g.bow?.fire),
        false,
      );
      assert.ok(hold(open, 1)[0].laser);
    },
  );
}
test("pinch, peace sign, fist, brief bow poses and tracking loss cannot shoot", () => {
  const open = palm(),
    horns = folded(open, 12, 16),
    point = folded(horns, 20),
    pinch = horns.map((p) => ({ ...p }));
  pinch[4] = { ...pinch[8] };
  for (const interrupted of [
    pinch,
    folded(open, 16, 20),
    folded(open, 8, 12, 16, 20),
    open,
    null,
  ]) {
    const tracker = new HandTracker();
    let t = 0;
    const hold = (pts, n) =>
      Array.from({ length: n }, () =>
        tracker.sample(pts, 1, (t += 32), "Right"),
      );
    hold(open, 8);
    hold(horns, 7);
    assert.equal(
      hold(point, 6).some((g) => g.bow?.fire),
      false,
    );
    hold(horns, 20);
    if (interrupted)
      assert.equal(
        hold(interrupted, 5).some((g) => g.bow?.fire),
        false,
      );
    else tracker.miss();
    assert.equal(
      hold(point, 12).some((g) => g.bow?.fire),
      false,
    );
  }
});

test("either hand can cast a flood with a sideways sweep or a wrist wave", () => {
  for (const side of ["Left", "Right"])
    for (const wrist of [false, true]) {
      const tracker = new HandTracker(),
        base = palm(side),
        out = [];
      for (let i = 0; i < 46; i++) {
        const motion =
          (side === "Left" ? -1 : 1) * Math.max(0, 1 - Math.abs(i - 30) / 7);
        const points = base.map((p) => {
          if (!wrist) return { ...p, x: p.x + 0.22 * motion };
          const a = motion * 0.55,
            dx = p.x - 0.5,
            dy = p.y - 0.7;
          return {
            ...p,
            x: 0.5 + dx * Math.cos(a) - dy * Math.sin(a),
            y: 0.7 + dx * Math.sin(a) + dy * Math.cos(a),
          };
        });
        out.push(tracker.sample(points, 1, i * 33, side));
      }
      const casts = out.filter((g) => g?.flood);
      assert.equal(casts.length, 1);
      assert.equal(casts[0].laser, null);
      assert.equal(casts[0].bow, null);
    }
});
test("jitter, one-way motion and tracking gaps don't cast a flood", () => {
  for (const pattern of ["jitter", "swipe", "gap", "spike", "vertical"]) {
    const tracker = new HandTracker(),
      base = palm(),
      casts = [];
    for (let i = 0; i < 28; i++) {
      let dx = 0.22 * Math.max(0, 1 - Math.abs(i - 12) / 8),
        dy = 0;
      if (pattern === "jitter") dx = 0.018 * Math.sin(i);
      if (pattern === "swipe") dx = Math.min(0.24, i * 0.017);
      if (pattern === "gap" && i === 12) tracker.miss();
      if (pattern === "spike") dx = i === 12 ? 0.2 : 0;
      if (pattern === "vertical") {
        dy = dx;
        dx = 0;
      }
      const g = tracker.sample(
        base.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
        1,
        33 * i,
        "Right",
      );
      if (g?.flood) casts.push(i);
    }
    assert.deepEqual(casts, [], pattern);
  }
});

test("a held V sign casts once per pose with either hand and resets after lost tracking", () => {
  for (const side of ["Left", "Right"]) {
    const tracker = new HandTracker(),
      open = palm(side),
      v = folded(open, 16, 20);
    let now = 0;
    const hold = (pose, count) =>
      Array.from({ length: count }, () =>
        tracker.sample(pose, 1, (now += 33), side),
      );
    hold(open, 5);
    assert.ok(hold(v, 10).every((g) => !g.tornado));
    tracker.miss();
    const frames = hold(v, 50);
    assert.ok(frames.slice(0, 15).every((g) => !g.tornado));
    assert.equal(frames.filter((g) => g.tornado).length, 1);
    assert.ok(
      frames.every((g) => !g.flood && !g.canFlick && !g.laser && !g.bow),
    );
    hold(open, 3);
    assert.equal(hold(v, 25).filter((g) => g.tornado).length, 1);
  }
});
