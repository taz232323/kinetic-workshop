export const arrowTypes = {
  foam: { label: "Foam", full: 900, minimum: 0, color: "#ea9853" },
  blast: { label: "Blast", full: 1500, minimum: 1500, color: "#ff6847" },
  quake: { label: "Shockwave", full: 2200, minimum: 2200, color: "#8964ff" },
};
export function drawState(type, elapsed, hand = false) {
  const spec = arrowTypes[type];
  return {
    charge: Math.min(1, Math.max(0, elapsed / spec.full)),
    ready: elapsed >= (spec.minimum || (hand ? 320 : 0)),
  };
}
export function craterDepth(distance, radius, depth) {
  return depth * Math.max(0, 1 - (distance / radius) ** 2);
}
export function ageBursts(bursts, dt) {
  for (const b of bursts) b.age += dt;
  while (bursts.length && bursts[0].age > 0.65) bursts.shift();
}
