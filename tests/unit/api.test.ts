import assert from "node:assert/strict";
import { test } from "node:test";
import { uploadMedia } from "../../web/app/api.ts";

test("a 200 upload with an interrupted body never returns a media record", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        new ReadableStream({
          start(stream) {
            stream.error(new DOMException("Timed out", "TimeoutError"));
          },
        }),
      ),
  );
  await assert.rejects(
    uploadMedia(new File(["clip"], "clip.mp4")),
    /unconfirmed/i,
  );
});
