import { castElement, ElementGesture, spells } from "./elements.js";
import { runnerTypes } from "./battle.js";
import { arrowTypes, drawState } from "./arrow-types.js";
import { paintBow, paintSideLaser, paintSight } from "./tool-art.js";
import { Vec3 } from "./vendor/cannon-es.js";
import { Sandbox, scenes, catalog, floorY } from "./physics.js";
import { thumbnail, renderWorld, paintGrabber } from "./art.js";
import { startHands, mapHand } from "./hands.js";
import { DepthYard } from "./depth-yard.js";
const $ = (id) => document.getElementById(id),
  canvas = $("world"),
  ctx = canvas.getContext("2d");
const icons = {
  twister:
    "M2 5c3-3 17-3 20 0-2 3-15 4-19 2 M5 10c3 2 12 2 14-1 M7 13c2 2 8 2 10 0 M9 16q3 2 6 0 M11 19q2 1 1 3",
  water:
    "M2 17c4 0 5-4 7-8 2-4 6-5 9-2-4-1-5 3-3 6 2 3 4 4 7 4 M2 20q3-2 6 0t6 0t8 0",
  snow: "M12 2v20 M3.34 7l17.32 10 M3.34 17 20.66 7 M9 4l3 3 3-3 M9 20l3-3 3 3 M4 10l4-1-1-4 M20 14l-4 1 1 4 M4 14l4 1-1 4 M20 10l-4-1 1-4",
  flame:
    "M13 2c1 5-5 7-4 11-2-1-2-3-2-4-5 6-2 12 5 12 7 0 10-8 4-13 0 3-1 4-2 5 1-4 1-7-1-11z",
  tools: "M5 20l9-9a5 5 0 0 0 6-7l-4 4-3-3 4-4a5 5 0 0 0-6 7l-9 9z",
  hand: "M8 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6c0 4-2 7-6 7h-1c-2 0-4-1-5-3l-4-6c-1-2 1-3 2-2l3 3",
  layers: "m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  save: "M4 3h13l3 3v15H4z M8 3v6h8V3 M8 21v-8h8v8",
  box: "m3 7 9-4 9 4v11l-9 4-9-4z M3 7l9 4 9-4 M12 11v11 M7 5l9 4",
  pause: "M8 5v14 M16 5v14",
  play: "m7 4 13 8-13 8z",
  reset: "M4 10a8 8 0 1 1 2 8 M4 4v6h6",
  muted: "M3 10h4l5-5v14l-5-5H3z M16 10l5 5 M21 10l-5 5",
  sound: "M3 10h4l5-5v14l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
};
function icon(n) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[n] +
    '"/></svg>'
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const normalWidth = () => (innerWidth < 650 ? 490 : 1000);
let editTool = null,
  paused = false,
  slow = false,
  selection = null,
  angle = 0,
  camera = false,
  stopCamera = null,
  pointer = null,
  pointerId = null,
  swiping = false,
  last = null,
  pinched = false,
  handVisible = false,
  jaw = 0,
  toastId,
  fx = [],
  floorMarks = [],
  savedScene = null,
  sound = false,
  audio,
  lastNote = 0,
  view,
  activeName = "",
  holdOwner = null;
const world = new Sandbox(normalWidth(), effect);
let yard,
  inDepth = false,
  handPalm = null,
  keyboardLaser = false,
  palmLaser = null,
  laserSampleTime = 0,
  bowAim = null,
  bowKeyStart = null,
  pointerBow = false,
  equipmentChanged = 0;
function simulation() {
  return inDepth ? yard.sim : world;
}
function canUseTool() {
  return (
    (pointerId === null || pointerBow) &&
    !held() &&
    !modal.open &&
    !paused &&
    !selection &&
    !editTool
  );
}
function castFlood() {
  if (!canUseTool() || pointerBow || bowAim || !simulation().flood.cast())
    return;
  toast("Flood released", 1000);
}
$("floodButton").onclick = castFlood;
function castTornado(point) {
  if (!canUseTool() || pointerBow || bowAim) return;
  const lane = inDepth && point ? yard.view.bowTarget(uv(point)).x : 0;
  if (simulation().tornado.cast(lane)) toast("Tornado released", 1000);
}
$("tornadoButton").onclick = () => castTornado(null);
function fireBow(draw) {
  if (!draw || !canUseTool()) return;
  const type = simulation().arrowType;
  if (type !== "foam" && !draw.ready) {
    toast("Keep drawing until the sight turns green.", 900);
    return false;
  }
  let destination = draw.point;
  if (inDepth) {
    const point = yard.view.bowTarget(uv(destination));
    destination = new Vec3(point.x, point.y, point.z);
  }
  if (!simulation().shootArrow(destination, draw.charge))
    toast("Parts limit reached");
  else {
    if (sound) effect("bow", draw.point, 3);
    return true;
  }
}

const depthScene = {
  title: "Long Yard",
  menu: "Long yard · 3D",
  goal: "Hit the striped drum",
};
const battleScene = {
  title: "Battle Yard",
  menu: "Battle yard · 3D",
  goal: "Defend the gate",
};
const elementScene = {
  title: "Elemental Battle",
  menu: "Elemental battle · 3D",
  goal: "Defend the crystal gate",
};
const elemental = () => !!(inDepth && yard?.sim.elements);
const elementGesture = new ElementGesture();
const choices = [
  ["fire", 1, "Fireball", "Open palm"],
  ["earth", 1, "Faultline", "Closed fist"],
  ["water", 1, "Tide Pearl", "Two-finger sweep"],
  ["wind", -1, "Wind ←", "Palm swipe left"],
  ["wind", 1, "Wind →", "Palm swipe right"],
];
let spellIndex = 0;
function chooseSpell(i) {
  spellIndex = i;
  [...$("spellBar").children].forEach((b, n) =>
    b.setAttribute("aria-pressed", String(n === i)),
  );
}
choices.forEach(([type, dir, name, hint], i) => {
  const b = document.createElement("button"),
    sub = document.createElement("small");
  b.textContent = name;
  b.style.setProperty("--element", spells[type].color);
  b.title = hint + " · " + (i + 1) + " to select, then tap the yard";
  sub.textContent = hint;
  b.append(sub);
  b.onclick = () => chooseSpell(i);
  $("spellBar").append(b);
});
chooseSpell(0);
function invokeSpell(type, dir, p) {
  if (!elemental() || !p || paused || modal.open) return;
  const success = castElement(yard.sim, type, yard.view.bowTarget(uv(p)), dir);
  if (success) {
    chooseSpell(
      choices.findIndex(
        (c) => c[0] === type && (type !== "wind" || c[1] === dir),
      ),
    );
    toast(spells[type].name, 550);
  }
}
function info() {
  if (elemental()) return elementScene;
  return inDepth
    ? yard.sim.battle
      ? battleScene
      : depthScene
    : scenes[world.key];
}
function key() {
  if (elemental()) return "elemental";
  return inDepth ? (yard.sim.battle ? "battle" : "depth") : world.key;
}
function held() {
  return inDepth ? yard.sim.held : world.drag;
}
function uv(p) {
  return {
    x: (p.x - view.left) / (view.right - view.left),
    y: (p.y - view.top) / (view.bottom - view.top),
  };
}
function begin(p, t, hand = false) {
  return inDepth
    ? yard.begin(uv(p), t, hand ? handPalm : null, hand, paused)
    : world.grab(p, hand ? 8 / view.scale : 0);
}
function modeControls() {
  const el = elemental();
  $("spellBar").hidden = !el;
  for (const selector of [".quiver", ".weather-tools", ".tray", "#tools"])
    document.querySelector(selector).hidden = el;
  if (el) {
    $("battleBar").hidden = false;
    $("depthModes").hidden = $("laserModes").hidden = true;
    $("inputHint").textContent = camera
      ? "Aim with your palm. Hold for fire or earth. Start a sideways sweep over your target for water or wind. Relax between casts."
      : "Select a spell, then click or tap a spirit or the ground. Keys 1–5 select spells.";
    return;
  }
  $("depthModes").hidden = !inDepth;
  $("laserModes").hidden = false;
  for (const btn of document.querySelectorAll("[data-arrow]"))
    btn.setAttribute(
      "aria-pressed",
      btn.dataset.arrow === simulation().arrowType,
    );
  $("battleBar").hidden = !(inDepth && yard.sim.battle);
  for (const mode of ["freeze", "burn"])
    $(mode + "Mode").setAttribute(
      "aria-pressed",
      simulation().laserMode === mode,
    );
  $("throwMode").textContent =
    inDepth && yard.sim.battle && !camera
      ? "Bow"
      : camera
        ? "Throw"
        : "Aim throw";
  if (inDepth) {
    for (const [id, mode] of [
      ["throwMode", "throw"],
      ["grabMode", "grab"],
    ])
      $(id).setAttribute("aria-pressed", yard.sim.mode === mode);
  }
  if (inDepth)
    $("inputHint").textContent =
      yard.sim.mode === "throw"
        ? camera
          ? "Pinch a ball, push toward the camera, then open to throw. Open your palm to use the selected laser."
          : "Drag a piece to aim and release to throw. Hold F to use the laser."
        : camera
          ? "Pinch to lift. Push and release a ball to throw. Open your palm to use the selected laser."
          : "Drag to lift. Scroll to change depth. Hold F to use the laser.";
  else
    $("inputHint").textContent = camera
      ? "Pinch to grab. Flick to push. Show an open palm for the laser."
      : "Drag to grab. Swipe to flick. Hold F for the laser.";
  if (inDepth && yard.sim.battle && !camera && yard.sim.mode === "throw")
    $("inputHint").textContent =
      "Hold on the yard, aim, then release to fire. Hold F for the laser.";
  $("inputHint").textContent += camera
    ? " Bow 🤘: raise index + pinky, aim, then curl your pinky."
    : " Hold B to draw the bow. Release to shoot.";
}
function equip(type) {
  if (!Object.hasOwn(arrowTypes, type)) return;
  simulation().arrowType = type;
  bowAim = bowKeyStart = null;
  pointerBow = false;
  equipmentChanged = performance.now();
  modeControls();
}
for (const btn of document.querySelectorAll("[data-arrow]"))
  btn.onclick = () => equip(btn.dataset.arrow);
$("waveButton").onclick = () => {
  if (!inDepth || !yard.sim.battle) return;
  if (["lost", "won"].includes(yard.sim.battle.phase)) startScene(key());
  paused = false;
  yard.sim.startWave();
  sync();
  canvas.focus({ preventScroll: true });
};
function battleStatus(b) {
  const gate = "Gate " + b.gate + "/3 · " + b.stopped + " stopped";
  if ($("gateStatus").textContent !== gate) $("gateStatus").textContent = gate;
  const btn = $("waveButton");
  btn.hidden = b.phase === "active";
  const label =
    b.phase === "lost" || b.phase === "won"
      ? "Play again"
      : "Start wave " + (b.wave + 1);
  if (btn.textContent !== label) btn.textContent = label;
  if (b.phase === "lost") return "Gate overrun";
  if (b.phase === "won") return "Gate defended!";
  if (b.phase === "between") return "Wave " + b.wave + " cleared";
  return b.phase === "ready" ? "Defend the gate" : "Wave " + b.wave + " / 3";
}
for (const [id, mode] of [
  ["throwMode", "throw"],
  ["grabMode", "grab"],
])
  $(id).onclick = () => {
    cancelHold();
    yard.sim.mode = mode;
    modeControls();
  };
for (const mode of ["freeze", "burn"])
  $(mode + "Mode").onclick = () => {
    simulation().laserMode = mode;
    modeControls();
    toast(
      mode === "freeze"
        ? "Freeze locks a piece for four seconds."
        : "Keep Burn on a piece to melt it away.",
      1800,
    );
  };
function toast(text, time = 1900) {
  clearTimeout(toastId);
  $("toast").textContent = text;
  $("toast").classList.add("show");
  toastId = setTimeout(() => $("toast").classList.remove("show"), time);
}
function effect(kind, p, speed) {
  const now = performance.now();
  if (kind === "win") toast("Challenge complete!", 3400);
  if (!inDepth && (kind === "win" || kind === "flick" || speed > 8)) {
    const n = kind === "win" ? 85 : 6;
    for (let i = 0; i < n && fx.length < 180; i++)
      fx.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * (kind === "win" ? 440 : 120),
        vy: -Math.random() * 210,
        life: kind === "win" ? 1.8 : 0.45,
        size: 2 + Math.random() * 4,
        color: ["#dd703f", "#e5b13a", "#628ca0"][i % 3],
      });
  }
  if (!sound || !audio || now - lastNote < 65) return;
  lastNote = now;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    at = audio.currentTime;
  osc.type = kind === "win" ? "sine" : "triangle";
  osc.frequency.setValueAtTime(
    kind === "win" ? 380 : Math.min(240, 55 + speed * 7),
    at,
  );
  osc.frequency.exponentialRampToValueAtTime(
    kind === "win" ? 720 : 45,
    at + 0.13,
  );
  gain.gain.setValueAtTime(0.065, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + 0.17);
}
const reachModes = { Compact: 0.56, Balanced: 0.76, Wide: 0.92 };
let reachMode = "Balanced";
try {
  const saved = localStorage.getItem("kinetic-workshop.hand-range");
  if (Object.hasOwn(reachModes, saved)) reachMode = saved;
} catch {}
function playBounds() {
  if (inDepth)
    return {
      x: view.left,
      y: view.top,
      width: view.right - view.left,
      height: view.bottom - view.top,
    };
  const top = Math.max(-350, view.top + 3 / view.scale);
  return { x: 0, y: top, width: world.width, height: floorY - top };
}
function fit() {
  const r = canvas.getBoundingClientRect(),
    dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  if (inDepth) yard.resize(r.width, r.height);
  const scale = Math.min(
      r.width / world.width,
      r.height / (innerWidth < 650 ? 385 : 358),
    ),
    ox = (r.width - world.width * scale) / 2,
    oy = r.height - 32 * scale - floorY * scale;
  view = {
    scale,
    ox,
    oy,
    dpr,
    left: -ox / scale,
    right: (r.width - ox) / scale,
    top: -oy / scale,
    bottom: (r.height - oy) / scale,
  };
}
new ResizeObserver(fit).observe(canvas);
function coord(x, y) {
  return { x: (x - view.ox) / view.scale, y: (y - view.oy) / view.scale };
}
function loc(e) {
  const r = canvas.getBoundingClientRect();
  return coord(e.clientX - r.left, e.clientY - r.top);
}
function sync() {
  const title = activeName || info().title;
  $("title").textContent = title;
  $("scene").value = key();
  $("goal").textContent = world.won ? "Challenge complete ✓" : info().goal;
  $("live").textContent = paused ? "PAUSED" : "LIVE";
  $("live").parentElement.classList.toggle("paused", paused);
  $("pause").innerHTML = icon(paused ? "play" : "pause");
  $("pause").setAttribute(
    "aria-label",
    paused ? "Resume simulation" : "Pause simulation",
  );
  $("slow").textContent = slow ? "¼×" : "1×";
  $("slow").classList.toggle("active", slow);
  $("slow").setAttribute("aria-pressed", slow);
  $("audio").innerHTML = icon(sound ? "sound" : "muted");
  $("audio").setAttribute("aria-label", sound ? "Mute sound" : "Enable sound");
  $("reset").innerHTML = icon("reset");
}
for (const [key, s] of Object.entries({
  elemental: elementScene,
  battle: battleScene,
  depth: depthScene,
  ...scenes,
}))
  $("scene").add(new Option(s.menu, key));
function cancelHold() {
  palmLaser = null;
  pointerBow = false;
  equipmentChanged = performance.now();
  keyboardLaser = false;
  bowAim = bowKeyStart = null;
  yard?.cancel();
  world.release();
  holdOwner = null;
  swiping = false;
  last = null;
  pinched = false;
}
function select(k) {
  editTool = null;
  bowAim = bowKeyStart = null;
  selection = k;
  angle = 0;
  document.querySelectorAll(".part").forEach((b) => {
    const on = b.dataset.kind === k;
    b.classList.toggle("selected", on);
    b.setAttribute("aria-pressed", on);
  });
  canvas.style.cursor = k ? "crosshair" : "";
  if (k)
    toast(
      "Place " + catalog[k].name + " • Q / E to rotate • Esc to cancel",
      2300,
    );
}
function startScene(key, snapshot = null, name = "") {
  const previousArrow = simulation()?.arrowType || "foam";
  const previousMode = simulation()?.laserMode || "freeze";
  cancelHold();
  select(null);
  fx = [];
  floorMarks = [];
  activeName = name;
  savedScene = snapshot;
  paused = Boolean(snapshot?.paused);
  world.width = normalWidth();
  elementGesture.reset();
  inDepth = key === "depth" || key === "battle" || key === "elemental";
  if (inDepth) {
    try {
      yard ??= new DepthYard($("yard3d"), toast, (speed) => {
        if (sound) effect("impact", { x: 0, y: 0 }, speed);
      });
      yard.reset(
        snapshot,
        key === "elemental" ? "elemental" : key === "battle",
      );
    } catch (error) {
      console.error(error);
      inDepth = false;
      key = "wreck";
      snapshot = null;
      activeName = "";
      savedScene = null;
      toast("3D needs WebGL. Opening the tower yard.", 4300);
    }
  }
  if (!inDepth) {
    if (snapshot) world.restore(snapshot);
    else world.reset(key);
  }
  if (!snapshot) {
    simulation().laserMode = previousMode;
    simulation().arrowType = previousArrow;
  }
  $("yard3d").hidden = !inDepth;
  canvas.closest(".arena").classList.toggle("depth-yard", inDepth);
  modeControls();
  fit();
  sync();
}
function place(p) {
  if (inDepth && (editTool || selection)) {
    const done = editTool
      ? yard.edit(uv(p), editTool)
      : yard.place(uv(p), selection, angle);
    if (done) select(null);
    return true;
  }
  if (editTool) {
    const b = world.hit(p);
    if (!b) {
      toast("Choose a piece in the yard");
      return true;
    }
    if (editTool === "target") {
      world.marked = b;
      world.won = false;
      world.armed = true;
      toast("Target marked. Hit it with another moving piece!");
    }
    if (editTool === "turn") {
      if (b.plugin.art.group) {
        toast("Choose a building piece to rotate");
        return true;
      }
      Matter.Body.rotate(b, Math.PI / 12);
      Matter.Body.setAngularVelocity(b, 0);
      toast("Rotated 15°");
    }
    if (editTool === "remove") {
      world.remove(b);
      toast("Part removed");
    }
    editTool = null;
    canvas.style.cursor = "";
    return true;
  }
  if (!selection) return false;
  const k = selection;
  if (world.bodies.length + (k === "dummy" ? 11 : 1) > 220) {
    toast("Parts limit reached. Save this build or open a new workshop.");
    return true;
  }
  const b = world.part(
    k,
    Math.max(20, Math.min(world.width - 20, p.x)),
    Math.min(floorY - (catalog[k].r || catalog[k].h / 2 || 100), p.y),
  );
  if (k !== "dummy") {
    Matter.Body.setAngle(b, angle);
    if (b.bounds.max.y > floorY)
      Matter.Body.translate(b, { x: 0, y: floorY - b.bounds.max.y });
  }
  world.armed = true;
  select(null);
  return true;
}
for (const [k, part] of Object.entries(catalog)) {
  const b = document.createElement("button");
  b.className = "part";
  b.dataset.kind = k;
  b.title = "Place " + part.name;
  b.setAttribute("aria-pressed", "false");
  const img = document.createElement("canvas");
  thumbnail(img, k);
  b.append(img, document.createTextNode(part.name));
  b.onclick = () => select(selection === k ? null : k);
  $("parts").append(b);
}
let throwSamples = [];
function releaseThrow(now, releaseAt = now) {
  if (inDepth) {
    yard.release(now, paused, releaseAt);
    return;
  }
  const recent = throwSamples.filter((s) => now - s.t < 105);
  if (!paused && world.drag && recent.length > 1) {
    const first = recent[0],
      end = recent.at(-1),
      elapsed = end.t - first.t;
    if (elapsed >= 8 && now - end.t < 65) {
      const v = Matter.Vector.mult(
        Matter.Vector.sub(end.p, first.p),
        16.667 / elapsed,
      );
      const speed = Matter.Vector.magnitude(v);
      if (speed > 1.2) {
        const capped = Matter.Vector.mult(v, Math.min(1, 27 / speed));
        const b = world.drag.bodyB;
        Matter.Body.setVelocity(
          b,
          Matter.Vector.add(
            Matter.Vector.mult(b.velocity, 0.35),
            Matter.Vector.mult(capped, 0.65),
          ),
        );
      }
    }
  }
  throwSamples = [];
  world.release();
}
function track(p, t, swipe) {
  if (inDepth) {
    if (held())
      yard.move(uv(p), t, paused, holdOwner === "hand" ? handPalm : null);
    else if (swipe && last && !paused && !selection && !editTool)
      yard.flick(uv(last.p), uv(p), t - last.t, t);
    last = { p, t };
    pointer = p;
    return;
  }
  if (world.drag) {
    if (paused) {
      const d = Matter.Vector.sub(p, world.drag.pointA),
        body = world.drag.bodyB,
        group = body.plugin.art.group;
      for (const b of group
        ? world.bodies.filter((b) => b.plugin.art.group === group)
        : [body]) {
        Matter.Body.translate(b, d);
        Matter.Body.setVelocity(b, { x: 0, y: 0 });
        Matter.Body.setAngularVelocity(b, 0);
      }
    }
    throwSamples.push({ p, t });
    throwSamples = throwSamples.filter((s) => t - s.t < 115);
    world.move(p);
  } else if (!paused && swipe && last && !selection)
    world.flick(last.p, p, t - last.t, t);
  last = { p, t };
  pointer = p;
}
canvas.addEventListener(
  "wheel",
  (e) => {
    if (
      !inDepth ||
      !yard.grip ||
      holdOwner !== "pointer" ||
      yard.sim.mode !== "grab"
    )
      return;
    e.preventDefault();
    const delta =
      e.deltaY *
      (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
    yard.grip.depth = Math.max(
      -20,
      Math.min(20, yard.grip.depth - delta * 0.018),
    );
    yard.move(uv(loc(e)), performance.now(), paused, null);
  },
  { passive: false },
);
canvas.onpointerdown = (e) => {
  if (pointerId !== null) return;
  e.preventDefault();
  canvas.focus();
  if (elemental()) {
    const p = loc(e);
    pointer = p;
    const [type, dir] = choices[spellIndex];
    invokeSpell(type, dir, p);
    return;
  }
  cancelHold();
  pointerId = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  const p = loc(e);
  pointer = p;
  if (place(p)) return;
  if (
    inDepth &&
    yard.sim.battle &&
    yard.sim.mode === "throw" &&
    !paused &&
    !camera
  ) {
    pointerBow = true;
    bowKeyStart = performance.now();
    return;
  }
  holdOwner = "pointer";
  swiping = !begin(p, performance.now());
  throwSamples = [{ p, t: performance.now() }];
  last = { p, t: performance.now() };
};
canvas.onpointermove = (e) => {
  if (pointerId !== null && pointerId !== e.pointerId) return;
  if (holdOwner === "hand") return;
  const p = loc(e);
  if (pointerId === null) {
    if (!camera || selection) pointer = p;
    return;
  }
  if (pointerBow) {
    pointer = p;
    return;
  }
  track(p, performance.now(), swiping);
};
function pointerUp(e) {
  if (e.pointerId !== pointerId) return;
  if (e.type === "pointerup") {
    if (pointerBow && bowKeyStart !== null)
      fireBow({
        point: loc(e),
        ...drawState(simulation().arrowType, performance.now() - bowKeyStart),
      });
    else releaseThrow(performance.now());
  }
  cancelHold();
  pointerId = null;
  if (e.pointerType === "touch") pointer = null;
}
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    pointerUp;
canvas.onpointerleave = () => {
  if (pointerId === null && !handVisible) {
    pointer = null;
    bowAim = bowKeyStart = null;
    keyboardLaser = false;
  }
};
$("scene").onchange = (e) => {
  startScene(e.target.value);
  canvas.focus({ preventScroll: true });
};
$("pause").onclick = () => {
  paused = !paused;
  bowAim = bowKeyStart = null;
  keyboardLaser = false;
  yard?.grip?.motion?.reset();
  sync();
};
$("slow").onclick = () => {
  slow = !slow;
  sync();
};
$("reset").onclick = () => {
  startScene(key(), savedScene, activeName);
  toast("Scene reset");
};
$("audio").onclick = async () => {
  try {
    audio ||= new AudioContext();
    await audio.resume();
    sound = !sound;
    sync();
  } catch {
    toast("Audio is unavailable in this browser.");
  }
};
const modal = $("panel"),
  body = $("panelBody");
function panel(title) {
  cancelHold();
  $("panelTitle").textContent = title;
  body.replaceChildren();
  if (!modal.open) modal.showModal();
}
$("close").onclick = () => modal.close();
modal.onclick = (e) => {
  if (e.target === modal) {
    const b = modal.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      modal.close();
  }
};
$("tools").onclick = () => {
  panel("Build tools");
  const actions = [
    [
      "target",
      "Set a target",
      "Hit the marked piece with another moving part to win.",
    ],
    ["turn", "Rotate a part", "Turn a building piece 15 degrees clockwise."],
    [
      "remove",
      "Remove a part",
      "Take one piece or one whole dummy out of the yard.",
    ],
  ];
  for (const [key, title, detail] of actions) {
    const d = document.createElement("div"),
      b = document.createElement("button"),
      p = document.createElement("p");
    d.className = "row";
    b.textContent = title;
    p.textContent = detail;
    b.onclick = () => {
      select(null);
      editTool = key;
      canvas.style.cursor = "crosshair";
      modal.close();
      toast("Choose a piece · Esc to cancel", 2800);
    };
    d.append(b, p);
    body.append(d);
  }
};
function row(label, info) {
  const box = document.createElement("div");
  box.className = "row";
  const text = document.createElement("strong");
  text.textContent = label;
  const p = document.createElement("p");
  p.textContent = info;
  box.append(text, p);
  body.append(box);
  return box;
}
$("help").onclick = () => {
  panel(elemental() ? "Elemental Battle controls" : "Workshop controls");
  if (elemental()) {
    row(
      "Crystal gate",
      "Clear three waves before the spirits break the gate. A Geode Hart costs two gate points. Other spirits cost one.",
    );
    row(
      "Fireball · open palm",
      "Aim at a spirit and hold an open palm still for a quarter second. The fireball bursts on contact for four damage across a three-meter radius.",
    );
    row(
      "Faultline · fist",
      "Close your fist over a target for a quarter second. Stone spires erupt almost immediately and deal five damage to grounded spirits.",
    );
    row(
      "Tide Pearl · two-finger sweep",
      "Hold up your index and middle fingers and curl the others. Start over a target and sweep sideways. The pearl deals two damage on capture, lifts survivors, and pops for two more after 1.4 seconds.",
    );
    row(
      "Crosswind · open-palm swipe",
      "Start over the spirits you want to move. Swipe an open palm left or right to deal two damage and throw the group across the arena. Begin moving promptly and relax your hand between casts.",
    );
    row(
      "Mouse and touch",
      "Select an attack below the field, then click or tap where it should land. Keys 1–5 also select attacks.",
    );
  } else {
    if (inDepth)
      row(
        "3D yard",
        "In Aim throw, hold a piece and point at its destination. The dotted arc shows its flight. Release to launch. In Grab, drag to lift. Scroll while holding a piece, or push a pinched hand toward the webcam, to move it deeper. Place parts on the floor or on other parts.",
      );
    if (inDepth)
      row(
        "Ball throw",
        "Pinch a ball, push your hand toward the webcam, then open your fingers while moving. A faster push sends it farther.",
      );
    row(
      "Quiver",
      "Foam is quick. Blast needs 1.5 seconds and scatters nearby pieces on impact. Shockwave needs 2.2 seconds, pushes a wider area and opens a crater. The ground starts filling after 8 seconds and closes over the next 3. Release after the sight turns green. Use 1, 2 or 3 to switch arrows.",
    );
    if (inDepth && yard.sim.battle)
      row(
        "Battle Yard",
        "Defend the mint gate across the 22 m field. The gate has three points. A Bulwark breach costs two points and other breaches cost one. Clear three waves to win. Teal Scouts are fast and take one Foam hit. Orange Strikers take two. Purple Bulwarks are slow and take four. Blue Skimmers fly over craters and take one Foam hit. Lime Vipers weave along the ground and take two. Aim at a creature to see its health.",
      );
    row(
      "Flood · wave",
      "Face an open palm toward the camera. Sweep it sideways about one palm-width and back in one quick wave. Water surges down the 3D yard or across a side-view map. Flood recharges in six seconds. You can also press G or tap Flood.",
    );
    row(
      "Tornado · V sign",
      "Point your index and middle fingers up in a V, curl your ring finger and pinky, and hold for half a second. Aim at a lane to send the funnel down it. Each enemy it catches takes one damage and spins backward. Aim and press T, or tap Tornado to send it down the center. Recharge takes seven seconds.",
    );
    const bowGuide = row(
      "Bow · index + pinky",
      "Hold up your index finger and pinky, with your middle and ring fingers curled. Move the sight over a piece. Once the sight turns green, curl just your pinky to shoot one foam arrow. Hold the sign longer for more power. Relax your hand to cancel. You can also aim with the mouse, hold B, then release B.",
    );
    const poses = document.createElement("span");
    poses.className = "bow-poses";
    poses.setAttribute("aria-hidden", "true");
    poses.textContent = "🤘　☝️";
    bowGuide.querySelector("strong").append(poses);
    row(
      "Palm laser",
      "Choose Freeze or Burn in any map. Face an open palm toward the webcam, or aim with your mouse and hold F. Freeze holds a piece for four seconds. Burn thaws it and then burns through it.",
    );
    row("Grab", "Drag a piece and release it while moving to throw.");
    row("Flick", "Start a swipe in empty space and sweep through a piece.");
    row(
      "Hands",
      "Point to aim the claw. Its light turns green near a piece. Pinch to lift, open to drop, or sweep to flick. Choose Compact below to reach farther with less hand travel.",
    );
  }
  const settings = document.createElement("div"),
    label = document.createElement("label"),
    range = document.createElement("select");
  settings.className = "row";
  label.htmlFor = range.id = "handRange";
  label.textContent = "Hand movement range";
  for (const name of Object.keys(reachModes)) range.add(new Option(name, name));
  range.value = reachMode;
  range.onchange = () => {
    reachMode = range.value;
    try {
      localStorage.setItem("kinetic-workshop.hand-range", reachMode);
    } catch {}
  };
  settings.append(label, range);
  body.append(settings);
  row(
    "Build",
    "Choose a part, then tap or pinch the yard to place it. Pause to position pieces precisely.",
  );
  row(
    "Keys",
    "Space pauses. R resets. Q and E rotate parts. Esc cancels placement.",
  );
  row(
    "Save",
    "Save a named build and reopen it from My builds on this browser.",
  );
};
const storageKey = "kinetic-workshop.builds.v1";
function readBuilds() {
  const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (!Array.isArray(value)) throw Error();
  return value;
}
$("save").onclick = () => {
  panel("Save this build");
  const snapshot = {
      ...(inDepth ? yard.sim.snapshot() : world.snapshot()),
      paused,
    },
    form = document.createElement("form"),
    label = document.createElement("label"),
    name = document.createElement("input"),
    button = document.createElement("button");
  label.textContent = "Build name";
  label.htmlFor = name.id = "buildName";
  name.value = (activeName || info().title) + " build";
  name.maxLength = 46;
  name.required = true;
  button.className = "yellow";
  button.textContent = "Save build";
  form.append(label, name, button);
  body.append(form);
  name.select();
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!name.value.trim()) return;
    try {
      const builds = readBuilds();
      builds.unshift({ name: name.value.trim(), scene: snapshot });
      localStorage.setItem(storageKey, JSON.stringify(builds));
      modal.close();
      toast("Build saved to My builds");
    } catch {
      modal.close();
      toast(
        "Could not save. Browser storage may be full or unavailable.",
        3400,
      );
    }
  };
};
$("load").onclick = () => {
  panel("My builds");
  try {
    const builds = readBuilds();
    if (!builds.length) {
      body.textContent = "Save a build to keep a copy of your setup here.";
      return;
    }
    for (const b of builds) {
      const d = document.createElement("div"),
        name = document.createElement("span"),
        open = document.createElement("button");
      d.className = "row";
      name.textContent = b.name;
      open.textContent = "Load";
      open.onclick = () => {
        startScene(b.scene.key, b.scene, b.name);
        modal.close();
        toast("Build loaded");
      };
      d.append(name, open);
      body.append(d);
    }
  } catch {
    body.textContent = "Your saved builds could not be read.";
  }
};
function handLost() {
  elementGesture.reset();
  if (holdOwner === "hand") {
    if (inDepth) yard.cancel();
    else world.release();
    holdOwner = null;
  }
  if (pointerId === null) {
    pointer = null;
    last = null;
  }
  pinched = false;
  handVisible = false;
  bowAim = null;
  palmLaser = null;
  if (camera) handStatus("Looking for hand");
}
function handStatus(message) {
  const el = $("handStatus");
  if (el.textContent !== message) el.textContent = message;
}
function cameraState(on) {
  bowAim = bowKeyStart = null;
  keyboardLaser = false;
  camera = on;
  $("handStatus").hidden = !on;
  handStatus(on ? "Looking for hand" : "");
  $("camera").classList.toggle("on", on);
  $("camera").setAttribute("aria-pressed", on);
  $("camera").lastElementChild.textContent = on
    ? "Hands enabled"
    : "Enable hand tracking";
  $("camera").disabled = false;
  modeControls();
}
$("camera").onclick = () => {
  if (camera) {
    stopCamera?.();
    stopCamera = null;
    cameraState(false);
    return;
  }
  panel("Use your camera for hand tracking?");
  const details = document.createElement("p");
  details.textContent = "The game uses video to follow your hand movements on this device. You can turn the camera off at any time.";
  const allow = document.createElement("button");
  allow.className = "yellow";
  allow.textContent = "Use camera";
  allow.onclick = () => {
    modal.close();
    enableCamera();
  };
  const cancel = document.createElement("button");
  cancel.textContent = "Play without camera";
  cancel.onclick = () => modal.close();
  body.append(details, cancel, allow);
};
async function enableCamera() {
  $("camera").disabled = true;
  $("camera").lastElementChild.textContent = "Starting camera…";
  try {
    stopCamera = await startHands(
      (g, now) => {
        if (pointerId !== null || modal.open) {
          handLost();
          return;
        }
        if (g.relocated) handLost();
        handPalm = g.motionPalm || g.palm;
        const first = !handVisible;
        handVisible = true;
        const p = mapHand(g, g.aspect, playBounds(), reachModes[reachMode]);
        if (elemental()) {
          const map = (q) =>
            mapHand(q, g.aspect, playBounds(), reachModes[reachMode]);
          pointer = map(g.palmPoint);
          if (paused || yard.sim.battle.phase !== "active") {
            elementGesture.reset();
            handStatus("Palm tracked");
            return;
          }
          const cast = elementGesture.sample(
            g.elementPose,
            g.palmPoint,
            g.aspect,
            now,
            g.trackingGap || first,
          );
          if (cast) invokeSpell(cast.type, cast.direction, map(cast.point));
          handStatus(
            g.elementPose === "palm"
              ? "Palm · hold or swipe"
              : g.elementPose === "fist"
                ? "Fist · Faultline"
                : g.elementPose === "pair"
                  ? "Two fingers · sweep"
                  : "Palm tracked",
          );
          return;
        }
        const wasLaser = Boolean(palmLaser);
        const wasBow = Boolean(bowAim);
        const bow = g.bow;
        if (g.flood) castFlood();
        if (g.tornado) castTornado(p);
        if (bow && canUseTool()) {
          palmLaser = null;
          pointer = p;
          last = null;
          laserSampleTime = performance.now();
          if (bow.fire) {
            const fired = bowAim && fireBow(bowAim);
            bowAim = null;
            handStatus(fired ? "Arrow released" : "Draw again");
          } else if (!bow.settling) {
            if (!bow.releasing)
              bowAim = {
                point: { ...p },
                ...drawState(
                  simulation().arrowType,
                  Math.min(bow.elapsed, performance.now() - equipmentChanged),
                  true,
                ),
              };
            handStatus(
              bowAim?.ready ? "Bow ready · curl pinky" : "Drawing bow",
            );
          }
          return;
        }
        bowAim = null;
        palmLaser =
          !selection && !editTool && g.laser
            ? mapHand(g.laser, g.aspect, playBounds(), reachModes[reachMode])
            : null;
        laserSampleTime = performance.now();
        if (g.resumed || first) {
          if (inDepth && g.trackingGap) yard.grip?.motion?.reset();
          last = null;
          throwSamples = [];
          if (first) pinched = g.pinched;
        }
        if (g.pinched && !pinched) {
          last = null;
          throwSamples = [];
          if (!place(p) && begin(p, now, true)) holdOwner = "hand";
        } else if (!g.pinched && pinched) {
          releaseThrow(now, g.releaseAt ?? now);
          holdOwner = null;
          if (inDepth) yard.cooldown = now + 180;
          else world.cooldown = now + 180;
          last = null;
        }
        track(
          p,
          now,
          g.canFlick &&
            !first &&
            !(g.openPalmCandidate || wasLaser || wasBow || g.bow),
        );
        handStatus(
          !g.ready
            ? "Open hand to aim"
            : g.peace
              ? simulation().tornado.wait
                ? "Tornado recharging"
                : "Hold V to cast"
              : palmLaser
                ? "Palm laser"
                : holdOwner === "hand"
                  ? inDepth && yard.grip?.motion
                    ? "Ball in hand"
                    : "Holding piece"
                  : g.pinched
                    ? "Claw closed"
                    : "Tracking hand",
        );
        pinched = g.pinched;
      },
      handLost,
      () => {
        cameraState(false);
        toast("Camera disconnected. Mouse and touch are ready.", 3200);
      },
    );
    cameraState(true);
    toast("Show an open hand, then aim the claw and pinch.", 3200);
  } catch (e) {
    cameraState(false);
    toast(
      e.name === "NotAllowedError"
        ? "Camera access was blocked. Allow the camera in browser settings to use your hand."
        : e.name === "NotFoundError"
          ? "No camera found. Drag or swipe to play."
          : "Hand tracking could not start. Check the camera or open this page in a browser tab.",
      5500,
    );
  }
}
document.addEventListener("keydown", (e) => {
  if (
    modal.open ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName) ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  const key = e.key.toLowerCase();
  if (elemental() && /^[1-5]$/.test(key)) {
    chooseSpell(Number(key) - 1);
    return;
  }
  if (!elemental()) {
    if (key === "t" && !e.repeat) castTornado(pointer);
    if (key === "g" && !e.repeat) castFlood();
    const ammoKey = { 1: "foam", 2: "blast", 3: "quake" }[key];
    if (ammoKey && !e.repeat) equip(ammoKey);
    if (!camera && pointer && canUseTool()) {
      if (key === "f" && bowKeyStart === null) {
        keyboardLaser = true;
        e.preventDefault();
      }
      if (key === "b" && !e.repeat && !keyboardLaser && !pointerBow) {
        bowKeyStart = performance.now();
        bowAim = { point: { ...pointer }, charge: 0, ready: false };
        e.preventDefault();
      }
    }
  }
  if (key === " " && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    $("pause").click();
  }
  if (key === "r") $("reset").click();
  if (key === "?") $("help").click();
  if (key === "escape") select(null);
  if (["q", "e"].includes(key)) {
    const turn = ((key === "q" ? -1 : 1) * Math.PI) / 12;
    if (selection && selection !== "dummy") angle += turn;
    else if (inDepth && yard.sim.held && !yard.sim.held.body.group)
      yard.turn(yard.sim.held.body, turn);
    else if (!inDepth && world.drag && !world.drag.bodyB.plugin.art.group)
      Matter.Body.rotate(world.drag.bodyB, turn);
  }
});
document.addEventListener("keyup", (e) => {
  if (e.key.toLowerCase() === "f") keyboardLaser = false;
  if (e.key.toLowerCase() === "b" && !pointerBow && bowKeyStart !== null) {
    if (pointer)
      fireBow({
        point: pointer,
        ...drawState(simulation().arrowType, performance.now() - bowKeyStart),
      });
    bowAim = bowKeyStart = null;
  }
});
window.addEventListener("blur", () => {
  cancelHold();
  pointerId = null;
  handLost();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelHold();
    if (camera) {
      stopCamera?.();
      stopCamera = null;
      cameraState(false);
    }
  }
});
startScene(
  new URLSearchParams(location.search).get("mode") === "elemental"
    ? "elemental"
    : "battle",
);
let prev = 0,
  acc = 0;
function frame(now) {
  const dt = Math.min(50, Math.max(0, now - prev)) / 1000;
  prev = now;
  const canFire = !elemental() && canUseTool();
  const freshHand =
    camera && handVisible && performance.now() - laserSampleTime < 160;
  if (bowKeyStart !== null && pointer && canFire) {
    bowAim = {
      point: pointer,
      ...drawState(simulation().arrowType, now - bowKeyStart),
    };
  }
  const bow = canFire && (freshHand || bowKeyStart !== null) ? bowAim : null;
  let laser = null;
  if (canFire && !bow) {
    if (freshHand) laser = palmLaser;
    else if (!camera && keyboardLaser && pointer) laser = pointer;
  }
  const contact = inDepth && laser ? yard.view.contact(uv(laser)) : null;
  if (!inDepth && laser && laser.y > world.surfaceY(laser.x))
    laser = { x: laser.x, y: world.surfaceY(laser.x) };
  const sideHit = !inDepth && laser ? world.hit(laser) : null;
  if (!paused && !modal.open) {
    const simDt = dt * (slow ? 0.25 : 1);
    if (!inDepth) {
      for (const m of floorMarks) m.life -= simDt;
      floorMarks = floorMarks.filter((m) => m.life > 0);
      if (laser && !sideHit && laser.y >= world.surfaceY(laser.x) - 7) {
        const mode = world.laserMode;
        let mark = floorMarks.at(-1);
        if (!mark || mark.mode !== mode || Math.abs(mark.x - laser.x) > 7) {
          mark = { x: laser.x, mode, life: 0 };
          floorMarks.push(mark);
          if (floorMarks.length > 32) floorMarks.shift();
        }
        mark.life = mode === "freeze" ? 3.4 : 4.8;
      }
    }
    acc += simDt;
    while (acc >= 1 / 120) {
      if (inDepth) yard.sim.step(contact?.body);
      else world.step(sideHit);
      acc -= 1 / 120;
    }
    for (const f of fx) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 360 * dt;
      f.life -= dt;
    }
    fx = fx.filter((f) => f.life > 0);
  }
  for (const power of ["flood", "tornado"]) {
    const wait = Math.ceil(simulation()[power].wait);
    const name = power === "flood" ? "Flood" : "Tornado";
    const label = wait ? name + " · " + wait + "s" : name;
    if ($(power + "Label").textContent !== label)
      $(power + "Label").textContent = label;
    $(power + "Button").disabled = !!wait || !canUseTool() || !!bow;
  }
  const status =
    inDepth && yard.sim.battle
      ? battleStatus(yard.sim.battle)
      : inDepth
        ? yard.sim.won
          ? "Target hit ✓"
          : yard.sim.target
            ? yard.sim.target.kind === "barrel"
              ? "Hit the striped drum"
              : "Hit the marked piece"
            : "Free build"
        : world.won
          ? "Challenge complete ✓"
          : world.marked
            ? "Hit the marked piece"
            : world.key === "domino"
              ? "Tip every domino · " +
                world.tipped.size +
                "/" +
                world.bodies.filter((b) => b.plugin.art.target === "domino")
                  .length
              : world.key === "wreck" &&
                  !world.bodies.some((b) => b.plugin.art.target === "roof")
                ? "Free build"
                : info().goal;
  if ($("goal").textContent !== status) $("goal").textContent = status;
  const { dpr, scale, ox, oy } = view;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  const showClaw =
    (camera && handVisible && pointerId === null) ||
    holdOwner === "pointer" ||
    (!camera && pointer);
  canvas.classList.toggle(
    "tool-cursor",
    Boolean(showClaw && (!camera || holdOwner === "pointer")),
  );
  const isClosed = holdOwner === "pointer" ? Boolean(held()) : pinched;
  jaw += ((isClosed ? 1 : 0) - jaw) * (1 - Math.exp(-28 * dt));
  if (inDepth) {
    ctx.clearRect(
      view.left - 1,
      view.top - 1,
      view.right - view.left + 2,
      view.bottom - view.top + 2,
    );
    const aimed = yard.view.draw(
      yard.sim,
      yard.trajectory(),
      contact,
      paused || modal.open ? 0 : dt * (slow ? 0.25 : 1),
      bow
        ? { uv: uv(bow.point), charge: bow.charge, type: yard.sim.arrowType }
        : null,
    );
    if (elemental() && pointer && (!camera || handVisible)) {
      const enemy = yard.view.pick(uv(pointer))?.body;
      const label =
        enemy?.kind === "runner"
          ? runnerTypes[enemy.variant].name +
            " · " +
            enemy.health +
            "/" +
            runnerTypes[enemy.variant].health
          : "";
      const type = choices[spellIndex][0],
        progress =
          1 - yard.sim.elements.cooldowns[type] / spells[type].cooldown;
      paintSight(ctx, pointer, scale, progress, progress >= 1, label);
    }
    if (!elemental() && pointer && showClaw && !laser && !bow) {
      ctx.save();
      ctx.translate(pointer.x, pointer.y);
      ctx.scale(1 / scale, 1 / scale);
      paintGrabber(
        ctx,
        jaw,
        !held() && yard.pick(uv(pointer), camera),
        Boolean(held()),
      );
      ctx.restore();
    }
    if (bow) {
      const type = aimed?.kind === "runner" ? runnerTypes[aimed.variant] : null;
      const label = type
        ? type.name + " · " + aimed.health + "/" + type.health
        : "";
      paintSight(ctx, bow.point, scale, bow.charge, bow.ready, label);
    }
    requestAnimationFrame(frame);
    return;
  }
  const canGrab =
    showClaw &&
    pointer &&
    !selection &&
    !editTool &&
    !world.drag &&
    world.grabTarget(pointer, camera ? 8 / scale : 0);
  renderWorld(
    ctx,
    world,
    view,
    {
      p: pointer,
      floorMarks,
      showClaw: showClaw && !laser && !bow,
      jaw,
      canGrab,
      held: Boolean(world.drag),
      selected: selection,
      size: catalog[selection],
      angle,
    },
    fx,
  );
  if (laser) paintSideLaser(ctx, laser, view, world.laserMode, now);
  if (bow)
    paintBow(
      ctx,
      world.bowOrigin(),
      bow.point,
      scale,
      bow.charge,
      bow.ready,
      world.arrowType,
    );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
