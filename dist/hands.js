import { WaveGesture } from "./flood.js";
const clamp = (n) => Math.max(0, Math.min(1, n));
const alpha = (cutoff, dt) => 1 - Math.exp(-2 * Math.PI * cutoff * dt);

// The detector reports z relative to the wrist, in units of image width.
function bone(a, b, aspect) {
  return [(b.x - a.x) * aspect, b.y - a.y, ((b.z ?? 0) - (a.z ?? 0)) * aspect];
}
function magnitude(v) {
  return Math.hypot(...v);
}

export function palmPose(points, aspect, side) {
  if (
    !side ||
    ![0, 5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20].every((i) => points[i])
  )
    return false;
  const index = bone(points[0], points[5], aspect),
    pinky = bone(points[0], points[17], aspect);
  const normal = [
    index[1] * pinky[2] - index[2] * pinky[1],
    index[2] * pinky[0] - index[0] * pinky[2],
    index[0] * pinky[1] - index[1] * pinky[0],
  ];
  // Classify before mirroring the cursor. Opposite hands have opposite winding.
  const facing = (side === "Right" ? -1 : 1) * normal[2];
  if (facing <= 0.52 * magnitude(normal)) return false;
  return [5, 9, 13, 17].every((i) => {
    const lower = bone(points[i], points[i + 1], aspect),
      upper = bone(points[i + 1], points[i + 3], aspect);
    const dot = lower.reduce((sum, n, j) => sum + n * upper[j], 0);
    return (
      dot > 0.44 * magnitude(lower) * magnitude(upper) &&
      magnitude(bone(points[0], points[i + 3], aspect)) >
        1.12 * magnitude(bone(points[0], points[i + 1], aspect))
    );
  });
}
// Compare joint angles and fingertip reach in hand space. The shape works
// for either hand and remains the same when the player tilts their wrist.
function fingerShape(points, i, aspect) {
  if (![i, i + 1, i + 3].every((k) => points[k])) return "unclear";
  const base = bone(points[i], points[i + 1], aspect);
  const tip = bone(points[i + 1], points[i + 3], aspect);
  const length = magnitude(base) * magnitude(tip);
  if (length < 0.00001) return "unclear";
  const bend = base.reduce((sum, n, j) => sum + n * tip[j], 0) / length;
  const reach =
    magnitude(bone(points[0], points[i + 3], aspect)) /
    Math.max(0.001, magnitude(bone(points[0], points[i + 1], aspect)));
  if (bend > 0.55 && reach > 1.13) return "up";
  if (bend < 0.16 && reach < 1.1) return "folded";
  return "unclear";
}
const bowDrawTime = 320;
export class BowGesture {
  reset() {
    this.start = this.release = this.lastSign = null;
    this.charge = 0;
  }
  sample(points, aspect, now, eligible) {
    if (!eligible) {
      this.reset();
      return null;
    }
    if (now < (this.lockUntil || 0)) return { charge: 0, settling: true };
    const fingers = [5, 9, 13, 17].map((i) => fingerShape(points, i, aspect));
    const base =
      fingers[0] === "up" && fingers[1] === "folded" && fingers[2] === "folded";
    if (base && fingers[3] === "up") {
      this.start ??= now;
      this.lastSign = now;
      this.release = null;
      const age = now - this.start;
      this.charge = Math.min(1, age / 900);
      return { elapsed: age, charge: this.charge, ready: age >= bowDrawTime };
    }
    if (this.start == null) return null;
    if (
      base &&
      fingers[3] === "folded" &&
      this.lastSign - this.start >= bowDrawTime
    ) {
      this.release ??= now;
      const result = {
        elapsed: this.lastSign - this.start,
        charge: this.charge,
        ready: true,
        releasing: true,
        fire: now - this.release >= 60,
      };
      if (result.fire) {
        this.reset();
        this.lockUntil = now + 210;
      }
      return result;
    }
    // Briefly bridge an ambiguous pinky while it curls. A palm, pinch,
    // tracking gap, or different finger combination cancels the draw.
    if (base && fingers[3] === "unclear" && now - this.lastSign < 110)
      return {
        elapsed: this.lastSign - this.start,
        charge: this.charge,
        ready: this.lastSign - this.start >= bowDrawTime,
      };
    this.reset();
    return null;
  }
}
// Match distances in camera pixels even on a widescreen or portrait camera.
export function gesture(points, held, aspect = 1) {
  const length = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const thumb = points[4],
    tip = points[8];
  const palm = Math.max(
    0.035,
    length(points[5], points[17]),
    0.82 * length(points[0], points[9]),
  );
  const ratio = length(thumb, tip) / palm;
  return {
    x: 1 - tip.x,
    y: tip.y,
    pinched: ratio < (held ? 0.48 : 0.32),
    ratio,
    palm,
  };
}

// A centered rectangle in the camera has the same shape as the playable yard.
// Equal horizontal and vertical camera travel therefore move equal screen distances.
export function mapHand(point, aspect, bounds, reach = 0.76) {
  const yardAspect = bounds.width / bounds.height;
  const spanX = reach * Math.min(1, yardAspect / aspect);
  const spanY = reach * Math.min(1, aspect / yardAspect);
  return {
    x: bounds.x + bounds.width * clamp(0.5 + (point.x - 0.5) / spanX),
    y: bounds.y + bounds.height * clamp(0.5 + (point.y - 0.5) / spanY),
  };
}

export class HandTracker {
  bowGesture = new BowGesture();
  waveGesture = new WaveGesture();
  wristWave = new WaveGesture();
  waveLock = 0;
  time = null;
  held = false;
  ready = false;
  pending = null;
  missing = false;
  velocity = { x: 0, y: 0 };
  suspect = null;

  // Keep the last grip through a few missed frames, then release it once.
  expire(now) {
    if (this.time === null || now - this.time < 240) return false;
    this.time = null;
    this.suspect = null;
    this.held = false;
    this.ready = false;
    this.miss();
    return true;
  }
  miss() {
    this.bowGesture.reset();
    this.twisterSince = null;
    this.waveGesture.reset(null, 0);
    this.wristWave.reset(null, 0);
    this.palmSince = null;
    this.missing = true;
    this.pending = null;
  }

  sample(points, aspect, now, side) {
    if (
      ![0, 4, 5, 8, 9, 13, 17].every(
        (i) => Number.isFinite(points[i]?.x) && Number.isFinite(points[i]?.y),
      ) ||
      !Number.isFinite(aspect) ||
      aspect <= 0
    ) {
      this.miss();
      return null;
    }
    const g = gesture(points, this.held, aspect);
    const fresh = this.time === null;
    const distance = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
    // Ignore one implausible jump. Two nearby samples at the new location
    // confirm reacquisition and start a fresh grip without a cross-yard flick.
    let relocated = false;
    if (!fresh && distance(g, this.raw) > 0.44) {
      if (!this.suspect || distance(g, this.suspect) > 0.16) {
        this.suspect = g;
        this.miss();
        return null;
      }
      relocated = true;
      this.ready = false;
      this.held = false;
    }
    this.suspect = null;
    const trackingGap =
      fresh || relocated || this.missing || now - this.time > 140;
    const resumed = trackingGap || now - this.time > 110;
    if (fresh || relocated) {
      this.velocity = { x: 0, y: 0 };
      this.filtered = { x: g.x, y: g.y };
      this.pending = null;
    } else {
      if (resumed) {
        this.velocity = { x: 0, y: 0 };
        if (this.missing) this.pending = null;
      }
      const dt = Math.max(0.001, (now - this.time) / 1000);
      const blend = alpha(1.6, dt);
      this.velocity.x +=
        blend * (((g.x - this.raw.x) * aspect) / dt - this.velocity.x);
      this.velocity.y += blend * ((g.y - this.raw.y) / dt - this.velocity.y);
      const speed = Math.hypot(this.velocity.x, this.velocity.y);
      const weight = alpha(Math.min(35, 1.45 + 15 * speed), dt);
      this.filtered.x += weight * (g.x - this.filtered.x);
      this.filtered.y += weight * (g.y - this.filtered.y);
    }
    this.time = now;
    this.raw = g;
    this.missing = false;
    // An extended, forward-facing palm also reads as open when the thumb rests
    // close to the index finger. A real pinch still wins at smaller gaps.
    const forwardPalm = g.ratio > 0.4 && palmPose(points, aspect, side);
    if (forwardPalm) g.pinched = false;
    if (!this.ready && (g.ratio >= 0.48 || forwardPalm)) this.ready = true;
    let releaseAt = null;
    if (!this.ready || g.pinched === this.held) this.pending = null;
    else if (this.pending === null) this.pending = now;
    else if (now - this.pending >= 32) {
      if (this.held) releaseAt = this.pending;
      this.held = g.pinched;
      this.pending = null;
    }
    if (trackingGap) this.bowGesture.reset();
    const bow = this.bowGesture.sample(
      points,
      aspect,
      now,
      this.ready && !this.held && g.ratio > 0.52 && !forwardPalm,
    );
    const peace =
      this.ready &&
      !this.held &&
      g.ratio > 0.52 &&
      !bow &&
      !forwardPalm &&
      fingerShape(points, 5, aspect) === "up" &&
      fingerShape(points, 9, aspect) === "up" &&
      fingerShape(points, 13, aspect) === "folded" &&
      fingerShape(points, 17, aspect) === "folded";
    if (!peace || trackingGap || side !== this.waveSide) {
      this.twisterSince = null;
      this.twisterFired = false;
    }
    if (peace) this.twisterSince ??= now;
    const tornado =
      peace && !this.twisterFired && now - this.twisterSince >= 550;
    if (tornado) this.twisterFired = true;
    const open = this.ready && !this.held && forwardPalm;
    if (!open || trackingGap) this.palmSince = null;
    if (open) this.palmSince ??= now;
    const center = [0, 5, 9, 13, 17].reduce(
      (p, i) => ({ x: p.x + (1 - points[i].x) / 5, y: p.y + points[i].y / 5 }),
      { x: 0, y: 0 },
    );
    if (!open || resumed || side !== this.waveSide) {
      this.waveGesture.reset(null, now);
      this.wristWave.reset(null, now);
    }
    this.waveSide = side;
    let flood = false;
    if (open && now >= this.waveLock) {
      const sweep = this.waveGesture.sample(
        { x: center.x * aspect, y: center.y },
        now,
        Math.max(0.09, Math.min(0.19, g.palm * 0.83)),
      );
      // A wave hinged at the wrist moves the fingertips even when the palm
      // center barely travels. Subtract the wrist to isolate that rotation.
      const fingersX =
        [8, 12, 16, 20].reduce((sum, i) => sum + points[i].x, 0) / 4;
      const tilt = this.wristWave.sample(
        { x: (fingersX - points[0].x) * aspect, y: center.y },
        now,
        Math.max(0.065, Math.min(0.16, g.palm * 0.62)),
      );
      flood = sweep || tilt;
      if (flood) {
        this.waveLock = now + 500;
        this.waveGesture.reset(null, now);
        this.wristWave.reset(null, now);
      }
    }
    const waving =
      open &&
      (now < this.waveLock ||
        this.waveGesture.returning ||
        this.wristWave.returning);
    if (waving) this.palmSince = now;
    if (!open || resumed || !this.palmCenter) this.palmCenter = center;
    else {
      const dt = Math.max(0.001, (now - this.centerTime) / 1000),
        a = alpha(4, dt);
      this.palmCenter.x += a * (center.x - this.palmCenter.x);
      this.palmCenter.y += a * (center.y - this.palmCenter.y);
    }
    this.centerTime = now;
    // Several rigid palm bones give a steadier depth signal while fingers open.
    const motionPalm =
      (magnitude(bone(points[5], points[17], aspect)) +
        magnitude(bone(points[0], points[5], aspect)) +
        magnitude(bone(points[0], points[17], aspect))) /
      3;
    return {
      ...this.filtered,
      aspect,
      palm: g.palm,
      motionPalm,
      releaseAt,
      bow,
      elementPose: forwardPalm
        ? "palm"
        : peace
          ? "pair"
          : [5, 9, 13, 17].every(
                (i) => fingerShape(points, i, aspect) === "folded",
              )
            ? "fist"
            : null,
      palmPoint: center,
      openPalmCandidate: open,
      flood,
      peace,
      tornado,
      laser:
        open && !waving && now - this.palmSince >= 105
          ? { ...this.palmCenter }
          : null,
      pinched: this.held,
      ready: this.ready,
      canFlick:
        !peace &&
        !bow &&
        this.ready &&
        !this.held &&
        g.ratio >= 0.48 &&
        !resumed,
      resumed,
      trackingGap,
      relocated,
    };
  }
}
export async function startHands(onFrame, onLost, onError) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error("This browser needs HTTPS or localhost for camera access.");
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: "user",
      width: { ideal: 640 },
      height: { ideal: 480 },
    },
    audio: false,
  });
  let model,
    raf,
    stopped = false;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    for (const t of stream.getTracks()) t.stop();
    video.pause();
    video.srcObject = null;
    model?.close();
    onLost();
  };
  try {
    await video.play();
    const { FilesetResolver, HandLandmarker } = await import(
      "./vendor/vision/vision_bundle.mjs"
    );
    const files = await FilesetResolver.forVisionTasks(
      new URL("./vendor/vision/wasm", import.meta.url).href,
    );
    const options = {
      baseOptions: {
        modelAssetPath: new URL("./vendor/vision/hand.task", import.meta.url)
          .href,
      },
      runningMode: "VIDEO",
      numHands: 1,
      minHandPresenceConfidence: 0.55,
    };
    try {
      model = await HandLandmarker.createFromOptions(files, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "GPU" },
      });
    } catch {
      model = await HandLandmarker.createFromOptions(files, options);
    }
    const tracker = new HandTracker();
    let previous = -1,
      lastRun = -Infinity;
    const run = (now) => {
      if (stopped) return;
      try {
        if (tracker.expire(now)) onLost();
        if (
          video.readyState >= 2 &&
          video.currentTime !== previous &&
          now - lastRun >= 22
        ) {
          previous = video.currentTime;
          lastRun = now;
          const result = model.detectForVideo(video, now);
          if (result.landmarks.length) {
            const g = tracker.sample(
              result.landmarks[0],
              video.videoWidth / video.videoHeight,
              now,
              result.handedness[0]?.[0]?.categoryName,
            );
            if (g) onFrame(g, now);
          } else tracker.miss();
        }
        raf = requestAnimationFrame(run);
      } catch (e) {
        stop();
        onError(e);
      }
    };
    stream.getVideoTracks()[0].addEventListener(
      "ended",
      () => {
        if (!stopped) {
          stop();
          onError(Error("Camera disconnected."));
        }
      },
      { once: true },
    );
    raf = requestAnimationFrame(run);
    return stop;
  } catch (e) {
    stop();
    throw e;
  }
}
