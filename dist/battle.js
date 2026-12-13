import { spirits, spiritWaves } from "./elements.js";
// Enemies advance on simulation time so pause and slow motion work
// the same way for their movement, spawns, projectile flight and the gate.
const lanes = [-2.7, 0.3, 3.1, -1.3, 2.1, -3.8, 1.2];
export const runnerTypes = {
  ...spirits,
  skimmer: {
    name: "Skimmer",
    gateDamage: 1,
    health: 1,
    speed: 1.32,
    scale: 1,
    color: 0x388de1,
    size: [1.48, 0.46, 0.85],
  },
  viper: {
    name: "Viper",
    gateDamage: 1,
    health: 2,
    speed: 1.18,
    scale: 1,
    color: 0x9bc935,
    size: [0.69, 0.51, 1.52],
  },
  scout: {
    name: "Scout",
    gateDamage: 1,
    health: 1,
    speed: 1.55,
    scale: 0.87,
    color: 0x37ad9b,
  },
  striker: {
    name: "Striker",
    gateDamage: 1,
    health: 2,
    speed: 1,
    scale: 1,
    color: 0xe8883d,
  },
  bulwark: {
    name: "Bulwark",
    gateDamage: 2,
    health: 4,
    speed: 0.65,
    scale: 1.22,
    color: 0x8261be,
  },
};
const waves = [
  ["scout", "skimmer", "striker", "bulwark", "viper"],
  ["viper", "striker", "skimmer", "scout", "bulwark"],
  ["skimmer", "viper", "bulwark", "scout", "striker", "viper", "bulwark"],
];
export function newBattle() {
  return {
    phase: "ready",
    wave: 0,
    gate: 3,
    stopped: 0,
    remaining: 0,
    spawned: 0,
    timer: 0,
  };
}
export function startWave(b) {
  if (b.phase !== "ready" && b.phase !== "between") return;
  b.phase = "active";
  b.wave++;
  b.remaining = (b.elemental ? spiritWaves : waves)[b.wave - 1].length;
  b.timer = 0;
}
export function advanceBattle(sim, dt) {
  const b = sim.battle;
  if (b.phase !== "active") return;
  b.timer -= dt;
  if (b.remaining && b.timer <= 0 && sim.parts.length < 160) {
    const x = lanes[b.spawned % lanes.length];
    const roster = (b.elemental ? spiritWaves : waves)[b.wave - 1];
    const variant = roster[roster.length - b.remaining];
    const height =
      variant === "skimmer" || spirits[variant]?.flies
        ? 2.45
        : variant === "viper"
          ? 0.27
          : 1.05;
    const bot = sim.piece(
      "runner",
      [x, height, sim.layout.back + 1.7],
      0,
      variant,
    );
    bot.lane = x;
    bot.stride = b.spawned * 1.7;
    b.spawned++;
    b.remaining--;
    b.timer = Math.max(1.5, 2.9 - 0.34 * b.wave);
  }
  for (const bot of sim.parts.filter((p) => p.kind === "runner")) {
    if (!bot.health && bot.spinLeft) continue;
    if (bot.position.y < 0.05) {
      sim.defeat(bot);
      continue;
    }
    if (bot.position.z >= 6.05) {
      sim.remove(bot);
      b.gate = Math.max(0, b.gate - runnerTypes[bot.variant].gateDamage);
      if (b.gate === 0) {
        b.phase = "lost";
        break;
      }
      continue;
    }
    if (bot.pearl || bot.frost || sim.held?.body === bot) continue;
    bot.stun = Math.max(0, (bot.stun || 0) - dt);
    if (bot.stun) continue;
    const pace = (0.82 + b.wave * 0.21) * runnerTypes[bot.variant].speed,
      x = bot.position.x;
    const start = sim.layout.back + 1.7;
    const progress = Math.max(
      0,
      Math.min(1, (bot.position.z - start) / (6.05 - start)),
    );
    let lane = bot.lane + (0.15 - bot.lane) * progress;
    if (bot.variant === "skimmer" || spirits[bot.variant]?.flies) {
      const altitude = 2.45 + 0.29 * Math.sin(bot.stride * 0.42);
      bot.velocity.y =
        Math.max(-2.2, Math.min(2.2, (altitude - bot.position.y) * 3.5)) +
        9.81 * dt;
      lane +=
        (bot.variant === "kite" ? 1.05 : 0.42) * Math.sin(bot.stride * 0.28);
    } else if (bot.variant === "bell") {
      lane += 0.68 * Math.sin(bot.stride * 0.46);
    } else if (bot.variant === "viper") {
      lane += 1.15 * Math.sin(bot.stride * 0.36);
    }
    bot.wakeUp();
    bot.velocity.x = Math.max(-1.5, Math.min(1.5, (lane - x) * 1.5));
    bot.velocity.z = pace;
    bot.stride += dt * Math.max(0.4, bot.velocity.z) * 5;
  }
  if (
    b.phase === "active" &&
    !b.remaining &&
    !sim.parts.some((p) => p.kind === "runner")
  ) {
    b.phase = b.wave >= 3 ? "won" : "between";
    sim.won = b.phase === "won";
  }
}
