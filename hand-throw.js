// Estimate release speed from a short window of timed palm-size measurements.
// Log size makes the same fractional approach work at different starting distances.
export class HandThrow {
  samples = [];
  reset() {
    this.samples = [];
  }
  sample(time, span, x, y) {
    if (!Number.isFinite(span) || span <= 0) return;
    const previous = this.samples.at(-1);
    if (previous && time - previous.time > 140) this.reset();
    if (previous && previous.time === time) this.samples.pop();
    this.samples.push({ time, depth: Math.log(span), x, y });
    this.samples = this.samples.filter((s) => time - s.time <= 400);
  }
  velocity(releaseAt) {
    const recent = this.samples.filter(
      (s) => releaseAt >= s.time && releaseAt - s.time <= 145,
    );
    const first = recent[0],
      end = recent.at(-1);
    if (
      !first ||
      (recent.length < 3 && end.time - first.time < 70) ||
      end.time - first.time < 40 ||
      releaseAt - end.time > 75
    )
      return { x: 0, y: 0, z: 0 };
    // The median of separated sample-pair slopes rejects isolated depth spikes.
    const slopes = { depth: [], x: [], y: [] };
    for (let i = 0; i < recent.length; i++)
      for (let j = i + 1; j < recent.length; j++) {
        const a = recent[i],
          b = recent[j],
          dt = (b.time - a.time) / 1000;
        if (dt < 0.038) continue;
        for (const key of Object.keys(slopes))
          slopes[key].push((b[key] - a[key]) / dt);
      }
    function rate(axis) {
      const a = slopes[axis].sort((x, y) => x - y),
        mid = Math.floor(a.length / 2);
      return a.length ? (a[mid] + a[Math.floor((a.length - 1) / 2)]) / 2 : 0;
    }
    const forward = Math.min(19, Math.max(0, rate("depth") - 0.14) * 9);
    const lateral = Math.max(-8, Math.min(8, rate("x")));
    const lift = Math.max(-5, Math.min(7, rate("y")));
    return {
      x: Math.abs(lateral) > 0.45 ? lateral : 0,
      y: Math.max(
        -5,
        Math.min(8, (Math.abs(lift) > 0.45 ? lift : 0) + forward * 0.36),
      ),
      z: -forward,
    };
  }
}
