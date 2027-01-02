// Every address and every view, asked by someone else with the IDs, cursors and
// uploads of another person. The lists of requests come from the source, so a
// new one fails here until it has a case.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, type TestContext } from "node:test";
import ts from "typescript";
import { samplePhoto } from "../../scripts/samplePhoto.ts";
import { sampleGif, sampleJobs } from "../../scripts/sample.ts";
import type { Api } from "../../src/contracts/api.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { emptyContent } from "../../web/features/create/plans.ts";
import { dish, oats } from "../fixtures/household.ts";
import { block } from "../fixtures/plan.ts";
import { yearsOf } from "../fixtures/years.ts";
import { fill } from "../helpers/database.ts";
import { startServer } from "../helpers/server.ts";

const from = "2025-01-06";
const week = "2026-03-16";
const lanes = ["agenda", "food", "training", "learning", "review"];

// The requests that the source knows. A form of a request is named by its
// fields, and one with an action by the action.
const parse = (path: string) =>
  ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
function typeOf(path: string, name: string) {
  const found = parse(path).statements.find(
    (s) => ts.isTypeAliasDeclaration(s) && s.name.text === name,
  );
  assert(found && ts.isTypeAliasDeclaration(found), name);
  return found.type;
}
const members = (type: ts.TypeNode) => {
  assert(ts.isTypeLiteralNode(type));
  return type.members.map((m) => {
    assert(ts.isPropertySignature(m) && m.type);
    return { name: m.name.getText(), type: m.type };
  });
};
const unionOf = (type: ts.TypeNode): ts.TypeNode[] =>
  ts.isParenthesizedTypeNode(type)
    ? unionOf(type.type)
    : ts.isUnionTypeNode(type)
      ? type.types.flatMap(unionOf)
      : ts.isIntersectionTypeNode(type)
        ? unionOf(type.types[0])
        : [type];
function formsOf(type: ts.TypeNode) {
  return unionOf(type).flatMap((form) => {
    const fields = members(form);
    const action = fields.find((f) => f.name === "action");
    return action
      ? unionOf(action.type).map((a) => a.getText().slice(1, -1))
      : [fields.map((f) => f.name).join()];
  });
}
function known() {
  const views = members(typeOf("src/contracts/history.ts", "HistoryViews"));
  const entries = views.find((v) => v.name === "entries")!;
  const asked = members(entries.type).find((m) => m.name === "request")!;
  const homes = formsOf(typeOf("src/contracts/api.ts", "HomeRequest"));
  // Addresses that `handle` compares with before it looks at the routes.
  const paths: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) && node.text.startsWith("/"))
      paths.push(node.text);
    if (ts.isRegularExpressionLiteral(node)) paths.push(node.text);
    ts.forEachChild(node, visit);
  };
  const app = parse("src/app.ts").statements.find(
    (s) => ts.isFunctionDeclaration(s) && s.name?.text === "createApp",
  );
  assert(app);
  visit(app);
  return {
    names: [
      ...members(typeOf("src/contracts/api.ts", "Api"))
        .map((m) => m.name)
        .filter((name) => name !== "history" && name !== "home"),
      ...views
        .map((v) => "history " + v.name)
        .filter((name) => name !== "history entries"),
      ...formsOf(asked.type).map((form) => "history entries " + form),
      ...homes.map((form) => "home " + form),
    ].sort(),
    paths: [...new Set(paths)].sort(),
  };
}

// Marks every text that a person can write with who wrote it.
const written = new Set(
  "title note name company role objective description contact interviewer".split(
    " ",
  ),
);
const marked = <T>(value: T, mark: string): T =>
  JSON.parse(
    JSON.stringify(value, (key, v) =>
      typeof v === "string" && written.has(key) ? `${v} ${mark}` : v,
    ),
  ) as T;

// Ann shares a home with Ben. Cem was in it before, and Eve never was. Ann, Ben
// and Cem have rows with the same IDs, so a mix-up shows in the words. Some rows
// only Ann has.
const annPhoto = "00000000-0000-4000-8000-0000000000aa";
async function open(t: TestContext) {
  const server = await startServer();
  t.after(server.stop);
  const { items, modes, records } = yearsOf({ years: 1, end: "2026-03-20" });
  const person = async (name: string, own: Item[] = [], more: Rec[] = []) => {
    const mark = name + "-private";
    const cookie = await server.join(name);
    const get = (path: string, headers = {}) =>
      fetch(server.origin + path, { headers: { cookie, ...headers } });
    const post = async (path: string, body: object) => {
      const answer = await server.call(path, body, cookie);
      return { status: answer.status, text: await answer.text() };
    };
    const ok = async <P extends keyof Api>(path: P, body: object) => {
      const { status, text } = await post(path, body);
      assert.equal(status, 200, path);
      return JSON.parse(text) as Api[P]["response"];
    };
    const { id } = await ok("read", { from });
    if (name !== "eve")
      await fill(server.db, id, {
        ...{ modes, items: marked([...items, ...own], mark) },
        records: marked([...records, ...more], mark),
      });
    return { name, mark, id, cookie, get, post, ok };
  };
  const gone = block("ann-removed", "Old", "2025-02-01", "07:00");
  const ann = await person(
    "ann",
    [
      block("ann-only", "Diary", "2024-01-03", "07:00", { area: "Create" }),
      { ...gone, removed: "2025-02-02" },
    ],
    [
      {
        kind: "project",
        id: "ann-trip",
        parent: null,
        archived: false,
        body: {
          title: "ann-private journey",
          day: "2024-01-03",
          type: "Travel",
          tag: "",
          details: "",
          done: false,
        },
      },
      {
        ...{ kind: "studyPlan", id: "ann-plan", parent: null, archived: false },
        body: { title: "ann-private plan", sessions: ["ann-only"], away: [] },
      },
      {
        ...{ kind: "topic", id: "ann-topic", parent: null, archived: false },
        body: {
          ...{ subject: "SQL", title: "Joins", cue: "", learned: "" },
          ...{ minutes: null, confidence: null, notebook: "", link: "" },
          mistakes: "",
        },
      },
      {
        ...{ kind: "food", id: "ann-food", parent: null, archived: false },
        body: {
          ...{ day: "2025-03-03", time: "", slot: "Lunch", title: "Plate" },
          ...{ portions: 1, items: [], note: "", photo: annPhoto },
        },
      },
      {
        ...{ kind: "log", id: "ann-log", parent: "ann-topic", archived: false },
        body: {
          ...{ type: "Attempt", day: "2026-01-01", passed: true, note: "x" },
          ...{ independent: true, direction: "", minutes: null },
        },
      },
      {
        ...{ kind: "content", id: "ann-film", parent: null, archived: false },
        body: { ...emptyContent("Film"), script: "ann-private script" },
      },
      {
        ...{ kind: "post", id: "ann-post", parent: "ann-film" },
        archived: false,
        body: {
          ...{ platform: "ann-private channel", day: "", time: "" },
          ...{ published: "", link: "", note: "" },
        },
      },
    ],
  );
  await server.db.query(
    "INSERT INTO daily_notes(owner,day,body,source) VALUES($1,'2026-03-18',$2,'Assistant')",
    [ann.id, ann.mark],
  );
  const [ben, cem, eve] = [
    await person("ben"),
    await person("cem"),
    await person("eve"),
  ];
  // Cem planned a meal, then left. Ben came after.
  await ann.ok("home", { action: "start" });
  const used: string[] = [];
  for (const who of [cem, ben]) {
    const { code } = await ann.ok("home", { action: "invite" });
    assert(code);
    used.push(code);
    const { home } = await who.ok("home", { action: "join", code, from });
    assert(home);
    await who.ok("share", {
      ...{ home: home.id, rev: home.rev },
      changes: [
        dish("of-" + who.name, "2026-03-20", [oats], {
          title: "Meal in-the-home",
          portions: { [ann.id]: 1, [who.id]: 1 },
        }),
      ],
    });
    if (who === cem) await cem.ok("home", { action: "leave" });
  }
  const { home } = await ann.ok("home", { from });
  assert(home);
  const gif = sampleGif();
  const upload = async (who: typeof ann) => {
    const answer = await server.upload(gif, who.cookie, who.mark + ".gif");
    assert.equal(answer.status, 200);
    return ((await answer.json()) as { id: string }).id;
  };
  const media = await upload(ann);
  const picture = [samplePhoto(320), samplePhoto(800)] as const;
  assert.equal(
    (await server.photo(annPhoto, ...picture, ann.cookie)).status,
    200,
  );
  // The others bring the same jobs in later, which are new for them.
  await ann.ok("import", { rev: 1, jobs: sampleJobs.jobs });
  await ann.ok("save", {
    rev: 2,
    data: {
      items: [],
      modes: {},
      templates: {
        Work: [
          {
            ...{ key: "one", title: ann.mark, area: "Life", time: "08:00" },
            ...{ minutes: 10, enabled: true },
          },
        ],
      },
    },
  });
  return { server, ann, ben, cem, eve, home, used, media, upload, records };
}
type World = Awaited<ReturnType<typeof open>>;

// What each request looks like with everything taken from Ann.
type Case = {
  body: object;
  // What Ann's own answer holds and nobody else's may. Blank when even hers has
  // nothing to hide.
  hides: string;
  // What the partner and an outsider get. Anything but 200 is a refusal.
  partner?: number;
  outsider?: number;
  // What the partner may read of the home.
  shared?: true;
};
async function casesOf(world: World): Promise<Record<string, Case>> {
  const { ann, home, media, used, records } = world;
  const idOf = (kind: Rec["kind"]) => records.find((r) => r.kind === kind)!.id;
  const own = (body: object): Case => ({ body, hides: ann.mark });
  const next = async (path: "read" | "history", body: object) => {
    const page = await ann.ok(path, body);
    assert("next" in page);
    const { next } = page;
    assert(next, "no second page of " + JSON.stringify(body));
    return { ...body, after: next };
  };
  const keep = [
    { kind: "entry", id: "ann-only" },
    { kind: "log", id: "ann-log" },
  ];
  const refused = { hides: "", partner: 400, outsider: 400 };
  const elsewhere = { hides: "", outsider: 409 };
  const exercise = { item: idOf("library"), log: idOf("progress") };
  return {
    read: own({ from: "2027-01-01", keep }),
    "read again": own(await next("read", { from, keep })),
    revision: { body: {}, hides: "" },
    "history period": own({ view: "period", lanes, from, to: "2025-04-01" }),
    "history period again": own(
      await next("history", { view: "period", lanes, from, to: "2026-02-01" }),
    ),
    "history search": own({ view: "search", text: "plate" }),
    "history photos": own({ view: "photos", text: "plate" }),
    "history list": own({ view: "list", kind: "sleep", before: week }),
    "history entries text": own({ view: "entries", text: "ann-private" }),
    "history entries text again": own(
      await next("history", { view: "entries", text: "e" }),
    ),
    "history entries area,from": own({
      ...{ view: "entries", area: "Create", from: week },
    }),
    "history entries removed": own({ view: "entries", removed: true }),
    "history topic": own({ view: "topic", id: "ann-topic" }),
    "history studyPlan": own({ view: "studyPlan", id: "ann-plan" }),
    "history career": own({ view: "career" }),
    purge: {
      body: { id: "ann-only", rev: 1 },
      hides: "",
      partner: 409,
      outsider: 409,
    },
    garmin: { body: { end: "2026-03-18" }, hides: "" },
    garminCycling: {
      body: { start: "2026-02-01", end: "2026-03-18" },
      hides: "",
    },
    access: { body: { action: "list" }, hides: "" },
    dailyNote: own({ from: "2026-03-16", to: "2026-03-18" }),
    "dailyNote again": { body: { remove: "2026-03-18" }, hides: "" },
    calendar: { body: { action: "status" }, hides: "" },
    "history life": own({ view: "life" }),
    restore: {
      hides: "",
      body: {
        rev: 1,
        apply: false,
        page: {
          items: [
            {
              id: "ann-only",
              title: "Test",
              note: "",
              area: "Planner",
              status: "Pending",
              date: "",
              time: "",
            },
          ],
          modes: {},
          records: [],
        },
      },
    },
    "history create": own({ view: "create" }),
    "history weeks": {
      body: { view: "weeks", before: "2024-02-01" },
      hides: "2024-01-01",
    },
    "history exercises": own({ view: "exercises", category: "Gym" }),
    "history exercise": own({ view: "exercise", ...exercise }),
    // The same ID as one of Ann's, linked to rows that only she has.
    save: {
      body: {
        rev: 1,
        data: { items: [], modes: {} },
        changes: [
          {
            ...{ kind: "study", id: "study-new", archived: false },
            ...{ parent: "ann-topic", body: { entry: "ann-only" } },
          },
        ],
      },
      ...refused,
    },
    track: {
      body: {
        rev: 1,
        changes: [
          {
            ...{ kind: "library", id: "new", parent: null, archived: false },
            body: {
              ...{ title: "Squat", instructions: "", link: "", amount: "" },
              ...{ minutes: null, category: "", demo: "file:" + media },
            },
          },
        ],
      },
      ...refused,
    },
    // Tells how many were new, so it must not know of Ann's.
    import: { body: { jobs: sampleJobs.jobs }, hides: "" },
    "home id,rev,ticks,from": {
      body: { id: home.id, rev: home.rev, ticks: home.ticks, from },
      ...{ hides: '"same":true', shared: true },
    },
    "home weeks": {
      body: { weeks: { from: week, to: "2026-03-22" } },
      ...{ hides: "in-the-home", shared: true },
    },
    "home dishes": {
      body: { dishes: true },
      ...{ hides: "in-the-home", shared: true },
    },
    "home invite": {
      ...{ body: { action: "invite", from }, hides: "" },
      ...{ partner: 409, outsider: 409 },
    },
    "home join": {
      body: { action: "join", code: used[1], from },
      ...{ hides: "", partner: 404, outsider: 404 },
    },
    share: {
      body: {
        ...{ home: home.id, rev: home.rev },
        changes: [
          dish("of-ben", "2026-03-20", [oats], { title: "New in-the-home" }),
        ],
      },
      ...elsewhere,
    },
    tick: {
      body: {
        ...{ home: home.id, id: week + "|g|oats", client: "page", n: 1 },
        body: { week, done: true, quantity: 1, unknown: 0 },
      },
      ...elsewhere,
    },
    classify: { body: { text: ann.mark }, ...refused },
    login: {
      body: { name: "ann", password: "Some-other-passphrase" },
      ...{ hides: "", partner: 401, outsider: 401 },
    },
    // Ben's name, as only six tries a minute are allowed for one.
    join: {
      body: {
        ...{ name: "ben", password: "Some-other-passphrase" },
        invite: "demo-test-invitation",
      },
      ...{ hides: "", partner: 409, outsider: 409 },
    },
    // These change where someone lives, so they come last.
    "home leave": {
      ...{ body: { action: "leave" }, hides: "", outsider: 409 },
    },
    "home start": { body: { action: "start", from }, hides: "" },
    logout: { body: {}, hides: "" },
  };
}

test("no request reaches the rows of another person, and none is without a case", async (t) => {
  const world = await open(t);
  const { server, ann, ben, cem, eve, home, media, upload } = world;
  const cases = await casesOf(world);
  const { names, paths } = known();
  assert.deepEqual(
    Object.keys(cases)
      .filter((name) => !name.endsWith(" again"))
      .sort(),
    names,
    "a request has no case here",
  );
  assert.deepEqual(
    paths,
    [
      "/",
      String.raw`/^\/export\?account=([1-9]\d*)$/`,
      "/media?",
      "/google-return?",
      "/#google=",
      "/#google=cancel",
      "/export?account=",
      "/?return=",
      "/.well-known/oauth-authorization-server",
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-protected-resource/mcp",
      "/mcp",
      "/oauth/authorize",
      "/oauth/register",
      "/oauth/revoke",
      "/oauth/token",
      "/photo?",
      String.raw`/^\/photo\/([a-f0-9-]{36})(\/small)?$/`,
      String.raw`/^\/assets\/[\w.-]+\.(js|css|webp)$/`,
      String.raw`/^\/media\/([a-f0-9-]{36})$/`,
    ].sort(),
    "an address has no case here",
  );

  // Every row of Ann's own, and of the home for those who are not in it.
  const rows = async (sql: string, id: number) =>
    JSON.stringify((await server.db.query(sql, [id])).rows);
  const ownRows = async () =>
    Promise.all(
      [
        "SELECT * FROM entries WHERE owner=$1 ORDER BY id",
        "SELECT * FROM records WHERE owner=$1 ORDER BY seq",
        "SELECT * FROM day_modes WHERE owner=$1 ORDER BY day",
        "SELECT * FROM routine_templates WHERE owner=$1 ORDER BY name",
        "SELECT owner,id,size,md5(small),md5(bytes) FROM photos WHERE owner=$1 ORDER BY id",
        "SELECT owner,id,digest,name FROM media WHERE owner=$1 ORDER BY id",
        "SELECT * FROM users WHERE id=$1",
        "SELECT * FROM sessions WHERE owner=$1 ORDER BY token",
        "SELECT * FROM members WHERE owner=$1",
        "SELECT * FROM daily_notes WHERE owner=$1 ORDER BY day",
      ].map((sql) => rows(sql, ann.id)),
    );
  const homeRows = async () =>
    Promise.all(
      [
        "SELECT * FROM households WHERE id=$1",
        "SELECT * FROM shared_records WHERE household=$1 ORDER BY seq",
        "SELECT * FROM members WHERE household=$1 ORDER BY seat",
        "SELECT * FROM tick_order WHERE household=$1 ORDER BY id,client",
      ].map((sql) => rows(sql, home.id)),
    );
  // OAuth return serves only the public shell, even with a session.
  const shell = await fetch(server.origin + "/");
  const resume = await fetch(server.origin + "/?return=%2Foauth%2Fauthorize", {
    headers: { cookie: ann.cookie },
    redirect: "manual",
  });
  assert.equal(resume.status, shell.status);
  assert.equal(await resume.text(), await shell.text());
  const callback = await fetch(server.origin + "/google-return?error=denied", {
    redirect: "manual",
  });
  assert.equal(callback.headers.get("location"), "/#google=cancel");
  assert.equal(
    (await fetch(server.origin + "/.well-known/oauth-protected-resource/mcp"))
      .status,
    200,
  );
  assert.equal(
    (await fetch(server.origin + "/.well-known/oauth-authorization-server"))
      .status,
    200,
  );
  assert.equal(
    (
      await fetch(
        server.origin +
          "/oauth/authorize?redirect_uri=https://claude.ai/api/mcp/auth_callback",
      )
    ).status,
    400,
  );
  const untrusted = await fetch(server.origin + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(untrusted.status, 401);
  const before = { own: await ownRows(), home: await homeRows() };

  // A case proves something only when Ann herself is shown what it looks for.
  for (const [name, { body, hides }] of Object.entries(cases))
    if (hides) {
      const answer = await ann.post(name.split(" ")[0], body);
      assert.equal(answer.status, 200, name);
      assert(answer.text.includes(hides), name + " shows Ann nothing");
    }

  const files = async (who: typeof ann) => {
    for (const headers of [
      {},
      { range: "bytes=0-3" },
      { "if-none-match": `"${media}"` },
    ]) {
      const answer = await who.get("/media/" + media, headers);
      assert.deepEqual([answer.status, await answer.text()], [404, "{}"]);
    }
    for (const path of [annPhoto, annPhoto + "/small"]) {
      const answer = await who.get("/photo/" + path);
      assert.deepEqual([answer.status, await answer.text()], [404, "{}"]);
    }
    // The same file is a new one for everybody else.
    assert.notEqual(await upload(who), media);
    const file = await who.get("/export?account=" + who.id);
    assert.equal(file.status, 200);
    const text = await file.text();
    assert(!text.includes(ann.mark), who.name + " exports what is not theirs");
    assert.equal(text.includes("in-the-home"), who === ben, who.name);
  };
  assert.equal((await ann.get("/media/" + media)).status, 200);
  assert.equal((await ann.get("/photo/" + annPhoto)).status, 200);
  // Whoever is not in the home first, so that its rows still have to be as they were.
  for (const who of [eve, cem, ben]) {
    const partner = who === ben;
    await files(who);
    for (const [name, one] of Object.entries(cases)) {
      const { status, text } = await who.post(name.split(" ")[0], {
        ...one.body,
        ...((name === "import" || name === "restore") && {
          rev: who === eve ? 0 : 1,
        }),
      });
      const place = `${name} by ${who.name}`;
      const wanted = (partner ? one.partner : one.outsider) ?? 200;
      assert.equal(status, wanted, place);
      assert(!text.includes(ann.mark), place);
      if (partner) {
        if (one.shared) assert(text.includes(one.hides), place);
      } else {
        assert(!text.includes("in-the-home"), place);
        assert(!one.hides || !text.includes(one.hides), place);
      }
      if (name === "import")
        assert.equal(
          JSON.parse(text).added.length,
          sampleJobs.jobs.length,
          place,
        );
    }
    if (!partner) assert.deepEqual(await homeRows(), before.home, who.name);
    // Signed out by the last case, so nothing answers any more.
    for (const [name, { body }] of Object.entries(cases))
      if (!["login", "join", "logout"].includes(name))
        assert.equal((await who.post(name.split(" ")[0], body)).status, 401);
    assert.equal((await who.get("/media/" + media)).status, 404);
    assert.equal((await who.get("/photo/" + annPhoto)).status, 404);
    assert.equal((await who.get("/export?account=" + who.id)).status, 401);
  }
  assert.deepEqual(await ownRows(), before.own);
  // Ann still has the home, with the meal that Ben changed in it.
  const { home: now } = await ann.ok("home", { from });
  assert.deepEqual(
    now!.shared.map((s) => s.id),
    ["of-cem", "of-ben", week + "|g|oats"],
  );
  assert.deepEqual(
    now!.members.map((m) => m.name),
    ["ann"],
  );
});

test("content of one person takes nothing from another", async (t) => {
  const server = await startServer();
  t.after(server.stop);
  const [ann, ben] = [await server.join("ann"), await server.join("ben")];
  const film = (title: string): Rec => ({
    ...{ kind: "content", id: "film", parent: null, archived: false },
    body: emptyContent(title),
  });
  const shoot: Rec = {
    ...{ kind: "session", id: "shoot", parent: "film", archived: false },
    body: {
      ...{ type: "Shoot", day: week, time: "", minutes: null },
      ...{ done: false, note: "" },
    },
  };
  const track = async (who: string, changes: Rec[]) =>
    (await server.call("track", { rev: 0, changes }, who)).status;
  assert.equal(await track(ann, [film("Ann's")]), 200);
  // Ben has no item with this ID, so nothing can be planned for it.
  assert.equal(await track(ben, [shoot]), 400);
  // The same ID is another item for him.
  assert.equal(await track(ben, [film("Ben's"), shoot]), 200);
  const { records } = await server.read(ann);
  assert.deepEqual(records, [film("Ann's")]);
});
