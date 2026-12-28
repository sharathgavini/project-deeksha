// Fills a synthetic account through the normal API, as a page would.
//   node scripts/fill.ts learn --accounts /path/accounts.json --name NAME
// `learn` adds the systems interview lessons of the app that are missing, and
// puts the next ones into the Study blocks of today and the 13 days after it,
// one in each. It logs, rates and finishes nothing. Running it again adds
// nothing twice, and --remove takes out what it added.
// The accounts file lists the synthetic accounts, each with `name` (or
// `username`) and `password`. Any other account is refused. Nothing secret is
// ever printed.
import { readFileSync } from "node:fs";
import type { Account, Api } from "../src/contracts/api.ts";
import { plain } from "../src/contracts/checks.ts";
import type { Item } from "../src/contracts/plan.ts";
import type { Rec } from "../src/contracts/records.ts";
import { missingLessons } from "../web/features/learn/interview.ts";

type Login = { name: string; password: string };
// Every object in the file that names an account and its password.
export function accountsIn(value: unknown): Login[] {
  if (Array.isArray(value)) return value.flatMap(accountsIn);
  if (!plain(value)) return [];
  const { password } = value;
  const name = value.name ?? value.username;
  return typeof name === "string" && typeof password === "string"
    ? [{ name, password }]
    : Object.values(value).flatMap(accountsIn);
}

const plus = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
// The day in India, as in the app.
export const indiaToday = () =>
  new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);

export type State = { items: Item[]; records: Rec[] };
const own = "fill-";
const live = (r: Rec) => !r.archived;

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
        !i.removed &&
        i.status === "Pending" &&
        i.area === "Learn" &&
        /^Study\b/.test(i.title) &&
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
    const state: State = { items: [], records: [] };
    for (;;) {
      state.items.push(...(page.data?.items ?? []));
      state.records.push(...page.records);
      if (!page.next) return { rev, state };
      page = await call("read", { from, after: page.next });
    }
  };
  return { call, read };
}

async function main() {
  const [what, ...rest] = process.argv.slice(2);
  const option = (name: string) => {
    const at = rest.indexOf("--" + name);
    return at < 0 ? undefined : rest[at + 1];
  };
  const file = option("accounts") ?? process.env.FILL_ACCOUNTS;
  const name = option("name") ?? process.env.FILL_NAME;
  if (what !== "learn" || !file || !name)
    throw Error("Use: fill.ts learn --accounts FILE --name NAME [--remove]");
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
  const { call, read } = await connect(url, process.env.ORIGIN ?? url, login);
  const today = indiaToday();
  const { rev, state } = await read(plus(today, -60));
  const changes = rest.includes("--remove")
    ? learnRemoval(state)
    : learnChanges(state, today);
  if (changes.length) await call("track", { rev, changes });
  await call("logout", {});
  const count = (kind: string) => changes.filter((c) => c.kind === kind).length;
  console.log(
    rest.includes("--remove") ? "Archived" : "Added",
    `${count("topic")} lessons and ${count("study")} links to Study blocks.`,
  );
}
if (import.meta.main)
  await main().catch((problem: Error) => {
    console.error(problem.message);
    process.exitCode = 1;
  });
