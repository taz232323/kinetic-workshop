import { arrowTypes } from "./arrow-types.js";
// The workshop bow and its foam arrows share the brass, teal and walnut
// palette of the yard's other tools. Draw the overlay in logical pixels.
export function paintArrow(ctx, length = 39, type = "foam") {
  const tail = -length / 2,
    tip = length / 2;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.3;
  ctx.fillStyle = "#e6bd76";
  ctx.strokeStyle = "#453e34";
  ctx.beginPath();
  ctx.rect(tail, -1.6, length - 3, 3.2);
  ctx.fill();
  ctx.stroke();
  for (const sign of [-1, 1]) {
    ctx.fillStyle = sign < 0 ? "#75ddc3" : "#328f81";
    ctx.beginPath();
    ctx.moveTo(tail - 1, 0);
    ctx.lineTo(tail - 4, sign * 5.4);
    ctx.lineTo(tail + 4, sign * 5.1);
    ctx.lineTo(tail + 10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = arrowTypes[type].color;
  ctx.beginPath();
  ctx.roundRect(tip - 6, -3.6, 7.5, 7.2, 2.8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
export function paintBow(
  ctx,
  origin,
  aim,
  scale,
  charge,
  ready,
  type = "foam",
) {
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.rotate(Math.atan2(aim.y - origin.y, aim.x - origin.x));
  ctx.scale(1 / scale, 1 / scale);
  const back = -10 - charge * 17,
    tip = -9 - charge * 4,
    span = 34 - charge * 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tip, -span);
  ctx.lineTo(back, 0);
  ctx.lineTo(tip, span);
  ctx.strokeStyle = "#293b38";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = "#fff3c3";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const [color, width] of [
    ["#364840", 7],
    ["#cc9950", 4.5],
    ["#f5cf82", 1.4],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(tip, -span);
    ctx.bezierCurveTo(tip + 3, -25, 11, -19, 6, 0);
    ctx.bezierCurveTo(11, 19, tip + 3, 25, tip, span);
    ctx.stroke();
  }
  ctx.fillStyle = "#246e65";
  ctx.fillRect(3, -7, 7, 14);
  ctx.translate(back + 20, 0);
  paintArrow(ctx, 43, type);
  ctx.restore();
  paintSight(ctx, aim, scale, charge, ready);
}
export function paintSight(ctx, aim, scale, charge, ready, label = "") {
  ctx.save();
  ctx.translate(aim.x, aim.y);
  ctx.scale(1 / scale, 1 / scale);
  ctx.strokeStyle = "#173d3c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = ready ? "#93ffcc" : "#f4cd7f";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 10, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * charge);
  ctx.stroke();
  ctx.fillStyle = ready ? "#0d786c" : "#614f39";
  ctx.fillRect(-1.4, -1.4, 2.8, 2.8);
  if (label) {
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = ctx.measureText(label).width + 14;
    ctx.fillStyle = "#233b36";
    ctx.beginPath();
    ctx.roundRect(-width / 2, -36, width, 18, 4);
    ctx.fill();
    ctx.fillStyle = "#fff8dc";
    ctx.fillText(label, 0, -27);
  }
  ctx.restore();
}
export function paintSideLaser(ctx, p, view, mode, time) {
  const ice = mode === "freeze";
  const origin = {
    x: view.right + 12 / view.scale,
    y: view.bottom + 40 / view.scale,
  };
  const dx = p.x - origin.x,
    dy = p.y - origin.y,
    length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.rotate(Math.atan2(dy, dx));
  const cone = (near, far, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -near);
    ctx.lineTo(length, -far);
    ctx.lineTo(length, far);
    ctx.lineTo(0, near);
    ctx.closePath();
    ctx.fill();
  };
  cone(18 / view.scale, 3.8 / view.scale, ice ? "#328df343" : "#f16a2350");
  cone(10 / view.scale, 2.6 / view.scale, ice ? "#51d9ffb0" : "#ffa33fca");
  cone(3.8 / view.scale, 1.1 / view.scale, ice ? "#eaffff" : "#fff2b8");
  ctx.restore();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1 / view.scale, 1 / view.scale);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 18);
  glow.addColorStop(0, ice ? "#dfffff" : "#fff5b4");
  glow.addColorStop(0.34, ice ? "#5bd9ffca" : "#ffad5acf");
  glow.addColorStop(1, ice ? "#69ceff00" : "#e65f2100");
  ctx.fillStyle = glow;
  ctx.fillRect(-18, -18, 36, 36);
  ctx.strokeStyle = ice ? "#9deeff" : "#ff9f38";
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 8; i++) {
    const phase = (time * 0.0018 + i / 8) % 1,
      theta = i * 2.4,
      r = 4 + phase * 15;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.moveTo(Math.cos(theta) * r, Math.sin(theta) * r - phase * 3);
    ctx.lineTo(
      Math.cos(theta) * (r + 3),
      Math.sin(theta) * (r + 3) - phase * 4,
    );
    ctx.stroke();
  }
  ctx.restore();
}
