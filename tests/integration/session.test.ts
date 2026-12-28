// A page names the account it shows. The browser may have signed in another one
// since, whose session then comes along with the request.
import assert from "node:assert/strict";
import { test } from "node:test";
import { startServer } from "../helpers/server.ts";

test("a request for one account is refused with the session of another", async (t) => {
  const server = await startServer();
  t.after(server.stop);
  const ann = await server.join("ann");
  const ben = await server.join("ben");
  const { id } = await server.read(ann);
  const ask = (path: string, cookie: string, account: string, body = {}) =>
    fetch(server.origin + "/" + path, {
      method: "POST",
      headers: {
        ...{ origin: server.origin, "Content-Type": "application/json" },
        ...{ cookie, "X-Account": account },
      },
      body: JSON.stringify(body),
    });
  const own = await ask("revision", ann, String(id));
  assert.deepEqual([own.status, await own.json()], [200, { rev: 0 }]);
  assert.equal((await ask("revision", ben, String(id))).status, 401);
  const save = { rev: 0, data: { items: [], modes: { "2026-03-18": "Sick" } } };
  assert.equal((await ask("save", ben, String(id), save)).status, 401);
  assert.equal((await server.read(ben)).rev, 0);
  const png = Buffer.from("not a picture");
  const upload = await server.upload(png, ben, "a.png", {
    "X-Account": String(id),
  });
  assert.equal(upload.status, 401);
});
