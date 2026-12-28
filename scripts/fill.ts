// Fills a synthetic account through the normal API, as a page would.
//   node scripts/fill.ts learn --accounts /path/accounts.json --name NAME
//   node scripts/fill.ts content --accounts /path/accounts.json --name NAME
//   node scripts/fill.ts meals --accounts /path/accounts.json --name NAME
// `learn` adds the systems interview lessons of the app that are missing, and
// puts the next ones into the Study blocks of today and the 13 days after it,
// one in each. It logs, rates and finishes nothing. Running it again adds
// nothing twice, and --remove takes out what it added.
// With --days 14 it first applies the Work template of the account to those of
// today and the days after it that have no Study block. Entries that are there
// stay as they are.
// `content` adds a dozen invented items to Create, in every state.
// `meals` adds made-up meals to the household of the account, and starts one if
// there is none. It adds a few private meals, logs with drawn pictures, and
// Monday and Saturday as vegetarian days if none are chosen. With --remove,
// shared days that are over stay as they were.
// The accounts file lists the synthetic accounts, each with `name` (or
// `username`) and `password`, or as {"NAME": "PASSWORD"}. Any other account is refused. Nothing secret is
// ever printed.
import { readFileSync } from "node:fs";
import type { Account, Api } from "../src/contracts/api.ts";
import { plain } from "../src/contracts/checks.ts";
import type { Data, Item } from "../src/contracts/plan.ts";
import type { Rec } from "../src/contracts/records.ts";
import { missingLessons } from "../web/features/learn/interview.ts";
import { routine } from "../web/features/planner/schedule.ts";
import { sampleContent } from "./sampleContent.ts";
import {
  privateMeals,
  privateMealsRemoval,
  sharedMeals,
  sharedMealsRemoval,
} from "./sampleMeals.ts";
import { samplePhoto } from "./samplePhoto.ts";

type Login = { name: string; password: string };
// Every object in the file that names an account and its password.
export function accountsIn(value: unknown): Login[] {
  if (Array.isArray(value)) return value.flatMap(accountsIn);
  if (!plain(value)) return [];
  const { password } = value;
  const name = value.name ?? value.username;
  if (typeof name === "string" && typeof password === "string")
    return [{ name, password }];
  const rest = Object.entries(value);
  return rest.length && rest.every(([, v]) => typeof v === "string")
    ? rest.map(([name, password]) => ({ name, password: password as string }))
    : rest.flatMap(([, v]) => accountsIn(v));
}

const plus = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
// The day in India, as in the app.
export const indiaToday = () =>
  new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);

export type State = {
  items: Item[];
  records: Rec[];
  modes?: Data["modes"];
  templates?: Data["templates"];
};
const own = "fill-";
const live = (r: Rec) => !r.archived;
const isStudy = (i: Item) =>
  !i.removed && i.area === "Learn" && /^Study\b/.test(i.title);
// How a block that was added here is told from the others.
const mark = "Added by scripts/fill.ts";

// The days without a Study block get the Work template of the account.
export function blockChanges(state: State, today: string, days: number) {
  const { items, modes, templates } = state;
  return Array.from({ length: days }, (_, n) => plus(today, n)).flatMap(
    (date): Item[] => {
      const there = items.filter((i) => i.date === date);
      if (there.some(isStudy)) return [];
      const back = there
        .filter((i) => i.removed && i.note === mark)
        .map(({ removed: _, ...i }) => i);
      const added = routine(
        date,
        modes?.[date] ?? "Normal",
        items,
        templates?.Work,
      ).slice(items.length);
      return [...back, ...added.map((i) => ({ ...i, note: mark }))];
    },
  );
}
// Blocks that were done or skipped since stay.
export const blockRemoval = ({ items }: State, today: string): Item[] =>
  items
    .filter((i) => !i.removed && i.note === mark && i.status === "Pending")
    .map((i) => ({ ...i, removed: today }));

export function contentChanges({ records }: State, today: string): Rec[] {
  const there = new Map(records.map((r) => [r.kind + r.id, r]));
  const all = sampleContent((days) => plus(today, days));
  // Taken out before, and not only put aside like the last one.
  const gone = all.every((r) => there.get(r.kind + r.id)?.archived !== false);
  return all.filter((r) => gone || !there.has(r.kind + r.id));
}
export const contentRemoval = ({ records }: State): Rec[] =>
  records
    .filter((r) => live(r) && r.id.startsWith(own + "content-"))
    .map((r) => ({ ...r, archived: true }) as Rec);

export function learnChanges({ items, records }: State, today: string): Rec[] {
  const archived = records.filter(
    (r): r is Rec<"topic"> =>
      r.kind === "topic" && r.archived && r.id.startsWith("systems-"),
  );
  const added = [
    ...missingLessons(records),
    ...archived.map((r) => ({ ...r, archived: false })),
  ];
  // In the order of the plan, which `missingLessons` gives for an empty account.
  const links = records.filter((r) => r.kind === "study");
  const used = new Set(links.filter(live).map((r) => r.parent));
  const topics = new Map(
    [...records, ...added]
      .filter((r) => r.kind === "topic")
      .map((r) => [r.id, r]),
  );
  const waiting = missingLessons([]).filter(
    ({ id }) => !used.has(id) && !topics.get(id)?.body.learned,
  );
  const taken = new Set(links.filter(live).map((r) => r.body.entry));
  const blocks = items
    .filter(
      (i) =>
        isStudy(i) &&
        i.status === "Pending" &&
        i.date >= today &&
        i.date <= plus(today, 13) &&
        !taken.has(i.id),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return [
    ...added,
    ...blocks.slice(0, waiting.length).map((block, n): Rec<"study"> => {
      const parent = waiting[n].id;
      // One link for each block and topic, also after it was taken out.
      const before = links.find(
        (r) => r.parent === parent && r.body.entry === block.id,
      );
      return {
        kind: "study",
        id: before?.id ?? `${own}${parent}-${block.id}`,
        parent,
        archived: false,
        body: { entry: block.id },
      };
    }),
  ];
}
// Nothing is ever deleted, so what was added is archived. A lesson that was
// started, or is linked by hand, stays.
export function learnRemoval({ records }: State): Rec[] {
  const mine = records.filter(
    (r) => live(r) && r.kind === "study" && r.id.startsWith(own),
  );
  const gone = new Set(mine.map((r) => r.id));
  const kept = new Set(
    records
      .filter((r) => live(r) && !gone.has(r.id) && r.parent)
      .map((r) => r.parent),
  );
  const lessons = records.filter(
    (r) =>
      r.kind === "topic" &&
      live(r) &&
      r.id.startsWith("systems-") &&
      !r.body.learned &&
      r.body.confidence === null &&
      !kept.has(r.id),
  );
  return [...mine, ...lessons].map((r) => ({ ...r, archived: true }));
}

export async function connect(url: string, origin: string, login: Login) {
  let cookie = "";
  const call = async <Path extends keyof Api>(
    path: Path,
    body: Api[Path]["request"],
  ): Promise<Api[Path]["response"]> => {
    const answer = await fetch(url + "/" + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    if (!answer.ok) throw Error(path + " failed with " + answer.status);
    cookie = answer.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return answer.json();
  };
  await call("login", login);
  const read = async (from: string) => {
    let page: Account = await call("read", { from });
    const { rev } = page;
    const { modes, templates } = page.data ?? {};
    const state = {
      ...{ items: [] as Item[], records: [] as Rec[] },
      ...{ modes: { ...modes }, templates },
    };
    for (;;) {
      state.items.push(...(page.data?.items ?? []));
      state.records.push(...page.records);
      Object.assign(state.modes, page.data?.modes);
      if (!page.next) break;
      page = await call("read", { from, after: page.next });
    }
    // Include undated and archived ideas so a repeat fill cannot duplicate them.
    const seen = new Set(state.records.map((r) => r.kind + "/" + r.id));
    for (let after: string | null | undefined; after !== null;) {
      const library = await call("history", { view: "create", after });
      if (!("records" in library) || library.rev !== rev)
        throw Error("Account changed. Run fill again.");
      state.records.push(
        ...library.records.filter((r) => !seen.has(r.kind + "/" + r.id)),
      );
      after = library.next;
    }
    return { rev, state, home: page.home };
  };
  const sendPhoto = async (id: string, seed: number) => {
    const small = samplePhoto(320, seed);
    const answer = await fetch(`${url}/photo?id=${id}&small=${small.length}`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/octet-stream", cookie },
      body: new Uint8Array(Buffer.concat([small, samplePhoto(1200, seed)])),
    });
    if (!answer.ok) throw Error("photo failed with " + answer.status);
  };
  return { call, read, sendPhoto };
}

type Connection = Awaited<ReturnType<typeof connect>>;
// Adds or takes out the made-up meals, and says how many rows changed.
export async function fillMeals(
  { call, read, sendPhoto }: Connection,
  today: string,
  remove: boolean,
) {
  const { rev, state, home: found } = await read(plus(today, -60));
  const from = plus(today, -28);
  const home =
    found || remove
      ? found
      : (await call("home", { action: "start", from })).home;
  const shared = !home
    ? []
    : remove
      ? sharedMealsRemoval(home, today)
      : sharedMeals(home, today);
  if (home && shared.length)
    await call("share", { home: home.id, rev: home.rev, changes: shared });
  const changes = remove
    ? privateMealsRemoval(state.records)
    : privateMeals(state.records, today, () => crypto.randomUUID());
  const photos = changes.flatMap((c) =>
    c.kind === "food" && c.body.photo ? [c.body.photo] : [],
  );
  for (const [n, id] of photos.entries()) await sendPhoto(id, n);
  if (changes.length) await call("track", { rev, changes });
  return { shared: shared.length, own: changes.length, photos: photos.length };
}

async function main() {
  const [what, ...rest] = process.argv.slice(2);
  const option = (name: string) => {
    const at = rest.indexOf("--" + name);
    return at < 0 ? undefined : rest[at + 1];
  };
  const file = option("accounts") ?? process.env.FILL_ACCOUNTS;
  const name = option("name") ?? process.env.FILL_NAME;
  const days = Number(option("days") ?? 0);
  if (
    !["learn", "content", "meals"].includes(what) ||
    !file ||
    !name ||
    !Number.isInteger(days) ||
    days < 0 ||
    days > 14
  )
    throw Error(
      "Use: fill.ts learn|content|meals --accounts FILE --name NAME [--days 1 to 14] [--remove]",
    );
  // "-" reads it from the standard input.
  let listed: Login[];
  try {
    listed = accountsIn(
      JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8")),
    );
  } catch {
    // The reason could quote what is in the file.
    throw Error("The accounts file could not be read.");
  }
  const login = listed.find((a) => a.name === name);
  if (!login) throw Error(name + " is not listed as a synthetic account.");
  const url = process.env.FILL_URL ?? "http://127.0.0.1:3000";
  const connection = await connect(url, process.env.ORIGIN ?? url, login);
  const { call, read } = connection;
  const today = indiaToday();
  if (what === "meals") {
    const remove = rest.includes("--remove");
    const done = await fillMeals(connection, today, remove);
    await call("logout", {});
    console.log(
      `${remove ? "Took out" : "Added"} ${done.shared} shared and ${done.own} private rows, with ${done.photos} new pictures.`,
    );
    return;
  }
  const { rev, state } = await read(plus(today, -60));
  const remove = rest.includes("--remove");
  const learn = what === "learn";
  const blocks = !learn
    ? []
    : remove
      ? blockRemoval(state, today)
      : blockChanges(state, today, days);
  const changed = new Set(blocks.map((i) => i.id));
  const next = {
    ...state,
    items: [...state.items.filter((i) => !changed.has(i.id)), ...blocks],
  };
  const changes = learn
    ? remove
      ? learnRemoval(next)
      : learnChanges(next, today)
    : remove
      ? contentRemoval(next)
      : contentChanges(next, today);
  if (blocks.length || changes.length)
    await call("save", {
      ...{ rev, data: { items: blocks, modes: {} } },
      ...(changes.length && { changes }),
    });
  await call("logout", {});
  const count = (kind: string) => changes.filter((c) => c.kind === kind).length;
  console.log(
    remove ? "Took out" : "Added",
    learn
      ? `${blocks.length} blocks, ${count("topic")} lessons and ${count("study")} links to Study blocks.`
      : `${count("content")} items, ${count("session")} sessions and ${count("post")} posts.`,
  );
}
if (import.meta.main)
  await main().catch((problem: Error) => {
    console.error(problem.message);
    process.exitCode = 1;
  });
