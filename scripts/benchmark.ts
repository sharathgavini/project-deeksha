// Measures the real server with years of made-up history, under the limits of
// compose.yaml. Synthetic data only. Nothing outside this machine is contacted.
//
//   node scripts/benchmark.ts --out /tmp/bench/after
//   node scripts/benchmark.ts --app /path/to/other/checkout --years 1,5,5,5
//
// Without Docker, the same limits come from control groups (Linux, cgroup v1,
// root) around a throwaway PostgreSQL 16 and `node src/server.ts`. Elsewhere,
// --no-limits with DATABASE_URL measures sizes and times without any limit. It
// makes databases of its own on that server and drops them again.
//
//   --app        checkout whose server is measured. Default: this one
//   --years      sizes to measure, in order. Repeat one to run it again
//   --only       part of a scenario name, to run only those
//   --out        path without extension for the .md and .json results
//   --no-limits  see above
import {
  execFileSync,
  spawn,
  type ChildProcess,
  type SpawnOptions,
} from "node:child_process";
import {
  chownSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import { createServer } from "node:net";
import { cpus, tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import pg from "pg";
import { monday, shift } from "../src/dates.ts";
import { createYears, yearsOf } from "../tests/fixtures/years.ts";

const { values: options } = parseArgs({
  options: {
    app: { type: "string", default: path.resolve(import.meta.dirname, "..") },
    years: { type: "string", default: "0,1,3,5,10" },
    only: { type: "string", default: "" },
    out: { type: "string" },
    "no-limits": { type: "boolean", default: false },
  },
});
const app = path.resolve(options.app);
const limited = !options["no-limits"];
const lastDay = "2026-12-26";
const sequential = 15;
const together = 6;
const patience = 60000;
const MiB = 1048576;
const postgresFolder = "/usr/lib/postgresql/16/bin";
const groups = "/sys/fs/cgroup";
// The server listens here unless it is a demo.
const port = 3000;
const origin = "https://bench.example";
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

// ---- What is measured ----------------------------------------------------

// The signed-in owner, as a page would send requests.
type Page = {
  owner: number;
  send: (path: string, body?: object) => Promise<Buffer>;
  get: (path: string) => Promise<Buffer>;
  sql: <Row extends pg.QueryResultRow>(sql: string) => Promise<Row[]>;
};
type Scenario = {
  name: string;
  // A file of the measured checkout without which the request does not exist,
  // or one that replaced it.
  needs?: string;
  until?: string;
  // Also sent six times at once.
  together?: boolean;
  // Runs once and returns one repeatable measurement. That returns every
  // response it received, so pages of one answer count together.
  prepare: (page: Page) => Promise<() => Promise<Buffer[]>>;
};
const json = <T>(body: Buffer) => JSON.parse(body.toString()) as T;
const historyContract = "src/contracts/history.ts";
// Mondays, counted from the week of the last day of the made-up history.
const mondayBack = (weeks: number) => shift(monday(lastDay), -7 * weeks);
const lanes = ["agenda", "food", "training", "learning", "review"];
// All pages of a request, as a page of the app reads them.
async function paged(page: Page, path: string, body: object) {
  const answers: Buffer[] = [];
  for (let after: string | null = null; ;) {
    answers.push(await page.send(path, { ...body, ...(after && { after }) }));
    ({ next: after } = json<{ next: string | null }>(answers.at(-1)!));
    if (!after) return answers;
  }
}
const history = (name: string, body: object, first = false): Scenario => ({
  name,
  needs: historyContract,
  prepare: async (page) => () =>
    first
      ? page.send("/history", body).then((answer) => [answer])
      : paged(page, "/history", body),
});
// Eight weeks of a screen, as many steps back as asked.
const eightWeeks = (back: number, chosen = lanes) => ({
  view: "period",
  lanes: chosen,
  from: mondayBack(8 * back + 7),
  to: shift(mondayBack(8 * back - 1), -1),
});

// Add a request here to have it measured.
const scenarios: Scenario[] = [
  {
    name: "Load everything (`read`)",
    until: historyContract,
    together: true,
    prepare: async (page) => async () => [await page.send("/read")],
  },
  {
    name: "Open the app (`read`)",
    needs: historyContract,
    together: true,
    prepare: async (page) => () =>
      paged(page, "/read", { from: mondayBack(7) }),
  },
  history("Eight weeks before, Planner (`history`)", eightWeeks(1, ["agenda"])),
  history("Eight weeks a year ago, Progress (`history`)", eightWeeks(6)),
  history("One old day of Food (`history`)", {
    ...{ view: "period", lanes: ["food"] },
    ...{ from: mondayBack(40), to: mondayBack(40) },
  }),
  history(
    "Search, first page (`history`)",
    { view: "entries", text: "a" },
    true,
  ),
  history("Search without a match (`history`)", {
    ...{ view: "entries", text: "no such words" },
  }),
  history(
    "Gym exercises (`history`)",
    { view: "exercises", category: "Gym" },
    true,
  ),
  history("Career (`history`)", { view: "career" }),
  history("Create (`history`)", { view: "create" }),
  {
    // As many steps as fit in five years, one after the other.
    name: "Go back 32 times, eight weeks each (`history`)",
    needs: historyContract,
    prepare: async (page) => async () => {
      const answers: Buffer[] = [];
      for (let back = 1; back <= 32; back++)
        answers.push(...(await paged(page, "/history", eightWeeks(back))));
      return answers;
    },
  },
  {
    name: "Recover from a conflict (`save`, `read`)",
    needs: historyContract,
    prepare: async (page) => async () => {
      const refused = await page
        .send("/save", { rev: 0, data: { items: [], modes: {} } })
        .then(
          () => false,
          (error: Error) => error.message === "Status 409",
        );
      if (!refused) throw Error("The save was not refused");
      return paged(page, "/read", { from: mondayBack(7) });
    },
  },
  {
    name: "Export everything (`export`)",
    needs: historyContract,
    prepare: async (page) => async () => [
      await page.get(`/export?account=${page.owner}`),
    ],
  },
  {
    name: "Household after a change (`home`)",
    prepare: async (page) => {
      const [now] = await page.sql<{ id: number; rev: number; ticks: number }>(
        "SELECT id,rev,ticks FROM households",
      );
      // The page has seen all but the last change.
      // A checkout from before the weeks existed does not know `from`.
      const from = existsSync(path.join(app, historyContract))
        ? { from: mondayBack(2) }
        : {};
      const seen = { ...now, rev: now.rev - 1, ...from };
      return async () => [await page.send("/home", seen)];
    },
  },
  {
    name: "Save one entry (`save`)",
    prepare: async (page) => {
      let [{ rev }] = await page.sql<{ rev: number }>(
        "SELECT rev FROM users WHERE name='bench'",
      );
      const item = {
        id: "one-item",
        title: "One item",
        area: "Life",
        date: lastDay,
        time: "12:00",
        status: "Pending",
        note: "",
        kind: "custom",
      };
      return async () => {
        const data = { items: [item], modes: {} };
        const answer = await page.send("/save", { rev, data });
        ({ rev } = json<{ rev: number }>(answer));
        return [answer];
      };
    },
  },
];

// ---- Limits --------------------------------------------------------------

// The limits and settings themselves are read from the measured checkout.
function composeSettings() {
  const text = readFileSync(path.join(app, "compose.yaml"), "utf8");
  const [database, server] = [
    ...text.matchAll(/cpus: ([\d.]+)\s+mem_limit: (\d+)m/g),
  ].map(([, cpu, memory]) => ({
    cpu: Number(cpu),
    bytes: Number(memory) * MiB,
  }));
  const nodeOptions = text.match(/NODE_OPTIONS: (.+)/)?.[1];
  const postgres = [...text.matchAll(/^\s+- (\w+=\S+)$/gm)].map((m) => m[1]);
  if (!database || !server || !nodeOptions || !postgres.length)
    throw Error("compose.yaml no longer has the expected limits");
  return { database, server, nodeOptions, postgres };
}
const settings = composeSettings();

const cleanups: (() => void | Promise<void>)[] = [];
async function cleanUp() {
  for (const undo of cleanups.splice(0).reverse())
    try {
      await undo();
    } catch (error) {
      console.error("Clean-up:", (error as Error).message);
    }
}

// A memory and a CPU control group with the ceiling of one container.
function cage(name: string, { cpu, bytes }: { cpu: number; bytes: number }) {
  const id = `deeksha-bench-${process.pid}-${name}`;
  const memory = path.join(groups, "memory", id);
  const processor = path.join(groups, "cpu", id);
  for (const folder of [memory, processor]) {
    mkdirSync(folder);
    cleanups.push(async () => {
      // Processes that were just stopped take a moment to leave.
      for (let left = 50; ; left--)
        try {
          return rmdirSync(folder);
        } catch (error) {
          if (!left) throw error;
          await pause(100);
        }
    });
  }
  const set = (folder: string, file: string, value: string | number) =>
    writeFileSync(path.join(folder, file), String(value));
  const read = (file: string) => readFileSync(path.join(memory, file), "utf8");
  const quota = (share: number) =>
    set(processor, "cpu.cfs_quota_us", share < 0 ? -1 : share * 100000);
  set(memory, "memory.limit_in_bytes", bytes);
  // No swap either, where the kernel counts it.
  if (existsSync(path.join(memory, "memory.memsw.limit_in_bytes")))
    set(memory, "memory.memsw.limit_in_bytes", bytes);
  set(processor, "cpu.cfs_period_us", 100000);
  quota(cpu);
  if (Number(read("memory.limit_in_bytes")) !== bytes)
    throw Error("The memory limit was not accepted");
  return {
    // Seeding is not measured, so it may use the whole processor.
    freeProcessor: () => quota(-1),
    limitProcessor: () => quota(cpu),
    // File pages written while seeding would count against the first reads.
    dropCache: () => {
      execFileSync("sync");
      set(memory, "memory.force_empty", 0);
    },
    resetPeak: () => set(memory, "memory.max_usage_in_bytes", 0),
    peak: () => Number(read("memory.max_usage_in_bytes")),
    kills: () => Number(read("memory.oom_control").match(/oom_kill (\d+)/)![1]),
    // The shell joins both groups and then becomes the command.
    start: (command: string[], more: SpawnOptions = {}) =>
      spawn(
        "sh",
        [
          "-c",
          'echo $$ > "$0/cgroup.procs" && echo $$ > "$1/cgroup.procs" && shift && exec "$@"',
          memory,
          processor,
          ...command,
        ],
        more,
      ),
  };
}
type Cage = ReturnType<typeof cage>;
const ended = (child: ChildProcess) =>
  new Promise<void>((done) => {
    if (child.exitCode !== null || child.signalCode !== null) done();
    else child.once("exit", () => done());
  });

// Shows that a limit holds before anything relies on it: a busy loop gets its
// share of a processor, and a process that takes too much memory is killed.
async function proveLimits(limits: { cpu: number; bytes: number }) {
  const trial = cage("trial", limits);
  const loop = trial.start(
    [
      process.execPath,
      "-e",
      "const s=Date.now();while(Date.now()-s<2000);const c=process.cpuUsage();console.log((c.user+c.system)/(process.uptime()*1e6))",
    ],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
  let share = "";
  loop.stdout!.on("data", (part) => (share += part));
  await ended(loop);
  const hog = trial.start(
    [
      process.execPath,
      "-e",
      `const a=[];for(let n=0;n<${limits.bytes * 1.5};n+=1e7)a.push(Buffer.alloc(1e7,1))`,
    ],
    { stdio: "ignore" },
  );
  await ended(hog);
  const proof = {
    processorShare: Number(Number(share).toFixed(2)),
    killedOverLimit: hog.signalCode === "SIGKILL" && trial.kills() === 1,
    peakBytes: trial.peak(),
  };
  if (!proof.killedOverLimit || !(proof.processorShare < limits.cpu * 1.2))
    throw Error("The limits do not hold here: " + JSON.stringify(proof));
  return proof;
}

// ---- Database and server -------------------------------------------------

const freePort = () =>
  new Promise<number>((done, fail) => {
    const probe = createServer();
    probe.once("error", fail);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => done(port));
    });
  });

type Database = { url: string; cage?: Cage };
async function startPostgres(): Promise<Database> {
  const folder = mkdtempSync(path.join(tmpdir(), "deeksha-bench-"));
  cleanups.push(() => rmSync(folder, { recursive: true, force: true }));
  const id = (flag: string) =>
    Number(execFileSync("id", [flag, "postgres"], { encoding: "utf8" }));
  chownSync(folder, id("-u"), id("-g"));
  // PostgreSQL refuses to run as root.
  const asPostgres = [
    "setpriv",
    "--reuid=postgres",
    "--regid=postgres",
    "--clear-groups",
  ];
  const data = path.join(folder, "data");
  execFileSync(
    asPostgres[0],
    [
      ...asPostgres.slice(1),
      path.join(postgresFolder, "initdb"),
      ...["-D", data, "-U", "deeksha", "-A", "trust", "-E", "UTF8"],
      "--locale=C.UTF-8",
    ],
    { stdio: "ignore", cwd: "/" },
  );
  const databasePort = await freePort();
  const limits = cage("db", settings.database);
  const command = [
    ...asPostgres,
    path.join(postgresFolder, "postgres"),
    ...["-D", data, "-p", String(databasePort), "-k", folder],
    ...settings.postgres.flatMap((setting) => ["-c", setting]),
    // Only to measure the time of each statement. Not in compose.yaml.
    ...["-c", "shared_preload_libraries=pg_stat_statements"],
  ];
  let stopping = false;
  let server: ChildProcess;
  // Losing one connection to the memory limit restarts PostgreSQL by itself.
  // Losing the main process ends it, and then Compose would start it again.
  const launch = () => {
    server = limits.start(command, { stdio: "ignore", cwd: "/" });
    server.once("exit", () => {
      if (!stopping) setTimeout(launch, 500);
    });
  };
  launch();
  cleanups.push(async () => {
    stopping = true;
    server.kill("SIGINT");
    await ended(server);
  });
  const url = `postgres://deeksha@127.0.0.1:${databasePort}/postgres`;
  await ask(url, "SELECT 1");
  return { url, cage: limits };
}
// One statement on a connection of its own. Waits for a database that starts,
// also after the memory limit ended its connections.
async function ask<Row extends pg.QueryResultRow>(url: string, sql: string) {
  for (let left = 100; ; left--) {
    const client = new pg.Client(url);
    client.on("error", () => {});
    try {
      await client.connect();
    } catch (error) {
      if (!left) throw error;
      await pause(200);
      continue;
    }
    try {
      return (await client.query<Row>(sql)).rows;
    } finally {
      await client.end();
    }
  }
}

type Server = {
  // Why it stopped, once it has.
  stopped: () => string | undefined;
  // Highest memory since the last reset, or null where nothing counts it.
  peak: () => { group: number; process: number } | null;
  resetPeak: () => void;
  startedIn: number;
  agent: http.Agent;
  stop: () => Promise<void>;
};
async function startServer(url: string, limits?: Cage): Promise<Server> {
  const began = performance.now();
  const killsBefore = limits?.kills() ?? 0;
  const command = [process.execPath, "src/server.ts"];
  const more: SpawnOptions = {
    cwd: app,
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_OPTIONS: settings.nodeOptions,
      DATABASE_URL: url,
      INVITE: "bench-invitation-code",
      ORIGIN: origin,
    },
    stdio: ["ignore", "pipe", "pipe"],
  };
  const child = limits
    ? limits.start(command, more)
    : spawn(command[0], command.slice(1), more);
  let log = "";
  let reason: string | undefined;
  child.stderr!.on("data", (part) => (log = (log + part).slice(-4000)));
  child.once("exit", (code, signal) => {
    reason =
      limits && limits.kills() > killsBefore
        ? "server killed at its memory limit"
        : /heap out of memory/.test(log)
          ? "server ended: JavaScript heap full"
          : `server ended (${signal ?? code}) ${log.slice(-300)}`;
  });
  const kill = async () => {
    child.kill("SIGKILL");
    await ended(child);
  };
  cleanups.push(kill);
  await new Promise<void>((ready, fail) => {
    child.stdout!.on("data", (part) => {
      if (String(part).includes("Ready")) ready();
    });
    child.once("exit", () => fail(Error("No start: " + reason)));
  });
  const proc = `/proc/${child.pid}/`;
  const agent = new http.Agent({ keepAlive: true });
  return {
    startedIn: performance.now() - began,
    agent,
    stopped: () => reason,
    resetPeak: () => {
      limits?.resetPeak();
      // Starts VmHWM again.
      if (limits) writeFileSync(proc + "clear_refs", "5");
    },
    peak: () => {
      if (!limits) return null;
      const status = reason ? "" : readFileSync(proc + "status", "utf8");
      const kB = Number(status.match(/VmHWM:\s+(\d+)/)?.[1] ?? 0);
      return { group: limits.peak(), process: kB * 1024 };
    },
    stop: async () => {
      agent.destroy();
      await kill();
      cleanups.splice(cleanups.indexOf(kill), 1);
    },
  };
}

type Received = { status: number; body: Buffer; cookie: string };
const request = (
  agent: http.Agent,
  method: "GET" | "POST",
  url: string,
  cookie: string,
  body?: object,
) =>
  new Promise<Received>((done, fail) => {
    const sent = http.request(
      {
        ...{ agent, method, host: "127.0.0.1", port, path: url },
        headers: { origin, cookie, "content-type": "application/json" },
        signal: AbortSignal.timeout(patience),
      },
      (res) => {
        const parts: Buffer[] = [];
        res.on("data", (part: Buffer) => parts.push(part));
        res.once("error", fail);
        res.once("end", () =>
          done({
            status: res.statusCode ?? 0,
            body: Buffer.concat(parts),
            cookie: res.headers["set-cookie"]?.[0].split(";")[0] ?? "",
          }),
        );
      },
    );
    sent.once("error", fail);
    sent.end(body && JSON.stringify(body));
  });
async function answered(received: Promise<Received>) {
  const { status, body } = await received;
  if (status !== 200) throw Error("Status " + status);
  return body;
}

// ---- Seeding -------------------------------------------------------------

// Two accounts that share a household come from the server itself. The history
// goes straight into its tables, in order, since saving it would take hours.
async function seed(url: string, server: Server, years: number) {
  const post = (url: string, cookie: string, body: object) =>
    request(server.agent, "POST", url, cookie, body);
  const join = async (name: string) => {
    const joined = await post("/join", "", {
      name,
      password: "synthetic-password",
      invite: "bench-invitation-code",
    });
    if (!joined.cookie) throw Error("Could not join: " + joined.status);
    return joined.cookie;
  };
  const cookie = await join("bench");
  const partner = await join("partner");
  const change = async (who: string, body: object) =>
    json<{ code: string; home: { id: number; members: { id: number }[] } }>(
      await answered(post("/home", who, body)),
    );
  await change(cookie, { action: "start" });
  const { code } = await change(cookie, { action: "invite" });
  const { home } = await change(partner, { action: "join", code });
  const [owner, other] = home.members.map((m) => m.id);
  const { items, modes, records, shared } = yearsOf({
    years,
    end: lastDay,
    members: [owner, other],
  });
  records.push(...createYears(years, lastDay));
  const { parents }: typeof import("../src/contracts/records.ts") =
    await import("../src/contracts/records.ts");
  const client = new pg.Client(url);
  await client.connect();
  const insert = async (into: string, from: string, rows: object[]) => {
    for (let i = 0; i < rows.length; i += 2000)
      await client.query(
        `INSERT INTO ${into} FROM jsonb_to_recordset($1::jsonb) AS x(${from})`,
        [JSON.stringify(rows.slice(i, i + 2000))],
      );
  };
  await client.query("BEGIN");
  await insert(
    `entries(owner,id,title,area,day,at_time,status,note,kind,timing) SELECT ${owner},id,title,area,date,time,status,note,kind,timing`,
    "id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb",
    items,
  );
  await insert(
    `day_modes(owner,day,mode) SELECT ${owner},day,mode`,
    "day text,mode text",
    Object.entries(modes).map(([day, mode]) => ({ day, mode })),
  );
  // `seq` follows the order of the rows, so parents come first.
  const ordered = (table: string, columns: string) =>
    `${table}(${columns}) SELECT ${columns}`;
  await insert(
    ordered("records", "owner,kind,id,parent_kind,parent,archived,body"),
    "owner int,kind text,id text,parent_kind text,parent text,archived boolean,body jsonb",
    records.map((r) => ({
      ...r,
      owner,
      parent_kind: r.parent === null ? null : parents[r.kind],
    })),
  );
  await insert(
    ordered("shared_records", "household,kind,id,archived,body,author"),
    "household int,kind text,id text,archived boolean,body jsonb,author int",
    shared.map((s) => ({ ...s, household: home.id, author: owner })),
  );
  await client.query("UPDATE users SET rev=rev+1 WHERE id=" + owner);
  await client.query("UPDATE households SET rev=rev+1");
  await client.query("COMMIT");
  await client.query("VACUUM ANALYZE");
  await client.query("CHECKPOINT");
  await client.end();
  return {
    owner,
    cookie,
    rows: {
      entries: items.length,
      records: records.length,
      shared: shared.length,
    },
  };
}

// ---- Measuring -----------------------------------------------------------

type Result = {
  years: number;
  run: number;
  rows: { entries: number; records: number; shared: number };
  scenario: string;
  // Of one whole measurement, which can be several responses.
  responses: number;
  bytes: number | null;
  gzipBytes: number | null;
  largestResponse: number | null;
  startMs: number;
  // The first after a start, before anything is warm.
  firstMs: number | null;
  medianMs: number | null;
  p95Ms: number | null;
  answered: string;
  together: { answered: number; of: number; ms: number } | null;
  // Highest use so far: group counts what the container limit counts.
  appPeakMiB: { afterSequential: number; group: number; process: number };
  databasePeakMiB: number | null;
  // Time inside PostgreSQL for one measurement.
  databaseMs: number | null;
  failures: string[];
};
const round = (n: number, digits = 1) => Number(n.toFixed(digits));
// The smallest value that covers this share of the sorted list.
const covering = (sorted: number[], share: number) =>
  sorted.length
    ? round(sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)])
    : null;

async function measure(
  scenario: Scenario,
  database: Database,
  cookie: string,
  owner: number,
): Promise<Omit<Result, "years" | "run" | "rows">> {
  // A fresh process, so that no scenario inherits the memory of another.
  const serverCage = database.cage && appCage;
  let server = await startServer(database.url, serverCage);
  const startMs = round(server.startedIn);
  const failures: string[] = [];
  const page: Page = {
    owner,
    send: (url, body = {}) =>
      answered(request(server.agent, "POST", url, cookie, body)),
    get: (url) => answered(request(server.agent, "GET", url, cookie)),
    sql: (sql) => ask(database.url, sql),
  };
  const killsAtStart = database.cage?.kills() ?? 0;
  let databaseKills = killsAtStart;
  const peaks = { group: 0, process: 0 };
  const notePeak = () => {
    const now = server.peak();
    peaks.group = Math.max(peaks.group, now?.group ?? 0);
    peaks.process = Math.max(peaks.process, now?.process ?? 0);
  };
  // Compose restarts a server that stopped, and so does this.
  const recover = async (error: unknown) => {
    // The connection can break just before the exit is known.
    if (!(error as Error).message.startsWith("Status")) await pause(500);
    const kills = database.cage?.kills() ?? 0;
    failures.push(
      server.stopped() ??
        (kills > databaseKills
          ? "database process killed at its memory limit"
          : (error as Error).message),
    );
    databaseKills = kills;
    await ask(database.url, "SELECT 1");
    if (!server.stopped()) return;
    notePeak();
    await server.stop();
    server = await startServer(database.url, serverCage);
  };

  server.resetPeak();
  database.cage?.resetPeak();
  const once = await scenario.prepare(page);
  await page.sql("SELECT pg_stat_statements_reset()").catch(() => {});
  const times: number[] = [];
  let firstMs: number | null = null;
  let last: Buffer[] | undefined;
  let tried = 0;
  // Three failures are enough to know.
  for (let i = 0; i <= sequential && failures.length < 3; i++) {
    tried++;
    const began = performance.now();
    try {
      last = await once();
      const ms = performance.now() - began;
      if (i) times.push(ms);
      else firstMs = round(ms);
    } catch (error) {
      await recover(error);
    }
  }
  const done = times.length + (firstMs === null ? 0 : 1);
  // Counted by PostgreSQL, which forgets it when it has to restart.
  const spent =
    databaseKills > killsAtStart
      ? null
      : await page
          .sql<{ ms: number }>(
            "SELECT sum(total_exec_time)::float AS ms FROM pg_stat_statements WHERE dbid=(SELECT oid FROM pg_database WHERE datname=current_database()) AND query NOT LIKE '%pg_stat_statements%'",
          )
          .catch(() => null);
  notePeak();
  const afterSequential = round(peaks.group / MiB);

  let burst: Result["together"] = null;
  if (scenario.together) {
    const began = performance.now();
    const all = await Promise.allSettled(
      Array.from({ length: together }, () => once()),
    );
    const failed = all.filter((a) => a.status === "rejected");
    burst = {
      answered: all.length - failed.length,
      of: together,
      ms: round(performance.now() - began),
    };
    if (failed.length) {
      await recover(failed[0].reason);
      failures.push(failures.pop() + " during " + together + " at once");
    } else notePeak();
  }
  await server.stop();
  const sorted = times.toSorted((a, b) => a - b);
  const sum = (list: Buffer[] | undefined, size: (b: Buffer) => number) =>
    list ? list.reduce((total, b) => total + size(b), 0) : null;
  return {
    scenario: scenario.name,
    responses: last?.length ?? 0,
    bytes: sum(last, (b) => b.length),
    gzipBytes: sum(last, (b) => gzipSync(b).length),
    largestResponse: last ? Math.max(...last.map((b) => b.length)) : null,
    startMs,
    firstMs,
    medianMs: covering(sorted, 0.5),
    p95Ms: covering(sorted, 0.95),
    answered: `${done} of ${tried}`,
    together: burst,
    appPeakMiB: {
      afterSequential,
      group: round(peaks.group / MiB),
      process: round(peaks.process / MiB),
    },
    databasePeakMiB: database.cage ? round(database.cage.peak() / MiB) : null,
    databaseMs: spent?.[0]?.ms && done ? round(spent[0].ms / done) : null,
    failures,
  };
}

// ---- Report --------------------------------------------------------------

function table(results: Result[]) {
  const size = (n: number | null) =>
    n === null
      ? "–"
      : n < 1000
        ? n + " B"
        : n < 100000
          ? round(n / 1000) + " kB"
          : round(n / 1e6, 2) + " MB";
  const ms = (n: number | null) =>
    n === null ? "–" : n < 1000 ? n + " ms" : round(n / 1000, 2) + " s";
  const mib = (n: number | null) => (n ? Math.round(n) + " MiB" : "–");
  const rows = results.map((r) => {
    const count = new Map<string, number>();
    for (const f of r.failures) count.set(f, (count.get(f) ?? 0) + 1);
    return [
      r.years + (r.run > 1 ? ` (run ${r.run})` : ""),
      r.scenario,
      size(r.bytes) + (r.responses > 1 ? ` in ${r.responses}` : ""),
      size(r.gzipBytes),
      ms(r.medianMs),
      ms(r.p95Ms),
      r.answered,
      ms(r.databaseMs),
      mib(r.appPeakMiB.afterSequential),
      r.together
        ? `${r.together.answered} of ${r.together.of}, ${ms(r.together.ms)}`
        : "–",
      mib(r.appPeakMiB.group),
      mib(r.databasePeakMiB),
      [...count].map(([f, n]) => (n > 1 ? `${n} × ${f}` : f)).join("; ") || "–",
    ];
  });
  const head = [
    "Years",
    "Request",
    "Size",
    "gzip",
    "Median",
    "p95",
    "Answered in turn",
    "In database",
    "App peak in turn",
    "Six at once",
    "App peak",
    "Database peak",
    "Failures",
  ];
  return [head, head.map(() => "---"), ...rows]
    .map((cells) => `| ${cells.join(" | ")} |`)
    .join("\n");
}

// ---- Run -----------------------------------------------------------------

function missing() {
  if (!limited)
    return process.env.DATABASE_URL
      ? ""
      : "--no-limits needs DATABASE_URL of a PostgreSQL server for tests";
  if (process.platform !== "linux" || process.getuid?.() !== 0)
    return "limits need Linux and root. Use --no-limits with DATABASE_URL";
  if (!existsSync(groups + "/memory/memory.limit_in_bytes"))
    return "no memory control group (cgroup v1). Use --no-limits with DATABASE_URL";
  if (!existsSync(groups + "/cpu/cpu.cfs_quota_us"))
    return "no processor control group (cgroup v1). Use --no-limits";
  if (!existsSync(postgresFolder + "/postgres"))
    return "no PostgreSQL 16 in " + postgresFolder;
  return "";
}
let appCage: Cage | undefined;

async function run() {
  const proof = limited ? await proveLimits(settings.server) : null;
  const database = limited
    ? await startPostgres()
    : { url: process.env.DATABASE_URL! };
  if (limited) appCage = cage("app", settings.server);
  const chosen = scenarios.filter(
    (s) =>
      s.name.includes(options.only) &&
      (!s.needs || existsSync(path.join(app, s.needs))) &&
      (!s.until || !existsSync(path.join(app, s.until))),
  );
  const [{ version }] = await ask<{ version: string }>(
    database.url,
    "SELECT version()",
  );
  const about = {
    app,
    commit: execFileSync("git", ["describe", "--always", "--dirty"], {
      cwd: app,
      encoding: "utf8",
    }).trim(),
    node: process.version,
    postgres: version,
    processor: cpus()[0]?.model,
    limits: limited ? settings : null,
    proof,
    lastDay,
  };
  const results: Result[] = [];
  const save = () => {
    if (!options.out) return;
    mkdirSync(path.dirname(path.resolve(options.out)), { recursive: true });
    writeFileSync(
      options.out + ".json",
      JSON.stringify({ about, results }, null, 2) + "\n",
    );
    writeFileSync(options.out + ".md", table(results) + "\n");
  };
  const seenYears = new Map<number, number>();
  for (const years of options.years.split(",").map(Number)) {
    const run = (seenYears.get(years) ?? 0) + 1;
    seenYears.set(years, run);
    const name = `bench_${process.pid}_${years}_${run}`;
    await ask(database.url, "CREATE DATABASE " + name);
    const url = new URL(database.url);
    url.pathname = "/" + name;
    const own = { ...database, url: url.href };
    try {
      if (limited) await ask(own.url, "CREATE EXTENSION pg_stat_statements");
      database.cage?.freeProcessor();
      // Its start creates the tables.
      const server = await startServer(own.url, appCage);
      const { owner, cookie, rows } = await seed(own.url, server, years);
      await server.stop();
      database.cage?.limitProcessor();
      database.cage?.dropCache();
      for (const scenario of chosen) {
        const measured = await measure(scenario, own, cookie, owner);
        results.push({ years, run, rows, ...measured });
        console.log(JSON.stringify(results.at(-1)));
        save();
      }
    } finally {
      await ask(database.url, `DROP DATABASE ${name} WITH (FORCE)`);
    }
  }
  console.log("\n" + table(results));
}

const problem = missing();
if (problem) console.log("Benchmark skipped: " + problem);
else {
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => void cleanUp().then(() => process.exit(1)));
  try {
    await run();
  } finally {
    await cleanUp();
  }
}
