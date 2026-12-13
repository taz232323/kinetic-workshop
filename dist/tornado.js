// A cast travels along one lane. Its hit list lasts for the entire pass.
const travel = 2.8,
  recharge = 7;
export const spinTime = 0.72;
export class Tornado {
  constructor(saved) {
    this.age = saved?.age ?? recharge;
    this.lane = saved?.lane ?? 0;
    this.hit = new WeakSet();
  }
  get wait() {
    return Math.max(0, recharge - this.age);
  }
  get active() {
    return this.age < travel;
  }
  get progress() {
    return Math.min(1, this.age / travel);
  }
  get scale() {
    return Math.min(
      1,
      0.25 + this.age / 0.23,
      0.25 + (travel - this.age) / 0.28,
    );
  }
  cast(lane = 0) {
    if (this.wait) return false;
    this.age = 0;
    this.lane = Math.max(-4.6, Math.min(4.6, lane));
    this.hit = new WeakSet();
    return true;
  }
  step(dt) {
    this.age = Math.min(recharge, this.age + dt);
  }
  get x() {
    return this.lane + 0.32 * Math.sin(this.progress * 2 * Math.PI);
  }
  z(layout) {
    return layout.front - 0.65 - this.progress * (layout.length - 1.3);
  }
  radius(height) {
    return (0.85 + 0.31 * Math.max(0, height)) * this.scale;
  }
  catches(b, distance, height, padding) {
    if (
      height < -0.8 ||
      height > 4.9 * this.scale + padding ||
      distance > this.radius(height) + padding ||
      this.hit.has(b)
    )
      return false;
    this.hit.add(b);
    return true;
  }
  snapshot() {
    return { age: this.age, lane: this.lane };
  }
}
