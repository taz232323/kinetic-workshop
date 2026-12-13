import { paintArrow } from "./tool-art.js";
import { floorY } from "./physics.js";
const ink = "#34372e",
  yellow = "#efba38",
  blue = "#608da5",
  orange = "#e56a3c",
  cream = "#f8e9c4";
function rect(c, x, y, w, h, color, r = 0, line = 1.7) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (line) {
    c.strokeStyle = ink;
    c.lineWidth = line;
    c.stroke();
  }
}
function path(c, points, color, width = 1.5, fill = false) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) {
    c.closePath();
    c.fillStyle = color;
    c.fill();
  } else {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
}
function dot(c, x, y, r, color, line = 0) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.stroke();
  }
}
function type(c, s, x, y, size, color = ink, align = "center") {
  c.font = "bold " + size + "px monospace";
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(s, x, y);
}
function bolt(c, x, y) {
  dot(c, x, y, 2.1, cream, 1);
  path(
    c,
    [
      [x - 1, y + 1],
      [x + 1, y - 1],
    ],
    ink,
    0.6,
  );
}
function target(c, x, y, r) {
  dot(c, x, y, r, cream, 1);
  for (const a of [0, Math.PI]) {
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, a, a + Math.PI / 2);
    c.fillStyle = ink;
    c.fill();
  }
}
function stripe(c, x, y, w, h) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = yellow;
  c.fillRect(x, y, w, h);
  for (let i = x - h; i < x + w + h; i += h * 1.7)
    path(
      c,
      [
        [i, y + h],
        [i + h, y],
        [i + h * 1.8, y],
        [i + h * 0.8, y + h],
      ],
      ink,
      1,
      true,
    );
  c.restore();
}
export function paintPart(c, a) {
  const { kind: k, w, h, r } = a;
  const x = -w / 2,
    y = -h / 2;
  c.lineJoin = "round";
  c.lineCap = "round";
  if (k === "arrow") {
    paintArrow(c, w, a.arrowType);
    return;
  }
  if (k === "crate") {
    rect(c, x, y, w, h, "#b9864d", 2);
    rect(c, x + 4, y + 4, w - 8, h - 8, "#ce9b60", 0, 1);
    for (let i = 1; i < 4; i++)
      path(
        c,
        [
          [x + 5, y + (i * h) / 4],
          [x + w - 5, y + (i * h) / 4 + 0.5],
        ],
        "#936c44",
        1,
      );
    for (const flip of [1, -1]) {
      c.save();
      c.scale(flip, 1);
      path(
        c,
        [
          [x + 3, y + 4],
          [x + 8, y + 3],
          [-x - 3, -y - 7],
          [-x - 3, -y - 3],
          [-x - 8, -y - 3],
          [x + 3, y + 8],
        ],
        ink,
        1,
        true,
      );
      path(
        c,
        [
          [x + 5, y + 5],
          [-x - 5, -y - 5],
        ],
        "#e6bb7f",
        4,
      );
      c.restore();
    }
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        dot(c, i * (w / 2 - 4), j * (h / 2 - 4), 1.35, ink);
  } else if (k === "beam") {
    rect(c, x, y, w, h, blue, 2);
    rect(c, x + 1, y + 1, w - 2, 3, "#a3bcc3", 1, 0);
    rect(c, x + 1, -y - 4, w - 2, 3, "#40647a", 1, 0);
    for (let i = x + 10; i < -x - 5; i += 13) {
      path(
        c,
        [
          [i - 3, 3],
          [i, -3],
          [i + 5, 3],
        ],
        "#3c5f70",
        1.35,
      );
    }
    bolt(c, x + 5, 0);
    bolt(c, -x - 5, 0);
  } else if (k === "pillar" || k === "domino") {
    rect(
      c,
      x,
      y,
      w,
      h,
      k === "pillar" ? yellow : ["#e7bb4d", blue, orange][a.shade || 0],
      2,
    );
    rect(c, x + 2, y + 3, 3, h - 6, "#fff7cc", 1, 0);
    rect(c, -x - 5, y + 2, 3, h - 4, "#0002", 0, 0);
    if (k === "pillar") {
      rect(c, x, y, w, 4, "#a78943", 1, 0.8);
      rect(c, x, -y - 4, w, 4, "#a78943", 1, 0.8);
      path(
        c,
        [
          [0, y + 9],
          [0, -y - 9],
        ],
        "#bc923b",
        1,
      );
    } else {
      path(
        c,
        [
          [x + 3, 0],
          [-x - 3, 0],
        ],
        ink,
        1,
      );
      for (let i = -1; i <= 1; i++) dot(c, 0, i * 7 - 15, 1.55, ink);
      dot(c, 0, 15, 2, ink);
    }
  } else if (k === "ball") {
    dot(c, 0, 0, r, "#e38a46", 1.8);
    c.save();
    c.beginPath();
    c.arc(0, 0, r - 1, 0, 7);
    c.clip();
    for (const off of [-1, 1]) {
      c.beginPath();
      c.ellipse(off * r * 1.12, 0, r * 0.8, r * 1.12, off * 0.18, 0, 7);
      c.lineWidth = 3;
      c.strokeStyle = ink;
      c.stroke();
    }
    path(
      c,
      [
        [-r, 0],
        [r, 0],
      ],
      ink,
      1.8,
    );
    c.beginPath();
    c.arc(-2, -2, r - 4, 3.5, 4.65);
    c.lineWidth = 2.4;
    c.strokeStyle = "#ffd492";
    c.stroke();
    c.restore();
  } else if (k === "barrel") {
    rect(c, x, y, w, h, "#80a492", 5);
    rect(c, x + 3, y + 4, 4, h - 8, "#bcd0ad", 2, 0);
    for (const yy of [y + 5, -7, 5, -y - 7])
      rect(c, x - 1, yy, w + 2, 4, "#637b70", 1, 1.1);
    target(c, 1, -1, 6);
  } else if (k === "head") {
    dot(c, 0, 0, r, "#eeb951", 1.9);
    c.save();
    c.beginPath();
    c.arc(0, 0, r - 1, 0, 7);
    c.clip();
    rect(c, -r, -3, r * 2, 11, "#383e39", 3, 0);
    rect(c, 2, -1, 11, 3, "#a1b9b4", 2, 0);
    path(
      c,
      [
        [-16, -8],
        [-5, -14],
        [8, -14],
      ],
      "#ffde88",
      2.8,
    );
    c.restore();
    target(c, -12, 2, 4.5);
  } else if (k === "torso") {
    rect(c, x, y, w, h, orange, 9);
    rect(c, x + 4, y + 5, w - 8, 15, "#f0a348", 5, 1);
    rect(c, x + 3, -y - 11, w - 6, 8, "#515653", 3, 1);
    target(c, 0, -2, 8);
    for (const s of [-1, 1]) {
      bolt(c, s * 12, -16);
      path(
        c,
        [
          [s * 14, 2],
          [s * 11, 10],
        ],
        "#993c24",
        1.5,
      );
    }
  } else if (k === "hip") {
    rect(c, x, y, w, h, "#4c5652", 6);
    rect(c, -7, -5, 14, 10, "#a8aca0", 3, 1);
    bolt(c, 0, 0);
  } else if (k === "limb") {
    rect(c, x, y, w, h, a.type === "boot" ? "#4b5853" : orange, w * 0.48);
    rect(c, x + 2, y + 3, Math.max(2, w * 0.22), h * 0.49, "#efb17b", 2, 0);
    dot(c, 0, y + 4, w * 0.34, "#b1afa0", 1);
    dot(c, 0, y + 4, 1.5, ink);
    if (a.type === "glove" || a.type === "boot")
      rect(c, x, -y - 10, w, 10, "#444c46", 4, 1);
  }
}
export function thumbnail(canvas, kind) {
  const c = canvas.getContext("2d");
  canvas.width = 104;
  canvas.height = 88;
  c.translate(52, 44);
  if (kind === "dummy") {
    c.scale(0.6, 0.6);
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 22, 1);
      c.rotate(-s * 0.28);
      paintPart(c, { kind: "limb", type: "glove", w: 11, h: 33 });
      c.restore();
      c.save();
      c.translate(s * 11, 36);
      paintPart(c, { kind: "limb", type: "boot", w: 14, h: 31 });
      c.restore();
    }
    paintPart(c, { kind: "torso", w: 35, h: 41 });
    c.translate(0, -38);
    paintPart(c, { kind: "head", r: 18 });
    return;
  }
  c.rotate(kind === "beam" ? -0.29 : kind === "domino" ? 0.18 : -0.1);
  const size = {
    crate: { w: 56, h: 56 },
    ball: { r: 29 },
    beam: { w: 89, h: 19 },
    barrel: { w: 44, h: 60 },
    domino: { w: 25, h: 61 },
  }[kind];
  paintPart(c, { kind, ...size });
}
function gantry(c, g) {
  const x = g.x,
    left = x - 76,
    base = floorY;
  rect(c, left - 12, base - 9, 42, 8, "#737c72", 2);
  rect(c, left - 5, g.y - 13, 16, base - g.y + 5, "#8a9c8f", 1);
  for (let y = g.y + 7; y < base - 23; y += 26) {
    path(
      c,
      [
        [left - 3, y],
        [left + 8, y + 19],
        [left - 3, y + 19],
        [left + 8, y],
      ],
      "#4d635a",
      1.3,
    );
  }
  path(
    c,
    [
      [left + 8, g.y + 47],
      [x - 14, g.y - 9],
    ],
    ink,
    7,
  );
  path(
    c,
    [
      [left + 8, g.y + 47],
      [x - 14, g.y - 9],
    ],
    "#a1b2a1",
    4,
  );
  rect(c, left - 10, g.y - 21, x - left + 27, 14, "#d9a932", 2);
  stripe(c, left - 8, g.y - 18, x - left + 23, 7);
  rect(c, x - 8, g.y - 11, 16, 12, "#58675e", 2);
  dot(c, x, g.y, 5, yellow, 1.5);
  bolt(c, left, g.y - 14);
  stripe(c, left - 6, base - 24, 18, 10);
}
export function background(c, s, view) {
  const { left, right, top, bottom } = view,
    w = s.width;
  c.fillStyle = "#efefe4";
  c.fillRect(left, top, right - left, bottom - top);
  for (let x = Math.floor(left / 20) * 20; x <= right; x += 20)
    path(
      c,
      [
        [x, top],
        [x, floorY],
      ],
      x % 100 === 0 ? "#d2d7c9" : "#dfe2d6",
      0.65,
    );
  for (let y = Math.floor(top / 20) * 20; y <= floorY; y += 20)
    path(
      c,
      [
        [left, y],
        [right, y],
      ],
      y % 100 === 0 ? "#d2d7c9" : "#dfe2d6",
      0.65,
    );
  for (let x = 0; x < w; x += 100)
    for (let y = 20; y < floorY; y += 100) {
      path(
        c,
        [
          [x - 3, y],
          [x + 3, y],
        ],
        "#b8c0b1",
        0.9,
      );
      path(
        c,
        [
          [x, y - 3],
          [x, y + 3],
        ],
        "#b8c0b1",
        0.9,
      );
    }
  // Faded industrial skyline behind the workbench.
  c.save();
  c.globalAlpha = 0.33;
  const horizon = 299;
  for (let i = 0; i < 10; i++) {
    const x = i * 133 - 61,
      h = 18 + ((i * 31) % 47);
    path(
      c,
      [
        [x, horizon],
        [x, horizon - h],
        [x + 16, horizon - h],
        [x + 31, horizon - h - 9],
        [x + 31, horizon - h],
        [x + 48, horizon - h - 9],
        [x + 48, horizon - h],
        [x + 69, horizon - h - 9],
        [x + 69, horizon],
        [x, horizon],
      ],
      "#c7d0c0",
      1,
      true,
    );
    if (i % 3 === 0) {
      rect(c, x + 76, horizon - h - 36, 6, h + 36, "#c4cdbc", 0, 0);
      rect(c, x + 89, horizon - h - 21, 5, h + 21, "#c4cdbc", 0, 0);
    }
  }
  c.restore();
  for (let x = -20; x < w + 30; x += 47) {
    path(
      c,
      [
        [x, 297],
        [x, 319],
      ],
      "#c6cec0",
      1,
    );
    path(
      c,
      [
        [x, 299],
        [x + 47, 299],
      ],
      "#c6cec0",
      1,
    );
  }
  c.fillStyle = "#d5d6c7";
  c.fillRect(left, floorY, right - left, bottom - floorY);
  path(
    c,
    [
      [left, floorY],
      [right, floorY],
    ],
    ink,
    2,
  );
  for (let x = Math.floor(left / 12) * 12; x < right + 12; x += 12)
    path(
      c,
      [
        [x, floorY + 2],
        [x - 6, floorY + 8],
      ],
      "#939888",
      1,
    );
  path(
    c,
    [
      [left, floorY + 10],
      [right, floorY + 10],
    ],
    "#b3b7a7",
    1,
  );
  for (let x = 0; x <= w; x += 25) {
    path(
      c,
      [
        [x, floorY + 12],
        [x, floorY + (x % 100 === 0 ? 21 : 16)],
      ],
      "#737b6b",
      0.9,
    );
    if (x % 100 === 0)
      type(
        c,
        String(x / 100).padStart(2, "0"),
        x + 4,
        floorY + 24,
        7,
        "#687160",
        "left",
      );
  }
  if (s.gantry) gantry(c, s.gantry);
  if (s.key === "moon") {
    c.setLineDash([5, 5]);
    path(
      c,
      [
        [w * 0.38, 65],
        [w * 0.92, 65],
      ],
      "#75897c",
      1.5,
    );
    c.setLineDash([]);
    type(c, "MOON LINE", w * 0.85, 60, 8, "#536757");
  }
}
// The contact point is midway between the rubber tips. Draw in screen pixels
// so the tool remains legible when a saved scene is opened on a smaller screen.
export function paintGrabber(c, jaw, available, holding) {
  c.lineJoin = "round";
  c.lineCap = "round";
  const spread = 12 - 9 * jaw;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const arm = [
      [6, -25],
      [spread + 7, -13],
      [spread + 4, -3],
      [spread, 0],
    ];
    path(c, arm, ink, 6);
    path(c, arm, "#bcc7ba", 3.1);
    path(
      c,
      [
        [spread + 4, -4],
        [spread, 0],
      ],
      ink,
      4,
    );
    dot(c, spread + 7, -13, 2.6, cream, 1.3);
    c.restore();
  }
  rect(c, -6, -41, 12, 7, "#6f7c73", 2);
  rect(c, -12, -35, 24, 13, yellow, 4);
  for (const side of [-1, 1]) bolt(c, side * 8, -28);
  rect(
    c,
    -4,
    -31,
    8,
    5,
    holding ? "#f07b45" : available ? "#70d994" : "#eee9cc",
    2,
    1,
  );
}
function paintTornado(c, s) {
  const storm = s.tornado,
    unit = Math.min(s.width / 11, 52) * storm.scale;
  c.save();
  c.translate(s.width * storm.progress, floorY);
  c.scale(unit, unit);
  const haze = c.createLinearGradient(-1.7, 0, 1.7, 0);
  haze.addColorStop(0, "#687b8e11");
  haze.addColorStop(0.5, "#78899e60");
  haze.addColorStop(1, "#afc4ce22");
  c.fillStyle = haze;
  c.beginPath();
  c.moveTo(-0.1, 0);
  c.bezierCurveTo(-0.26, -1, -1.15, -3, -1.84, -4.7);
  c.quadraticCurveTo(0, -4.93, 1.66, -4.7);
  c.bezierCurveTo(0.92, -3, 0.31, -1, 0.1, 0);
  c.fill();
  for (const [phase, color, width] of [
    [0, "#667287b8", 0.24],
    [2.6, "#8194aaca", 0.19],
    [0.2, "#deedf5ed", 0.055],
    [2.9, "#b9d8e3e0", 0.045],
  ]) {
    c.fillStyle = color;
    c.beginPath();
    for (const edge of [-1, 1])
      for (let i = 0; i <= 80; i++) {
        const t = (edge < 0 ? i : 80 - i) / 80,
          h = Math.max(
            0,
            t + (edge * width * (0.12 + t) * Math.sin(Math.PI * t)) / 5,
          );
        const x =
          0.17 * Math.sin(5 * h) +
          (0.17 + 1.72 * h ** 0.78) * Math.cos(phase + storm.age * 7 + t * 16);
        if (i === 0 && edge < 0) c.moveTo(x, -0.08 - 4.7 * h);
        else c.lineTo(x, -0.08 - 4.7 * h);
      }
    c.closePath();
    c.fill();
  }
  c.fillStyle = "#847a69";
  for (let i = 0; i < 17; i++) {
    const t = (i * 0.618 + storm.age * 0.61) % 1,
      a = i * 2.4 + storm.age * 7;
    c.fillRect((0.38 + 1.9 * t) * Math.cos(a), -0.15 - 4.6 * t, 0.09, 0.065);
  }
  c.restore();
}
function paintFlood(c, s) {
  const { progress, height, age } = s.flood;
  c.save();
  c.beginPath();
  c.rect(0, -200, s.width, floorY + 250);
  c.clip();
  c.translate(progress * s.width, floorY);
  c.scale(Math.min(1.4, s.width / 800), height);
  const water = c.createLinearGradient(0, -155, 0, 3);
  water.addColorStop(0, "#d4fff6");
  water.addColorStop(0.2, "#62d9dc");
  water.addColorStop(0.6, "#0f99b2");
  water.addColorStop(1, "#197f9c");
  c.globalAlpha = 0.88 * Math.min(1, height * 3);
  c.fillStyle = water;
  const chop = 5 * Math.sin(age * 9);
  c.beginPath();
  c.moveTo(-192, 0);
  c.bezierCurveTo(-112, -7, -89, -22, -59, -95);
  c.bezierCurveTo(-33, -160 + chop, 9, -172 + chop, 22, -128 + chop);
  c.bezierCurveTo(-9, -153 + chop, -17, -106, 1, -74);
  c.bezierCurveTo(12, -45, 3, -15, 42, -1);
  c.closePath();
  c.fill();
  c.strokeStyle = "#e1fff6";
  c.lineWidth = 5;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-52, -109);
  c.bezierCurveTo(-28, -163 + chop, 10, -168 + chop, 21, -129 + chop);
  c.bezierCurveTo(9, -140 + chop, -1, -135, -6, -128);
  c.stroke();
  c.strokeStyle = "#7ae3e1";
  c.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-145 + i * 13, -4 - i * 4);
    c.quadraticCurveTo(
      -66 + i * 7,
      -18 - i * 7,
      -42 + i * 7,
      -82 - i * 9 + chop,
    );
    c.stroke();
  }
  c.fillStyle = "#edfff8";
  for (let i = 0; i < 20; i++) {
    const f = (i * 0.618 + age * 1.7) % 1;
    c.beginPath();
    c.ellipse(
      2 + (i % 6) * 2 + f * 42,
      -142 + chop - f * 83 + 112 * f * f + (i % 5) * 3,
      1.7,
      2.7,
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.restore();
}
export function renderWorld(c, s, v, input, fx) {
  background(c, s, v);
  if (s.profile)
    for (let i = 0; i < s.profile.length; i++) {
      const h = s.profile[i];
      if (!h) continue;
      c.fillStyle = "#715648";
      c.fillRect(i * 10, floorY - 1, 10, h + 1);
      c.fillStyle = "#523e39";
      c.fillRect(i * 10, floorY + h - 4, 10, 4);
      c.fillStyle = "#a78366";
      c.fillRect(i * 10 + 1, floorY + h * 0.5, 5, 1.6);
    }
  for (const m of input.floorMarks || []) {
    c.save();
    c.translate(m.x, s.surfaceY(m.x) + 1);
    c.globalAlpha = 0.75 * Math.min(1, m.life);
    c.beginPath();
    c.ellipse(0, 0, 13, 3, 0, 0, 2 * Math.PI);
    c.fillStyle = m.mode === "freeze" ? "#82d7ea" : "#6d4336";
    c.fill();
    c.strokeStyle = m.mode === "freeze" ? "#e2feff" : "#e99952";
    c.lineWidth = 1;
    for (let i = -6; i <= 6; i += 4) {
      c.beginPath();
      c.moveTo(i - 2, 1.5);
      c.lineTo(i, -1);
      c.lineTo(i + 2, -0.5);
      c.stroke();
    }
    c.restore();
  }
  for (const b of s.bodies) {
    const h = Math.max(0, s.surfaceY(b.position.x) - b.bounds.max.y),
      radius = Math.max(4, (b.bounds.max.x - b.bounds.min.x) * 0.45);
    c.fillStyle = "rgba(60,65,46," + Math.max(0.015, 0.13 - h * 0.0006) + ")";
    c.beginPath();
    c.ellipse(
      b.position.x + 3,
      s.surfaceY(b.position.x) - 1,
      radius,
      2.7,
      0,
      0,
      7,
    );
    c.fill();
  }
  if (s.tether) {
    const t = s.tether,
      b = t.bodyB;
    const end = Matter.Vector.add(
      b.position,
      Matter.Vector.rotate(t.pointB, b.angle - t.angleB),
    );
    path(
      c,
      [
        [t.pointA.x, t.pointA.y],
        [end.x, end.y],
      ],
      "#505b52",
      2,
    );
  }
  for (const b of s.bodies) {
    c.save();
    c.translate(b.position.x, b.position.y);
    c.rotate(b.angle);
    paintPart(c, b.plugin.art);
    if (b.frost || b.heat > 0.015) {
      const a = b.plugin.art;
      c.beginPath();
      if (a.r) c.arc(0, 0, a.r, 0, 2 * Math.PI);
      else c.roundRect(-a.w / 2, -a.h / 2, a.w, a.h, Math.min(3, a.w / 3));
      c.clip();
      const r = a.r || Math.max(a.w, a.h);
      c.fillStyle = b.frost
        ? "#6fcdf89c"
        : "rgba(69,27,12," + (0.17 + b.heat * 0.65) + ")";
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.strokeStyle = b.frost ? "#e5fbffd9" : "rgba(255,145,52," + b.heat + ")";
      c.lineWidth = 1.2;
      c.beginPath();
      for (let i = -r; i < r; i += 13) {
        c.moveTo(i, -r);
        c.lineTo(i + 5, -3);
        c.lineTo(i - 2, 3);
        c.lineTo(i + 6, r);
      }
      c.stroke();
    }
    c.restore();
  }
  if (s.flood.active) paintFlood(c, s);
  if (s.tornado.active) paintTornado(c, s);
  for (const burst of s.bursts) {
    const t = burst.age / 0.65,
      quake = burst.type === "quake",
      r = burst.radius * (1 - (1 - t) ** 2);
    c.save();
    c.translate(burst.x, burst.y);
    c.globalAlpha = Math.max(0, 1 - t);
    c.strokeStyle = quake ? "#885ce3" : "#ef7545";
    c.fillStyle = quake ? "#a784ef24" : "#ffac5829";
    c.lineWidth = 2 + 4 * (1 - t);
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    c.strokeStyle = quake ? "#e4dcff" : "#ffedaf";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      c.fillStyle = i % 2 ? "#ffdc9b" : quake ? "#a981da" : "#d7734c";
      c.fillRect(
        Math.cos(a) * r * 0.8,
        Math.sin(a) * r * 0.8 + 20 * t * t,
        4,
        3,
      );
    }
    c.restore();
  }
  if (s.marked) {
    const p = s.marked.position;
    c.save();
    c.translate(p.x, p.y);
    c.strokeStyle = s.won ? "#376a4d" : "#9f3227";
    c.lineWidth = 2.2;
    c.setLineDash([4, 3]);
    c.beginPath();
    c.arc(0, 0, 16, 0, 7);
    c.stroke();
    c.restore();
  }
  if (input.p && input.selected) {
    c.save();
    c.translate(input.p.x, input.p.y);
    c.rotate(input.selected === "dummy" ? 0 : input.angle);
    c.globalAlpha = 0.66;
    if (input.selected === "dummy") {
      paintPart(c, { kind: "torso", w: 37, h: 51 });
      c.translate(0, -49);
      paintPart(c, { kind: "head", r: 19 });
    } else paintPart(c, { kind: input.selected, ...input.size });
    c.restore();
  }
  if (input.showClaw && input.p) {
    c.save();
    c.translate(input.p.x, input.p.y);
    c.scale(1 / v.scale, 1 / v.scale);
    // Point inward near the upper rim so the housing remains visible.
    const clearance = (input.p.y - v.top) * v.scale;
    if (clearance < 45) c.rotate(Math.PI * (1 - Math.max(0, clearance) / 45));
    paintGrabber(c, input.jaw, input.canGrab, input.held);
    c.restore();
  }
  for (const f of fx) {
    c.globalAlpha = Math.min(1, f.life * 2);
    rect(c, f.x, f.y, f.size, f.size * 0.65, f.color, 1, 0);
  }
  c.globalAlpha = 1;
}
