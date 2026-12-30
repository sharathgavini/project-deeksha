const minute = 60000;

// A new name is refused while this many others were tried in the last minute.
const maxNames = 500;

// Counts recent tries for each name, in memory, to slow down guessing.
export class Attempts {
  private readonly perMinute: number;
  constructor(perMinute = 6) {
    this.perMinute = perMinute;
  }
  private readonly recent = new Map<string, number[]>();

  allow(name: string) {
    const now = Date.now();
    if (this.recent.size >= maxNames) {
      for (const [other, tries] of this.recent)
        if (now - tries.at(-1)! > minute) this.recent.delete(other);
      if (this.recent.size >= maxNames && !this.recent.has(name)) return false;
    }
    const tries = (this.recent.get(name) ?? []).filter((t) => now - t < minute);
    if (tries.length >= this.perMinute) return false;
    this.recent.set(name, [...tries, now]);
    return true;
  }
}
