import assert from "node:assert/strict";
import test from "node:test";
import { HandTracker, gesture, mapHand } from "../dist/hands.js";

function landmarks(x = 0.5, y = 0.5, gap = 0.8, aspect = 4 / 3) {
  const joints = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6 }));
  joints[5] = { x: 0.5 - 0.1 / aspect, y: 0.6 };
  joints[17] = { x: 0.5 + 0.1 / aspect, y: 0.6 };
  joints[8] = { x, y };
  joints[4] = { x: x + (0.2 * gap) / aspect, y };
  return joints;
}
test("square motion in camera pixels stays square on wide and tall game surfaces", () => {
  for (const [w, h] of [
    [1000, 348],
    [490, 540],
    [1400, 350],
  ]) {
    for (const aspect of [4 / 3, 16 / 9, 9 / 16]) {
      const bounds = { x: 8, y: -30, width: w, height: h };
      const map = (x, y) => mapHand({ x, y }, aspect, bounds);
      const center = map(0.5, 0.5),
        moved = map(0.5 + 0.01 / aspect, 0.51);
      assert.ok(Math.abs(moved.x - center.x - (moved.y - center.y)) < 1e-6);
      assert.deepEqual(map(0, 0), { x: 8, y: -30 });
      assert.deepEqual(map(1, 1), { x: w + 8, y: h - 30 });
    }
  }
});
test("pinch is aspect-correct and the aim stays on the same fingertip", () => {
  for (const aspect of [4 / 3, 16 / 9, 9 / 16])
    for (const gap of [0.2, 0.8]) {
      const g = gesture(landmarks(0.26, 0.37, gap, aspect), false, aspect);
      assert.equal(g.pinched, gap < 0.3);
      assert.equal(g.x, 0.74);
      assert.equal(g.y, 0.37);
    }
});
test("a noisy frame cannot grab or release; a brief loss preserves a grip", () => {
  const tracker = new HandTracker();
  const sample = (t, gap) => tracker.sample(landmarks(0.5, 0.5, gap), 4 / 3, t);
  assert.equal(sample(0, 0.8).ready, true);
  assert.equal(sample(33, 0.2).pinched, false);
  assert.equal(sample(66, 0.8).pinched, false);
  assert.equal(sample(99, 0.2).pinched, false);
  assert.equal(sample(132, 0.2).pinched, true);
  assert.equal(sample(165, 0.52).pinched, true);
  assert.equal(sample(198, 0.37).pinched, true);
  tracker.miss();
  assert.equal(tracker.expire(300), false);
  assert.equal(sample(321, 0.36).pinched, true);
  assert.equal(tracker.expire(570), true);
  assert.equal(tracker.expire(600), false);
  assert.equal(sample(610, 0.2).ready, false);
  assert.equal(sample(670, 0.2).pinched, false);
  assert.equal(sample(720, 0.8).ready, true);
});
test("a tracking spike or relocation cannot trigger a fling", () => {
  const t = new HandTracker();
  const at = (time, x) => t.sample(landmarks(x, 0.5), 4 / 3, time);
  at(0, 0.2);
  assert.equal(at(33, 0.8), null);
  const back = at(66, 0.2);
  assert.equal(back.canFlick, false);
  assert.ok(Math.abs(back.x - 0.8) < 0.001);
  assert.equal(at(100, 0.8), null);
  assert.equal(at(133, 0.81).relocated, true);
});
test("stationary jitter shrinks while deliberate movement remains responsive", () => {
  const t = new HandTracker();
  const asp = 4 / 3,
    time = 1000 / 30;
  let rawSq = 0,
    filteredSq = 0;
  for (let i = 0; i < 90; i++) {
    const noise = 0.004 * Math.sin(i * 2.1);
    const g = t.sample(landmarks(0.4 + noise, 0.5), asp, i * time);
    if (i >= 10) {
      rawSq += noise ** 2;
      filteredSq += (g.x - 0.6) ** 2;
    }
  }
  const reduction = 1 - Math.sqrt(filteredSq / rawSq);
  assert.ok(reduction > 0.65, "stationary jitter reduction " + reduction);
  let g;
  for (let i = 0; i < 8; i++)
    g = t.sample(landmarks(0.4 + i * 0.03, 0.5), asp, (90 + i) * time);
  assert.ok(
    Math.abs(g.x - 0.39) < 0.023,
    "end-of-sweep lag " + Math.abs(g.x - 0.39),
  );
  console.log(
    "Synthetic stationary jitter RMS reduction:",
    Math.round(100 * reduction) + "%",
  );
});
