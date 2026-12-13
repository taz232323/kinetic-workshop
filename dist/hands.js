// Normalized fingertip distance uses palm width so the pinch works at different distances.
export function gesture(points, held) {
  const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const thumb = points[4],
    tip = points[8],
    palm = Math.max(0.035, length(points[5], points[17]));
  const pinched = length(thumb, tip) / palm < (held ? 0.45 : 0.3);
  const p = pinched
    ? { x: (thumb.x + tip.x) / 2, y: (thumb.y + tip.y) / 2 }
    : tip;
  return { x: 1 - p.x, y: p.y, pinched };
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
    };
    try {
      model = await HandLandmarker.createFromOptions(files, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "GPU" },
      });
    } catch {
      model = await HandLandmarker.createFromOptions(files, options);
    }
    let held = false,
      previous = -1,
      lastRun = 0,
      missingSince = 0;
    const run = (now) => {
      if (stopped) return;
      try {
        if (
          video.readyState >= 2 &&
          video.currentTime !== previous &&
          now - lastRun >= 32
        ) {
          previous = video.currentTime;
          lastRun = now;
          const result = model.detectForVideo(video, now);
          if (result.landmarks.length) {
            const g = gesture(result.landmarks[0], held);
            held = g.pinched;
            missingSince = 0;
            onFrame(g, now);
          } else {
            missingSince ||= now;
            if (now - missingSince > 140) {
              held = false;
              onLost();
            }
          }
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
