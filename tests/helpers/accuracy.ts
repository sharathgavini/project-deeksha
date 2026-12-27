// An account of years, read twice: everything that was saved, straight from the
// database, and what a page holds after asking for some of it. The calculations
// of the app then have to say the same about both.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { createApp } from "../../src/app.ts";
import type { Account as Read } from "../../src/contracts/api.ts";
import {
  maxDays,
  type HistoryRequest,
  type HistoryView,
  type HistoryViews,
  type Lane,
  type Page,
  type Ref,
} from "../../src/contracts/history.ts";
import type { Shared } from "../../src/contracts/household.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { merged, readPages } from "../../web/app/historyState.ts";
import { daysBetween, monday, shift } from "../../web/shared/dates.ts";
import type { Scope } from "../../web/shared/history.ts";
import type { Account } from "../fixtures/historyEdges.ts";
import { createDatabase, queryOf, savedBy } from "./database.ts";
import { password } from "./server.ts";

const invitation = "accuracy-test-invitation";

export async function openHistory() {
  const db = await createDatabase([]);
  const query = queryOf(db);
  const server = createServer().listen(0, "127.0.0.1");
  // Working out two years between two requests must not close the connection.
  server.keepAliveTimeout = 120_000;
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  server.on(
    "request",
    createApp(query, { origin, invitation, demo: true, model: null }),
  );
  const call = (path: string, body: object, cookie = "") =>
    fetch(origin + "/" + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });

  const join = async (name: string) => {
    const joined = await call("join", { name, password, invite: invitation });
    assert.equal(joined.status, 200);
    const cookie = joined.headers.get("set-cookie")!.split(";")[0];
    // Answers are not typed here, since each caller knows what it asked for.
    const ask = async (path: string, body: object): Promise<any> => {
      const answer = await call(path, body, cookie);
      const text = await answer.text();
      assert.equal(answer.status, 200, `${path} ${JSON.stringify(body)}`);
      return JSON.parse(text);
    };
    const { id: owner } = (await ask("read", { from: "2026-01-01" })) as Read;
    const send = (path: string, body: object) => call(path, body, cookie);
    return { owner, name, ask, send };
  };
  type Person = Awaited<ReturnType<typeof join>>;

  return {
    join,
    // Saved over the API, in the order given.
    async save({ ask }: Person, { items, modes, records }: Account) {
      let { rev } = (await ask("read", { from: "2026-01-01" })) as Read;
      for (let i = 0; i < Math.max(items.length, 1); i += 2000) {
        const data = {
          items: items.slice(i, i + 2000),
          modes: i ? {} : modes,
        };
        ({ rev } = await ask("save", { rev, data }));
      }
      for (let i = 0; i < records.length; i += 500)
        ({ rev } = await ask("track", {
          rev,
          changes: records.slice(i, i + 500),
        }));
      // A real database does this by itself after many rows.
      await db.query("ANALYZE");
    },
    complete: ({ owner }: Person): Promise<Account> => savedBy(db, owner),
    shared: (household: number) =>
      query<Shared>(
        "SELECT kind,id,archived,body,author FROM shared_records WHERE household=$1 ORDER BY seq",
        [String(household)],
      ),
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await db.close();
    },
  };
}
export type History = Awaited<ReturnType<typeof openHistory>>;
export type Person = Awaited<ReturnType<History["join"]>>;

export const firstDay = (today: string) => shift(monday(today), -49);
export const keyOf = (r: Rec) => r.kind + "/" + r.id;

type Of<V extends HistoryView> = HistoryViews[V];
type Rows = Pick<Page, "items" | "records" | "seqs" | "next">;

// Asks for all pages of a view and checks what holds for any of them: a place
// for each record, a day for each mode, and no row twice.
export async function pagesOf<V extends HistoryView>(
  { ask }: Person,
  view: V,
  request: Omit<Of<V>["request"], "after">,
): Promise<Page[]> {
  const pages: Page[] = [];
  let after: string | undefined;
  do {
    const page: Page = await ask("history", {
      view,
      ...request,
      after,
    } as HistoryRequest);
    pages.push(page);
    after = page.next ?? undefined;
    assert(pages.length < 200, view + " never ends");
  } while (after);
  onlyOnce(pages);
  return pages;
}
export function onlyOnce(pages: Rows[]) {
  const seen = new Set<string>();
  for (const { items, records, seqs, next } of pages) {
    assert.equal(seqs.length, records.length);
    assert(!next || items.length + records.length > 0, "an empty page");
    for (const key of [
      ...items.map((i) => "entry/" + i.id),
      ...records.map(keyOf),
    ]) {
      assert(!seen.has(key), key + " came twice");
      seen.add(key);
    }
  }
}

// What a page holds after asking for these things, put together by the app's own
// code. An account is read once for each day it is looked at from.
const reads = new Map<string, Promise<Read>>();
export class Held {
  readonly person: Person;
  readonly from: string;
  private readonly account?: Read;
  private scopes: Record<string, Scope> = {};

  constructor(person: Person, today: string, account?: Read) {
    this.person = person;
    this.from = firstDay(today);
    this.account = account;
  }
  static async open(person: Person, today: string, keep: Ref[] = []) {
    const from = firstDay(today);
    const key = [person.owner, from, JSON.stringify(keep)].join("@");
    const read =
      reads.get(key) ??
      readPages(async (after) => {
        const page: Read = await person.ask("read", { from, after, keep });
        assert.equal(page.from, from);
        return page;
      });
    reads.set(key, read);
    const account = await read;
    onlyOnce([{ ...account, items: account.data!.items }]);
    return new Held(person, today, account);
  }
  // What the server says about the rest.
  get start() {
    return this.account!;
  }
  add(pages: Page[]) {
    const request = { view: "career" } as const;
    const key = String(Object.keys(this.scopes).length);
    this.scopes[key] = { request, pages, failed: false };
    return this;
  }
  // The days from one to another that did not come with the account.
  async period(lanes: Lane[], from: string, to: string) {
    const last = to < this.from ? to : shift(this.from, -1);
    for (let at = from; at <= last; at = shift(at, maxDays)) {
      const end =
        daysBetween(at, last) < maxDays ? last : shift(at, maxDays - 1);
      this.add(
        await pagesOf(this.person, "period", { lanes, from: at, to: end }),
      );
    }
    return this;
  }
  rows(): Account {
    const nothing = { data: null, records: [], seqs: [] } as object as Read;
    const { items, modes, records } = merged({
      account: this.account ?? nothing,
      readAt: this.account?.rev ?? 0,
      saved: {},
      scopes: this.scopes,
    });
    return { items, modes, records };
  }
}
const placeOf = (i: Item) => [i.date, i.time, i.id];
export const sorted = (items: Item[]) =>
  items.toSorted((a, b) => {
    const [mine, theirs] = [placeOf(a), placeOf(b)];
    const at = mine.findIndex((part, i) => part !== theirs[i]);
    return at < 0 ? 0 : mine[at] < theirs[at] ? -1 : 1;
  });
