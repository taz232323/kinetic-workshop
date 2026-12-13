// Elemental Battle uses the world's fixed timestep for casting, flight and traps.
export const spells = {
  fire: {
    name: "Fireball",
    cooldown: 0.32,
    radius: 3.1,
    damage: 4,
    speed: 40,
    color: "#db6841",
    gesture: "Steady open palm",
  },
  earth: {
    name: "Faultline",
    cooldown: 0.78,
    radius: 3.25,
    damage: 5,
    delay: 0.065,
    color: "#978144",
    gesture: "Hold a fist",
  },
  water: {
    name: "Tide Pearl",
    cooldown: 1.15,
    radius: 3.4,
    damage: 2,
    popDamage: 2,
    trapTime: 1.4,
    color: "#348dad",
    gesture: "Sweep two fingers",
  },
  wind: {
    name: "Crosswind",
    cooldown: 0.48,
    radius: 4.1,
    damage: 2,
    color: "#788cb3",
    gesture: "Sweep an open palm",
  },
};
export const spirits = {
  kiln: {
    name: "Kiln Moth",
    health: 2,
    speed: 0.91,
    gateDamage: 1,
    scale: 1,
    color: 0xf1753c,
    size: [1.45, 0.76, 0.85],
    flies: true,
  },
  bell: {
    name: "Tidebell",
    health: 3,
    speed: 0.65,
    gateDamage: 1,
    scale: 1,
    color: 0x44b6d0,
    size: [1.14, 1.45, 1.02],
  },
  hart: {
    name: "Geode Hart",
    health: 5,
    speed: 0.53,
    gateDamage: 2,
    scale: 1,
    color: 0x9a82c8,
    size: [1.12, 1.75, 1.48],
  },
  kite: {
    name: "Gale Kite",
    health: 2,
    speed: 1.0,
    gateDamage: 1,
    scale: 1,
    color: 0x94d7ae,
    size: [1.68, 0.65, 1.05],
    flies: true,
  },
};
export const spiritWaves = [
  ["kiln", "bell", "hart", "kite"],
  ["kite", "bell", "kiln", "hart", "bell", "kite"],
  ["kiln", "kite", "hart", "bell", "kite", "hart", "kiln"],
];
export class ElementGesture {
  reset() {
    this.pose = null;
  }
  sample(pose, p, aspect, now, gap = false) {
    if (!pose || gap || pose !== this.pose || now - this.last > 150) {
      this.pose = pose;
      this.origin = { ...p };
      this.still = { ...p };
      this.since = this.steadySince = now;
      this.fired = false;
    }
    this.last = now;
    if (!pose || this.fired) return null;
    const dx = (p.x - this.origin.x) * aspect,
      dy = p.y - this.origin.y;
    let type;
    if (
      pose !== "fist" &&
      now - this.since <= 670 &&
      now - this.since >= 60 &&
      Math.abs(dx) >= 0.085 &&
      Math.abs(dx) > Math.abs(dy) * 1.45
    )
      type = pose === "pair" ? "water" : "wind";
    if (Math.hypot((p.x - this.still.x) * aspect, p.y - this.still.y) > 0.035) {
      this.still = { ...p };
      this.steadySince = now;
    }
    if (!type && pose !== "pair" && now - this.steadySince >= 240)
      type = pose === "fist" ? "earth" : "fire";
    if (!type && now - this.since > 670) {
      this.origin = { ...p };
      this.since = now;
    }
    if (!type) return null;
    this.fired = true;
    return {
      type,
      direction: Math.sign(dx) || 1,
      point: type === "wind" || type === "water" ? this.origin : p,
    };
  }
}
export function newElements() {
  return { cooldowns: { fire: 0, earth: 0, water: 0, wind: 0 }, effects: [] };
}
export function castElement(sim, type, point, direction = 1) {
  const state = sim.elements;
  if (
    !state ||
    !Object.hasOwn(spells, type) ||
    state.cooldowns[type] > 0 ||
    sim.battle.phase !== "active"
  )
    return false;
  const x = Math.max(-5.8, Math.min(5.8, point.x)),
    y = Math.max(0.2, Math.min(5, point.y)),
    z = Math.max(sim.layout.back + 0.3, Math.min(7, point.z));
  state.cooldowns[type] = spells[type].cooldown;
  state.effects.push({
    type,
    x,
    y,
    z,
    direction: direction < 0 ? -1 : 1,
    age: 0,
    applied: false,
    duration:
      type === "fire"
        ? Math.max(
            0.085,
            Math.hypot(x - 1.65, y - 1.85, z - 7.1) / spells.fire.speed,
          )
        : type === "earth"
          ? 0.82
          : type === "water"
            ? 0.72
            : 0.53,
  });
  return true;
}
export function flamePosition(e, t) {
  const u = Math.min(1, t / e.duration);
  return {
    x: 1.65 + (e.x - 1.65) * u,
    y: 1.85 + (e.y - 1.85) * u + 0.5 * Math.sin(Math.PI * u),
    z: 7.1 + (e.z - 7.1) * u,
  };
}
function strike(sim, body, element, amount = spells[element].damage) {
  const { x, y, z } = body.position;
  sim.elements.effects.push({
    type: "hit",
    element,
    amount,
    x,
    y: y + 0.85,
    z,
    age: 0,
    duration: 0.61,
    applied: true,
  });
  sim.damageRunner(body, amount);
}
function fireImpact(sim, e, p) {
  e.type = "flare";
  Object.assign(e, p, { age: 0, duration: 0.46, applied: true });
  for (const b of sim.parts.filter(
    (b) => b.kind === "runner" && b.health > 0,
  )) {
    if (
      Math.hypot(b.position.x - p.x, b.position.y - p.y, b.position.z - p.z) <
      spells.fire.radius
    )
      strike(sim, b, "fire");
  }
}
export function advanceElements(sim, dt) {
  const state = sim.elements;
  for (const type of Object.keys(spells))
    state.cooldowns[type] = Math.max(0, state.cooldowns[type] - dt);
  const enemies = sim.parts.filter((b) => b.kind === "runner" && b.health > 0);
  for (const b of enemies)
    if (b.pearl > 0) {
      b.pearl = Math.max(0, b.pearl - dt);
      if (!b.pearl) {
        const { x, y, z } = b.position;
        state.effects.push({
          type: "spray",
          x,
          y,
          z,
          age: 0,
          duration: 0.38,
          applied: true,
        });
        strike(sim, b, "water", spells.water.popDamage);
        continue;
      }
      b.wakeUp();
      b.velocity.x *= 0.96;
      b.velocity.z *= 0.9;
      b.velocity.y = (2.2 - b.position.y) * 3 + 9.81 * dt;
    }
  for (const e of state.effects) {
    e.age += dt;
    if (e.type === "fire") {
      const p = flamePosition(e, e.age);
      if (
        e.age >= e.duration ||
        enemies.some(
          (b) =>
            b.health &&
            Math.hypot(
              b.position.x - p.x,
              b.position.y - p.y,
              b.position.z - p.z,
            ) <
              0.22 + Math.min(0.83, b.boundingRadius),
        )
      )
        fireImpact(sim, e, p);
      continue;
    }
    if (e.applied || (e.type === "earth" && e.age < spells.earth.delay))
      continue;
    e.applied = true;
    for (const b of enemies) {
      if (!b.health) continue;
      const r = Math.hypot(b.position.x - e.x, b.position.z - e.z);
      if (
        e.type === "earth" &&
        r <= spells.earth.radius &&
        b.position.y < 1.85
      ) {
        strike(sim, b, "earth");
        b.wakeUp();
        b.velocity.y = 6.2;
        b.stun = 1.0;
      } else if (e.type === "water" && r <= spells.water.radius && !b.pearl) {
        strike(sim, b, "water");
        if (!b.health) continue;
        b.pearl = spells.water.trapTime;
        b.wakeUp();
        b.velocity.set(0, 1.7, 0);
      } else if (e.type === "wind" && r <= spells.wind.radius) {
        b.wakeUp();
        strike(sim, b, "wind");
        b.velocity.x = 9.4 * e.direction;
        b.velocity.z *= 0.25;
        b.lane = Math.max(
          -4.8,
          Math.min(4.8, b.position.x + 4.6 * e.direction),
        );
        b.stun = 0.83;
      }
    }
  }
  state.effects = state.effects.filter((e) => e.age < e.duration);
}
