// Draws a made-up picture as a real JPEG, without any library: a plate with a
// few coloured dots, in squares of eight pixels. It shows no real food.
type Colour = [red: number, green: number, blue: number];

const squares = (longest: number) => Math.ceil(longest / 8);
export function samplePhoto(
  longest: number,
  seed: number,
  shape: [wide: number, high: number] = [4, 3],
) {
  const most = Math.max(...shape);
  const [across, down] = shape.map((n) => squares((longest * n) / most));
  const pick = (n: number): Colour =>
    (
      [
        [214, 142, 58],
        [96, 142, 74],
        [188, 66, 52],
        [226, 196, 120],
        [128, 84, 60],
      ] as Colour[]
    )[(seed + n) % 5];
  const colour = (x: number, y: number): Colour => {
    const [dx, dy] = [(x / across - 0.5) * (across / down), y / down - 0.5];
    const away = Math.hypot(dx, dy);
    if (away > 0.42) return [44, 40, 38];
    if (away > 0.34) return [232, 230, 224];
    const angle = Math.floor(((Math.atan2(dy, dx) + Math.PI) / Math.PI) * 2.99);
    return pick(away < 0.12 ? 4 : angle % 4);
  };

  // Only the average of each square is written, so the tables stay tiny.
  const bits: number[] = [];
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  const last = [0, 0, 0];
  for (let y = 0; y < down; y++)
    for (let x = 0; x < across; x++) {
      const [r, g, b] = colour(x, y);
      [
        0.299 * r + 0.587 * g + 0.114 * b - 128,
        -0.1687 * r - 0.3313 * g + 0.5 * b,
        0.5 * r - 0.4187 * g - 0.0813 * b,
      ].forEach((exact, part) => {
        const value = Math.max(-128, Math.min(127, Math.round(exact)));
        const step = value - last[part];
        last[part] = value;
        const size = step ? Math.floor(Math.log2(Math.abs(step))) + 1 : 0;
        put(size, 4);
        put(step < 0 ? step + (1 << size) - 1 : step, size);
        // Nothing but the average.
        put(0, 1);
      });
    }
  while (bits.length % 8) bits.push(1);
  const drawn: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    const byte = bits.slice(i, i + 8).reduce((n, bit) => n * 2 + bit, 0);
    drawn.push(byte, ...(byte === 255 ? [0] : []));
  }
  const part = (marker: number, ...body: number[]) => {
    const length = body.length + 2;
    return [255, marker, length >> 8, length & 255, ...body];
  };
  const [width, height] = [across * 8, down * 8];
  return Buffer.from([
    ...[255, 0xd8],
    ...part(0xdb, 0, ...Array<number>(64).fill(8)),
    ...part(
      0xc0,
      ...[8, height >> 8, height & 255, width >> 8, width & 255, 3],
      ...[1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0],
    ),
    // Nine sizes of four bits each, and one bit that ends a square.
    ...part(
      0xc4,
      0,
      0,
      0,
      0,
      9,
      ...Array<number>(12).fill(0),
      0,
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
    ),
    ...part(0xc4, 0x10, 1, ...Array<number>(15).fill(0), 0),
    ...part(0xda, 3, 1, 0, 2, 0, 3, 0, 0, 63, 0),
    ...drawn,
    ...[255, 0xd9],
  ]);
}
