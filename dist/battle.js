// Robot runners advance on simulation time so pause and slow motion work
// the same way for their movement, spawns, projectile flight and the gate.
const lanes = [-2.7, 0.3, 3.1, -1.3, 2.1, -3.8, 1.2];
export const runnerTypes = {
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
  ["scout", "striker", "scout", "bulwark"],
  ["striker", "scout", "bulwark", "scout", "striker"],
  ["scout", "bulwark", "striker", "scout", "striker", "bulwark"],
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
  b.remaining = waves[b.wave - 1].length;
  b.timer = 0;
}
export function advanceBattle(sim, dt) {
  const b = sim.battle;
  if (b.phase !== "active") return;
  b.timer -= dt;
  if (b.remaining && b.timer <= 0 && sim.parts.length < 160) {
    const x = lanes[b.spawned % lanes.length];
    const roster = waves[b.wave - 1];
    const variant = roster[roster.length - b.remaining];
    const bot = sim.piece("runner", [x, 1.05, -10.3], 0, variant);
    bot.lane = x;
    bot.stride = b.spawned * 1.7;
    b.spawned++;
    b.remaining--;
    b.timer = Math.max(1.5, 3.1 - 0.35 * b.wave);
  }
  for (const bot of sim.parts.filter((p) => p.kind === "runner")) {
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
    if (bot.frost || sim.held?.body === bot) continue;
    bot.stun = Math.max(0, (bot.stun || 0) - dt);
    if (bot.stun) continue;
    const pace = (0.76 + b.wave * 0.19) * runnerTypes[bot.variant].speed,
      x = bot.position.x;
    const lane =
      bot.lane + (0.15 - bot.lane) * Math.max(0, (bot.position.z + 10) / 17);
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
