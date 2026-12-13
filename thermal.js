// Both simulation engines advance at 120 Hz. The engine owns the transition
// between dynamic and fixed bodies, while exposure and cooling share one clock.
export function expose(part, mode, setFrost) {
  const dt = 1 / 120;
  if (mode === "freeze") {
    part.heat = 0;
    setFrost(part, 4);
  } else if (mode === "burn") {
    if (part.frost) setFrost(part, Math.max(0, part.frost - 16 * dt));
    else part.heat += dt / 1.3;
  } else {
    if (part.frost) setFrost(part, Math.max(0, part.frost - dt));
    part.heat = Math.max(0, part.heat - dt * 0.55);
  }
  return part.heat >= 1;
}
