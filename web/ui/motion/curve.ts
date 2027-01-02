// The shape of a line through values, and how it moves from one set of values
// to the next. No part of it goes above or below the values it joins.
type Spot = { x: number; y: number };
const n = (v: number) => Number(v.toFixed(2));

/** A smooth path through the spots, a piece for each run without a gap. */
export function curve(spots: (Spot | null)[]) {
  const runs: Spot[][] = [];
  let run: Spot[] | undefined;
  for (const s of spots) {
    if (!s) run = undefined;
    else if (run) run.push(s);
    else runs.push((run = [s]));
  }
  return runs.map((p) => {
    const slope = p.slice(1).map((b, i) => (b.y - p[i].y) / (b.x - p[i].x));
    // Flat at every turn, so that the line never passes a value (Fritsch and
    // Carlson, as in d3's monotone curve).
    const lean = p.map((_, i) => {
      const [a, b] = [slope[i - 1], slope[i]];
      if (a === undefined || b === undefined) return a ?? b ?? 0;
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
    const line =
      `M${n(p[0].x)} ${n(p[0].y)}` +
      p
        .slice(1)
        .map((b, i) => {
          const a = p[i],
            third = (b.x - a.x) / 3;
          return `C${n(a.x + third)} ${n(a.y + lean[i] * third)} ${n(b.x - third)} ${n(b.y - lean[i + 1] * third)} ${n(b.x)} ${n(b.y)}`;
        })
        .join("");
    return { line, from: p[0], to: p[p.length - 1], single: p.length === 1 };
  });
}

/** Values of one length as values of another, for a line that changes range. */
export function stretch(from: (number | null)[], length: number) {
  return Array.from({ length }, (_, i) => {
    const at =
      length < 2 ? from.length - 1 : (i * (from.length - 1)) / (length - 1);
    const a = from[Math.floor(at)],
      b = from[Math.ceil(at)];
    return a === null || b === null ? (a ?? b) : a + (b - a) * (at % 1);
  });
}
