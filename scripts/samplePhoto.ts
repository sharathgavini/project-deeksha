// Draws a placeholder as a real JPEG, without any library: a plain image icon on
// a dark ground. Stands in for a photo in made-up data and tests.
type Point = [x: number, y: number];

const ground = 44;
const line = 150;
// The hills in the frame. The shorter side of the picture is 1 long, and its
// middle is 0.
const hills: Point[] = [
  [-0.22, 0.1],
  [-0.07, -0.03],
  [0.05, 0.08],
  [0.11, 0.02],
  [0.22, 0.12],
];
const toLine = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) => {
  const [dx, dy] = [bx - ax, by - ay];
  const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
  const t = Math.max(0, Math.min(1, along));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
// How far a point is from what is drawn, less than zero inside.
function away(x: number, y: number) {
  const [dx, dy] = [Math.abs(x) - 0.2, Math.abs(y) - 0.14];
  const frame =
    Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
    Math.min(Math.max(dx, dy), 0) -
    0.03;
  return Math.min(
    Math.abs(frame) - 0.01,
    Math.hypot(x + 0.1, y + 0.07) - 0.03,
    ...hills.slice(1).map((to, i) => toLine([x, y], hills[i], to) - 0.01),
  );
}

// The order in which a JPEG writes the 64 parts of a square.
const zigzag = Array.from({ length: 64 }, (_, i) => i).sort((a, b) => {
  const [p, q] = [(a >> 3) + (a & 7), (b >> 3) + (b & 7)];
  return p - q || (p % 2 ? a - b : b - a);
});
const wave = Array.from({ length: 64 }, (_, i) => {
  const [u, x] = [i >> 3, i & 7];
  return (
    (u ? 0.5 : Math.SQRT1_2 / 2) * Math.cos(((2 * x + 1) * u * Math.PI) / 16)
  );
});
const step = 8;
const sums = (of: number[]) =>
  Array.from({ length: 64 }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < 8; k++)
      sum += wave[(i >> 3) * 8 + k] * of[k * 8 + (i & 7)];
    return sum;
  });
const turned = (of: number[]) => of.map((_, i) => of[(i & 7) * 8 + (i >> 3)]);

// Every code is as long as the others, which keeps the tables plain.
const averages = Array.from({ length: 12 }, (_, i) => i);
const details = [0x00, 0xf0];
for (let run = 0; run < 16; run++)
  for (let size = 1; size <= 10; size++) details.push(run * 16 + size);
const counts = (length: number, count: number) =>
  Array.from({ length: 16 }, (_, i) => (i + 1 === length ? count : 0));

export function samplePhoto(
  longest: number,
  shape: [wide: number, high: number] = [4, 3],
) {
  const [across, down] = shape.map((n) =>
    Math.ceil((longest * n) / Math.max(...shape) / 8),
  );
  const [width, height] = [across * 8, down * 8];
  const unit = Math.min(width, height);
  const bright = (x: number, y: number) => {
    const far = away(
      (x + 0.5 - width / 2) / unit,
      (y + 0.5 - height / 2) / unit,
    );
    const covered = Math.max(0, Math.min(1, 0.5 - far * unit));
    return ground + (line - ground) * covered - 128;
  };

  const drawn: number[] = [];
  let [held, bits] = [0, 0];
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      held = held * 2 + ((value >> i) & 1);
      if (++bits < 8) continue;
      drawn.push(held, ...(held === 255 ? [0] : []));
      held = bits = 0;
    }
  };
  const sizeOf = (n: number) => (n ? 32 - Math.clz32(Math.abs(n)) : 0);
  const number = (n: number, size: number) =>
    put(n < 0 ? n + (1 << size) - 1 : n, size);
  let last = 0;
  for (let top = 0; top < height; top += 8)
    for (let left = 0; left < width; left += 8) {
      const square = Array.from({ length: 64 }, (_, i) =>
        bright(left + (i & 7), top + (i >> 3)),
      );
      const parts = turned(sums(turned(sums(square)))).map((n) =>
        Math.round(n / step),
      );
      const change = parts[0] - last;
      last = parts[0];
      put(averages.indexOf(sizeOf(change)), 4);
      number(change, sizeOf(change));
      let run = 0;
      for (const at of zigzag.slice(1)) {
        const n = parts[at];
        if (!n) {
          run++;
          continue;
        }
        for (; run > 15; run -= 16) put(details.indexOf(0xf0), 8);
        put(details.indexOf(run * 16 + sizeOf(n)), 8);
        number(n, sizeOf(n));
        run = 0;
      }
      if (run) put(details.indexOf(0), 8);
    }
  while (bits) put(1, 1);

  const part = (marker: number, ...body: number[]) => {
    const length = body.length + 2;
    return [255, marker, length >> 8, length & 255, ...body];
  };
  return Buffer.from([
    ...[255, 0xd8],
    ...part(0xdb, 0, ...Array<number>(64).fill(step)),
    ...part(
      0xc0,
      ...[8, height >> 8, height & 255, width >> 8, width & 255],
      ...[1, 1, 0x11, 0],
    ),
    ...part(0xc4, 0, ...counts(4, averages.length), ...averages),
    ...part(0xc4, 0x10, ...counts(8, details.length), ...details),
    ...part(0xda, 1, 1, 0, 0, 63, 0),
    ...drawn,
    ...[255, 0xd9],
  ]);
}
