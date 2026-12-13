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
    const open = this.ready && !this.held && forwardPalm;
    if (!open || trackingGap) this.palmSince = null;
    if (open) this.palmSince ??= now;
    const center = [0, 5, 9, 13, 17].reduce(
      (p, i) => ({ x: p.x + (1 - points[i].x) / 5, y: p.y + points[i].y / 5 }),
      { x: 0, y: 0 },
    );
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
      openPalmCandidate: open,
      laser:
        open && now - this.palmSince >= 105 ? { ...this.palmCenter } : null,
      pinched: this.held,
      ready: this.ready,
      canFlick: this.ready && !this.held && g.ratio >= 0.48 && !resumed,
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
