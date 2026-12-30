import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { Account } from "../../src/contracts/api.ts";
import type { Page } from "../../src/contracts/history.ts";
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { createApp } from "../../src/app.ts";
import { openStore } from "./database.ts";

export const password = "Test-only-passphrase";

const firstDay = "0001-01-01";
// Every day of an account and all of its jobs, which come by themselves.
async function readAll(
  call: (path: string, body: object) => Promise<Response>,
): Promise<Account> {
  const ask = async <T>(path: string, body: object): Promise<T> => {
    const answer = await call(path, body);
    assert.equal(answer.status, 200);
    return answer.json();
  };
  const items: Item[] = [];
  const modes: Data["modes"] = {};
  const records = new Map<number, Rec>();
  const take = (page: Pick<Page, "records" | "seqs">) =>
    page.records.forEach((record, i) => records.set(page.seqs[i], record));
  let first: Account | undefined;
  for (let after: string | null | undefined; after !== null;) {
    const page = await ask<Account>("read", { from: firstDay, after });
    first ??= page;
    items.push(...(page.data?.items ?? []));
    Object.assign(modes, page.data?.modes);
    take(page);
    after = page.next;
  }
  for (const view of ["career", "create"])
    for (let after: string | null | undefined; after !== null;) {
      const page = await ask<Page>("history", { view, after });
      take(page);
      after = page.next;
    }
  const { home } = await ask<{ home: Account["home"] }>("home", {
    from: firstDay,
  });
  const places = [...records].sort(([a], [b]) => a - b);
  return {
    ...first!,
    data: first!.data && { ...first!.data, items, modes },
    records: places.map(([, record]) => record),
    seqs: places.map(([seq]) => seq),
    next: null,
    home,
  };
}

// The app with an empty database, in memory unless TEST_DATABASE_URL is set, on any free port. Whoever starts
// it stops it.
export async function startServer(
  provider?: import("../../src/auth/planningAuth.ts").PlanningProvider,
) {
  const { db, query } = await openStore();
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  const invitation = "demo-test-invitation";
  // The pages that browser tests open have a day of their own.
  const today = () => process.env.TEST_DAY || "2026-03-18";
  const settings = {
    origin,
    invitation,
    demo: true,
    model: null,
    today,
    provider,
  };
  server.on("request", createApp(query, settings));

  const call = (path: string, body = {}, cookie = "") =>
    fetch(origin + "/" + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
  return {
    origin,
    call,
    // The rows themselves, for what cannot be asked of the server.
    db,
    // Creates an account and returns its session cookie.
    join: async (name: string) => {
      const answer = await call("join", { name, password, invite: invitation });
      assert.equal(answer.status, 200);
      return answer.headers.get("set-cookie")!.split(";")[0];
    },
    // The complete account, whatever its days, since tests compare with it. A
    // page of the app asks for less.
    read: (cookie: string) => readAll((path, body) => call(path, body, cookie)),
    upload: (body: Buffer, cookie = "", name = "drill.gif", headers = {}) =>
      fetch(origin + "/media?name=" + encodeURIComponent(name), {
        method: "POST",
        headers: {
          origin,
          "Content-Type": "application/octet-stream",
          cookie,
          ...headers,
        },
        body: new Uint8Array(body),
      }),
    // Both sizes of a photo in one request, the small one first.
    photo: (
      id: string,
      small: Buffer,
      large: Buffer,
      cookie = "",
      headers = {},
    ) =>
      fetch(`${origin}/photo?id=${id}&small=${small.length}`, {
        method: "POST",
        headers: {
          origin,
          "Content-Type": "application/octet-stream",
          cookie,
          ...headers,
        },
        body: new Uint8Array(Buffer.concat([small, large])),
      }),
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await db.close();
    },
  };
}
export type Server = Awaited<ReturnType<typeof startServer>>;
