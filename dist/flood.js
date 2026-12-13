// One clock drives the visible crest, its contact zone and the recharge indicator.
const travelTime = 2.45,
  recharge = 6;
export class Flood {
  constructor(age = recharge) {
    this.age = Math.max(0, Math.min(recharge, age));
  }
  get active() {
    return this.age < travelTime;
  }
  get wait() {
    return Math.max(0, recharge - this.age);
  }
  cast() {
    if (this.wait) return false;
    this.age = 0;
    return true;
  }
  step(dt) {
    this.age = Math.min(recharge, this.age + dt);
  }
  get progress() {
    return Math.min(1, this.age / travelTime);
  }
  get height() {
    return Math.min(1, 0.08 + this.age / 0.26, (travelTime - this.age) / 0.36);
  }
  strength(offset, altitude) {
    if (!this.active || altitude > this.height + 0.06) return 0;
    return Math.max(0, 1 - Math.abs(offset) / 0.073) * this.height;
  }
}

// Require a quick trip out and back with an open palm. Distances are
// measured in image-height units so portrait and landscape behave alike.
export class WaveGesture {
  reset(p, now) {
    this.start = this.tip = p;
    this.since = now;
    this.direction = 0;
    this.approachSamples = 0;
    this.returning = false;
  }
  sample(p, now, threshold) {
    if (
      !this.start ||
      now - this.since > 850 ||
      Math.abs(p.y - this.start.y) > threshold * 0.92
    )
      this.reset(p, now);
    const dx = p.x - this.start.x;
    if (!this.direction) {
      if (Math.abs(dx) < threshold * 0.18) {
        this.since = now;
        this.approachSamples = 0;
      } else this.approachSamples++;
      if (Math.abs(dx) < threshold || this.approachSamples < 2) return false;
      this.direction = Math.sign(dx);
      this.tip = p;
    }
    const back = (this.tip.x - p.x) * this.direction;
    if (back < 0) this.tip = p;
    this.returning = back > threshold * 0.22;
    if (back < threshold || now - this.since < 140) return false;
    this.reset(p, now);
    return true;
  }
}
