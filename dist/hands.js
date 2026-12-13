const clamp = (n) => Math.max(0, Math.min(1, n));
const alpha = (cutoff, dt) => 1 - Math.exp(-2 * Math.PI * cutoff * dt);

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
    this.missing = true;
    this.pending = null;
  }

  sample(points, aspect, now) {
    if (
      ![0, 4, 5, 8, 9, 17].every(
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
    const resumed = fresh || relocated || this.missing || now - this.time > 110;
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
    if (!this.ready && g.ratio >= 0.48) this.ready = true;
    if (!this.ready || g.pinched === this.held) this.pending = null;
    else if (this.pending === null) this.pending = now;
    else if (now - this.pending >= 32) {
      this.held = g.pinched;
      this.pending = null;
    }
    return {
      ...this.filtered,
      aspect,
      palm: g.palm,
      pinched: this.held,
      ready: this.ready,
      canFlick: this.ready && !this.held && g.ratio >= 0.48 && !resumed,
      resumed,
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
