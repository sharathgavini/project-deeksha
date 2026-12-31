// The file of one person: everything, from one moment, without holding it.
import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import http, { createServer } from "node:http";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import type { Account } from "../../src/contracts/api.ts";
import type { SharedChange } from "../../src/contracts/household.ts";
import type { Database } from "../../src/db/database.ts";
import { createApp } from "../../src/app.ts";
import { drained } from "../../src/http.ts";
import { defaults } from "../../web/features/planner/schedule.ts";
import { day } from "../../web/shared/dates.ts";
import { dish, oats } from "../fixtures/household.ts";
import { item, make } from "../fixtures/training.ts";
import { yearsOf } from "../fixtures/years.ts";
import { createDatabase, fill, queryOf } from "../helpers/database.ts";
import { startServer } from "../helpers/server.ts";

test("an export holds the complete account and nothing of anyone else", async (t) => {
  const server = await startServer();
  t.after(server.stop);
  const { db, origin, call, read } = server;
  const [ann, ben] = [await server.join("ann"), await server.join("ben")];
  const { items, modes, records } = yearsOf({ years: 1, end: "2026-12-20" });
  await fill(db, 1, { items, modes, records });
  await call(
    "save",
    {
      rev: 1,
      data: { items: [], modes: {}, templates: { Work: defaults("Work") } },
    },
    ann,
  );
  const { home } = await (await call("home", { action: "start" }, ann)).json();
  const changes = ["2020-01-06", "2026-12-20"].map((at) =>
    dish("dish-" + at, at, [oats], { portions: { 1: 1 } }),
  ) as SharedChange[];
  const shared = await call(
    "share",
    { home: home.id, rev: home.rev, changes },
    ann,
  );
  assert.equal(shared.status, 200);
  const get = (cookie: string, method = "GET") =>
    fetch(origin + "/export?account=" + (cookie === ben ? 2 : 1), {
      method,
      headers: { cookie },
    });
  // Another tab changed the cookie after Ann requested a download.
  const switched = await fetch(origin + "/export?account=1", {
    headers: { cookie: ben },
  });
  assert.equal(switched.status, 401);
  assert.equal(switched.headers.has("content-disposition"), false);
  assert.equal(
    (await fetch(origin + "/export", { headers: { cookie: ben } })).status,
    403,
  );
  const answer = await get(ann);
  assert.equal(answer.status, 200);
  assert.equal(
    answer.headers.get("content-disposition"),
    `attachment; filename="deeksha-${day()}.json"`,
  );
  assert.equal(answer.headers.get("cache-control"), "no-store");
  const file = await answer.json();
  const all: Account = await read(ann);
  assert.deepEqual(file, {
    version: 1,
    ...all.data,
    records: all.records,
    home: all.home,
  });
  assert.equal(all.records.length, records.length);
  assert.equal(all.home!.shared.length, 2);
  // Someone without anything still gets a file.
  assert.deepEqual(await (await get(ben)).json(), {
    ...{ version: 1, items: [], modes: {}, templates: {}, records: [] },
  });
  assert.equal((await get("")).status, 401);
  assert.equal((await get(ann, "POST")).status, 403);
  assert.equal((await fetch(origin + "/export?all")).status, 403);
});

test("an export is read bit by bit, once at a time, and ends with its reader", async (t) => {
  const db = await createDatabase(["a"]);
  const note = "n".repeat(20000);
  await fill(db, 1, {
    items: [item("one", "2026-01-01")],
    records: Array.from({ length: 1500 }, (_, i) =>
      make("reflection", "r" + i, { day: "2026-01-01", note }),
    ),
  });
  // The statements of the export, and whether it is over.
  const plain = queryOf(db);
  let fetches = 0;
  let over: () => void = () => {};
  const database: Database = Object.assign(
    // The in-memory database has one connection, which the export keeps, so who
    // is signed in is answered here.
    (async (sql) => {
      assert.match(sql, /^SELECT owner FROM sessions/);
      return [{ owner: 1 }];
    }) as Database,
    {
      snapshot: (async (work) => {
        try {
          return await plain.snapshot((query) =>
            work((sql, args) => {
              if (sql.startsWith("FETCH")) fetches++;
              return query(sql, args);
            }),
          );
        } finally {
          over();
        }
      }) as Database["snapshot"],
    },
  );
  const settings = { origin: "", invitation: "", demo: true, model: null };
  const server = createServer(createApp(database, settings));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await db.close();
  });
  const { port } = server.address() as { port: number };
  const start = async () => {
    const request = http.get({
      ...{ port, host: "127.0.0.1", path: "/export?account=1", agent: false },
    });
    request.on("error", () => {});
    const [answer] = (await once(request, "response")) as [
      http.IncomingMessage,
    ];
    return { request, answer };
  };
  const read = async (answer: http.IncomingMessage) => {
    const parts: Buffer[] = [];
    for await (const part of answer) parts.push(part);
    return JSON.parse(Buffer.concat(parts).toString()) as Account;
  };
  // Nobody reads the answer, so the server stops reading too.
  const slow = await start();
  slow.answer.pause();
  const again = await start();
  assert.equal(again.answer.statusCode, 429);
  again.answer.resume();
  const ended = new Promise<void>((done) => (over = done));
  assert(fetches < 8, `${fetches} parts were read ahead`);
  slow.request.destroy();
  await ended;
  const before = fetches;
  assert(before < 8);
  // The slot and the connection are free again.
  const { answer } = await start();
  assert.equal(answer.statusCode, 200);
  assert.equal((await read(answer)).records.length, 1500);
  assert(fetches - before >= 8);
});

test("an export never holds many long rows at once", async (t) => {
  const db = await createDatabase(["a"]);
  t.after(() => db.close());
  const long = (id: string) => ({
    ...item(id, "2026-01-01"),
    note: id.padEnd(100_000, "n"),
  });
  const items = [
    item("a", "2026-01-01"),
    ...Array.from({ length: 30 }, (_, i) => long("b" + (10 + i))),
    // Fewer characters, which take three bytes each.
    ...Array.from({ length: 30 }, (_, i) => ({
      ...item("b" + (50 + i), "2026-01-01"),
      note: "न".repeat(20_000),
    })),
    item("c", "2026-01-01"),
  ];
  await fill(db, 1, { items });
  // The most text that one statement of the export returned.
  let most = 0;
  const plain = queryOf(db);
  const database = Object.assign(
    (async () => [{ owner: 1 }]) as unknown as Database,
    {
      snapshot: ((work) =>
        plain.snapshot((query) =>
          work(async <Row>(sql: string, args?: (string | Buffer)[]) => {
            const rows = await query<Row>(sql, args);
            most = Math.max(most, JSON.stringify(rows).length);
            return rows;
          }),
        )) as Database["snapshot"],
    },
  );
  const settings = { origin: "", invitation: "", demo: true, model: null };
  const server = createServer(createApp(database, settings));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const { port } = server.address() as { port: number };
  const answer = await fetch(`http://127.0.0.1:${port}/export?account=1`);
  const { items: exported } = (await answer.json()) as { items: Item[] };
  assert.deepEqual(exported, items);
  assert(most < 150_000, `${most} characters came at once`);
});

test("an export in another script goes on after its reader was slow", async (t) => {
  const db = await createDatabase(["a"]);
  t.after(() => db.close());
  // Short notes. 200 of these rows are more bytes than a connection wants to
  // hold, and fewer characters.
  const items = Array.from({ length: 12_000 }, (_, i) => ({
    ...item("a" + (10_000 + i), "2026-01-01"),
    note: "न".repeat(120),
  }));
  await fill(db, 1, { items });
  const database = Object.assign(
    (async () => [{ owner: 1 }]) as unknown as Database,
    { snapshot: queryOf(db).snapshot },
  );
  const settings = { origin: "", invitation: "", demo: true, model: null };
  const server = createServer(createApp(database, settings));
  let isFull: () => void = () => {};
  const full = new Promise<void>((done) => (isFull = done));
  // Tells when the system takes no more, as nobody reads.
  server.prependListener("request", (_, res) => {
    const write = res.write.bind(res) as (text: string | Buffer) => boolean;
    res.write = (text: string | Buffer) => {
      setImmediate(() => res.writableLength && isFull());
      return write(text);
    };
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const { port } = server.address() as { port: number };
  const request = http.get({
    ...{ port, host: "127.0.0.1", path: "/export?account=1", agent: false },
  });
  const [answer] = (await once(request, "response")) as [http.IncomingMessage];
  answer.pause();
  await full;
  const parts: Buffer[] = [];
  for await (const part of answer) parts.push(part);
  const file = JSON.parse(Buffer.concat(parts).toString()) as Account["data"];
  assert.deepEqual(file!.items, items);
});

test("a reader that takes nothing for too long is cut off", async () => {
  class Reader extends EventEmitter {
    destroyed = false;
    destroy() {
      this.destroyed = true;
      this.emit("close");
    }
  }
  const reader = () => new Reader() as unknown as http.ServerResponse;
  const gone = reader();
  await drained(gone, 5);
  assert.equal(gone.destroyed, true);
  await drained(gone, 5);
  const slow = reader();
  const taken = drained(slow, 60000);
  slow.emit("drain");
  await taken;
  assert.equal(slow.destroyed, false);
  assert.equal(slow.listenerCount("drain") + slow.listenerCount("close"), 0);
});
