import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  createServer,
  request,
  type IncomingMessage,
  type RequestListener,
} from "node:http";
import { Socket, createServer as createSocketServer } from "node:net";
import { test, type TestContext } from "node:test";
import { sampleGif } from "../../scripts/sample.ts";
import { createApp } from "../../src/app.ts";
import { readConfig } from "../../src/config.ts";
import {
  openDatabase,
  type Database,
  type Query,
} from "../../src/db/database.ts";
import { addMedia, mediaRow } from "../../src/media/media.ts";
import { createDatabase, queryOf } from "../helpers/database.ts";

const origin = "http://127.0.0.1:1";
const settings = {
  origin,
  invitation: "server-test-invitation",
  demo: true,
  model: null,
};
// Listens on any free port and closes with the test.
async function listen(t: TestContext, app: RequestListener) {
  const server = createServer(app).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  assert(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}`;
  return {
    get: (path: string) => fetch(url + path),
    send: (path: string, body: string) =>
      fetch(url + path, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json" },
        body,
      }),
  };
}
const logged = (t: TestContext) => {
  const lines: string[] = [];
  t.mock.method(console, "error", (line: string) => lines.push(line));
  return lines;
};

test("unreadable JSON is refused as a bad request, not a fault", async (t) => {
  const lines = logged(t);
  const { send } = await listen(
    t,
    createApp(queryOf(await createDatabase()), settings),
  );
  assert.equal((await send("/login", "{")).status, 400);
  assert.equal((await send("/login", "null")).status, 400);
  assert.equal((await send("/save", "[1]")).status, 401);
  assert.deepEqual(lines, []);
});

test("a fault is logged with its place and code, never with its details", async (t) => {
  const lines = logged(t);
  const failing: Query = async () => {
    const message = "value 'private\n  at /src/words.ts:1:1' is too long";
    throw Object.assign(Error(message), { code: "22001" });
  };
  const database: Database = Object.assign(failing, {
    snapshot: <T>(work: (query: Query) => Promise<T>) => work(failing),
  });
  const { send } = await listen(t, createApp(database, settings));
  const answer = await send("/save?q=private", "{}");
  assert.equal(answer.status, 500);
  assert.deepEqual(await answer.json(), {});
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\S+Z POST \/save 500 22001 auth\/accounts\.ts:\d+$/);
});

test("a missing asset is not a fault", async (t) => {
  const lines = logged(t);
  const { get } = await listen(
    t,
    createApp(queryOf(await createDatabase()), settings),
  );
  const answer = await get("/assets/earlier-build.js");
  assert.equal(answer.status, 404);
  assert.equal(answer.headers.get("cache-control"), "no-store");
  assert.deepEqual(lines, []);
});

test("an account keeps at most 100 MB of uploads", async () => {
  const db = await createDatabase();
  const add = () =>
    db.query(addMedia, [
      ...mediaRow("1", "New", sampleGif(3)),
      "image/gif",
      "5000000",
      sampleGif(3),
    ]);
  const fill = (size: number) =>
    db.query(
      "INSERT INTO media(owner,id,digest,name,type,size,bytes) VALUES(1,'full','x','Full','image/gif',$1,'') ON CONFLICT(owner,id) DO UPDATE SET size=excluded.size",
      [size],
    );
  await fill(100 * 1024 * 1024 - 4999999);
  assert.equal((await add()).rows.length, 0);
  await fill(100 * 1024 * 1024 - 5000000);
  assert.equal((await add()).rows.length, 1);
});

test("a closed database connection does not stop the server", async (t) => {
  const lines = logged(t);
  const sockets: Socket[] = [];
  // Just enough of PostgreSQL to sign in and answer one query.
  const ready = Buffer.from("5a0000000549", "hex");
  const database = createSocketServer((socket) => {
    sockets.push(socket);
    socket.once("data", () => {
      socket.write(
        Buffer.concat([Buffer.from("520000000800000000", "hex"), ready]),
      );
      socket.on("data", () =>
        socket.write(Buffer.concat([Buffer.from("4900000004", "hex"), ready])),
      );
    });
  }).listen(0, "127.0.0.1");
  await once(database, "listening");
  t.after(() => database.close());
  const address = database.address();
  assert(address && typeof address === "object");
  const query = await openDatabase({
    demo: false,
    databaseUrl: `postgres://test@127.0.0.1:${address.port}/test`,
  });
  await query("");
  const seen = new Promise<void>((done) =>
    t.mock.method(console, "error", (line: string) => {
      lines.push(line);
      done();
    }),
  );
  sockets[0].destroy();
  await seen;
  assert.match(lines[0], / database connection /);
  // The next question opens a new connection.
  await query("");
  assert.equal(sockets.length, 2);
  sockets[1].destroy();
});

test("the server refuses to start with unsafe settings", () => {
  const good = {
    INVITE: "a-long-enough-invitation",
    ORIGIN: "https://deeksha.example",
    DATABASE_URL: "postgres://db",
  };
  assert.equal(readConfig(good).host, "0.0.0.0");
  for (const bad of [
    { ...good, INVITE: "short" },
    { ...good, DATABASE_URL: undefined },
    { ...good, ORIGIN: "http://deeksha.example" },
    { ...good, DEMO: "1" },
  ])
    assert.throws(() => readConfig(bad));
  // A browser never sends these forms, so every sign-in would be refused.
  for (const address of [
    "https://deeksha.example/",
    "https://deeksha.example:443",
    "https://Deeksha.example",
    "https://",
  ])
    assert.throws(
      () => readConfig({ ...good, ORIGIN: address }),
      /ORIGIN must be the address alone/,
      address,
    );
  assert.throws(
    () => readConfig({ ...good, INVITE: "short" }),
    /INVITE needs 16 characters/,
  );
  const demo = { INVITE: good.INVITE, ORIGIN: "http://127.0.0.1:3005" };
  const { host, port } = readConfig({ ...demo, DEMO: "1" });
  assert.deepEqual([host, port], ["127.0.0.1", 3005]);
});

// Windows ends a process at once, without telling it.
test(
  "a stop lets a request in progress finish and then ends the server",
  { skip: process.platform === "win32" && "no SIGTERM on Windows" },
  async (t) => {
    const port = 3104;
    const own = "http://127.0.0.1:" + port;
    const server = spawn(process.execPath, ["src/server.ts"], {
      env: {
        ...process.env,
        DEMO: "1",
        ORIGIN: own,
        INVITE: "server-test-invitation",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    t.after(() => server.kill("SIGKILL"));
    const ended = once(server, "exit");
    await once(server.stdout, "data");
    const body = JSON.stringify({
      name: "asha",
      password: "synthetic-password-1",
      invite: "server-test-invitation",
    });
    const join = request(own + "/join", {
      method: "POST",
      agent: false,
      headers: {
        Origin: own,
        "Content-Type": "application/json",
        "Content-Length": body.length,
        Expect: "100-continue",
      },
    });
    const answered = once(join, "response");
    // The server says so once it has begun with the request.
    join.flushHeaders();
    await once(join, "continue");
    server.kill("SIGTERM");
    // It takes no new visitor before the one it has is served.
    const refused = async () => {
      try {
        await fetch(own, { headers: { Connection: "close" } });
        return false;
      } catch {
        return true;
      }
    };
    while (!(await refused()));
    join.end(body);
    const [answer] = (await answered) as [IncomingMessage];
    answer.resume();
    assert.equal(answer.statusCode, 200);
    assert.deepEqual(await ended, [0, null]);
  },
);
