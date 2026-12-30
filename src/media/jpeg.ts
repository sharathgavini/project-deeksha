// Keeps of a JPEG only what draws the picture. Where and when it was taken, the
// device, an embedded preview, comments and anything behind the end all go.
const start = 0xd8;
const end = 0xd9;
const scan = 0xda;
// Quantisation, Huffman tables and the restart interval.
const tables = [0xdb, 0xc4, 0xdd];
// Baseline, extended and progressive, which is all that browsers write.
const frames = [0xc0, 0xc1, 0xc2];
// Notes from cameras and programs.
const isNote = (marker: number) =>
  marker === 0xfe || (marker >= 0xe0 && marker <= 0xef);

export type Picture = { bytes: Buffer; width: number; height: number };
// Null for anything that is not one whole JPEG.
export function cleanJpeg(b: Buffer): Picture | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== start) return null;
  const kept = [b.subarray(0, 2)];
  let size: { width: number; height: number } | undefined;
  let drawn = false;
  let at = 2;
  while (at + 2 <= b.length) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1];
    // Any number of fill bytes may stand before a marker.
    if (marker === 0xff) {
      at++;
      continue;
    }
    if (marker === end) {
      if (!size || !drawn) return null;
      kept.push(b.subarray(at, at + 2));
      return { bytes: Buffer.concat(kept), ...size };
    }
    if (at + 4 > b.length) return null;
    const length = b.readUInt16BE(at + 2);
    let next = at + 2 + length;
    if (length < 2 || next > b.length) return null;
    if (frames.includes(marker)) {
      if (size || length < 8) return null;
      size = { height: b.readUInt16BE(at + 5), width: b.readUInt16BE(at + 7) };
      if (!size.width || !size.height) return null;
    } else if (marker === scan) {
      if (!size) return null;
      drawn = true;
      // The picture itself goes on until a marker that is no restart.
      for (;;) {
        next = b.indexOf(0xff, next);
        if (next < 0 || next + 1 >= b.length) return null;
        const after = b[next + 1];
        if (after === 0 || (after >= 0xd0 && after <= 0xd7)) next += 2;
        else break;
      }
    } else if (!tables.includes(marker) && !isNote(marker)) return null;
    if (!isNote(marker)) kept.push(b.subarray(at, next));
    at = next;
  }
  return null;
}
