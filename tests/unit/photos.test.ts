import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanJpeg } from "../../src/media/jpeg.ts";
import { samplePhoto } from "../../scripts/samplePhoto.ts";

const plate = samplePhoto(320);
const segment = (marker: number, text: string) => {
  const body = Buffer.from(text, "latin1");
  const head = Buffer.from([255, marker, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
};
const withParts = (...parts: Buffer[]) =>
  Buffer.concat([plate.subarray(0, 2), ...parts, plate.subarray(2)]);

test("only what draws the picture is kept of a photo", () => {
  const clean = cleanJpeg(plate);
  assert.deepEqual([clean?.width, clean?.height], [320, 240]);
  assert.deepEqual(clean?.bytes, plate);
  // Place, device, an older preview, comments and what hides behind the end.
  const noted = Buffer.concat([
    withParts(
      segment(0xe1, "Exif\0\0GPSLatitude 12.97"),
      segment(0xe0, "JFIF\0preview"),
      segment(0xed, "Photoshop 3.0 caption"),
      segment(0xfe, "made by secret-phone"),
      Buffer.from([255]),
    ),
    Buffer.from("PK hidden archive"),
  ]);
  assert.deepEqual(cleanJpeg(noted)?.bytes, plate);
});

test("anything that is not one whole picture is refused", () => {
  const png = Buffer.from("\x89PNG\r\n\x1a\n0000", "latin1");
  const page = Buffer.from("<!DOCTYPE html><script>alert(1)</script>");
  const none = Buffer.from([255, 0xd8, 255, 0xd9]);
  for (const bad of [
    Buffer.alloc(0),
    png,
    page,
    none,
    plate.subarray(0, -2),
    plate.subarray(0, 300),
    plate.subarray(2),
    // A part that no browser writes, and a second frame.
    withParts(segment(0xc9, "12345678")),
    withParts(segment(0xc0, "\x08\0\x10\0\x10\x01\x01\x11\0")),
    withParts(Buffer.from([255, 0xe1, 0, 1])),
    withParts(Buffer.from([255, 0xe1, 255, 255])),
  ])
    assert.equal(cleanJpeg(bad), null);
});
