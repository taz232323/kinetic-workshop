// The simulation advances at 120 Hz. Updating the ground at 20 Hz keeps the
// small rises in the collision surface in sync with the visible terrain.
const holdTicks = 8 * 120;
const fillTicks = 3 * 120;
export class CraterRecovery {
  tick = 0;
  cells = new Map();

  disturb(index, depth) {
    this.cells.set(index, { depth, start: this.tick });
  }
  advance(writeDepth) {
    if (!this.cells.size || ++this.tick % 6) return false;
    let changed = false;
    for (const [index, cell] of this.cells) {
      const filling = this.tick - cell.start - holdTicks;
      if (filling <= 0) continue;
      const fraction = Math.max(0, 1 - filling / fillTicks);
      writeDepth(index, cell.depth * fraction);
      if (!fraction) this.cells.delete(index);
      changed = true;
    }
    if (!this.cells.size) this.tick = 0;
    return changed;
  }
  snapshot() {
    return {
      tick: this.tick,
      cells: Array.from(this.cells, ([i, c]) => [i, c.depth, c.start]),
    };
  }
  restore(data, depths) {
    if (data) {
      this.tick = data.tick;
      for (const [i, depth, start] of data.cells)
        this.cells.set(i, { depth, start });
    } else {
      // Older builds saved the floor geometry before recovery timers existed.
      depths.forEach((depth, i) => {
        if (depth > 0) this.disturb(i, depth);
      });
    }
  }
}

// Frozen pieces have static physics bodies. Carry a frozen assembly together
// when the rising floor meets any of its parts.
export function liftFrozen(bodies, groupOf, penetration, raise) {
  const lifts = new Map();
  for (const b of bodies) {
    if (!b.frost) continue;
    const dy = penetration(b);
    if (dy > 0.0001) {
      const key = groupOf(b) || b;
      lifts.set(key, Math.max(dy, lifts.get(key) || 0));
    }
  }
  if (!lifts.size) return;
  for (const b of bodies) {
    const dy = lifts.get(groupOf(b) || b);
    if (b.frost && dy) raise(b, dy);
  }
}
