import { test } from "node:test";
import assert from "node:assert/strict";
import {
  routine,
  adjust,
  day,
  defaults,
  templates,
  endTime,
} from "../web/plan.ts";
import { monday, shift } from "../web/week.ts";
import { planFrom, type Rec } from "../web/track.ts";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  sampleChanges,
  sampleGif,
  sampleJobs,
  sampleMp4,
} from "../scripts/sample.ts";
test("regenerating a workday preserves a manual move and a completed log", () => {
  const date = "2026-12-25";
  const first = routine(date, "Normal");
  const moved = { ...first[0], date: "2026-12-26", time: "08:15" };
  const done = {
    ...first[1],
    status: "Done" as const,
    note: "Completed early",
  };
  const regenerated = routine(date, "Minimum", [moved, done]);
  assert.equal(regenerated.length, first.length);
  assert.deepEqual(
    regenerated.filter((i) => i.id === moved.id),
    [moved],
  );
  assert.deepEqual(
    regenerated.filter((i) => i.id === done.id),
    [done],
  );
  assert.deepEqual(routine(date, "Minimum", regenerated), regenerated);
  assert(regenerated.some((i) => i.title === "Study · 20 min"));
  assert(regenerated.some((i) => i.title === "Revision · 5 min"));
});
test("templates keep stable keys, reduced durations and explicit exceptions", () => {
  const date = "2026-12-25";
  const slots = defaults("Work");
  const first = routine(date, "Normal");
  assert(!first.some((i) => i.title.startsWith("Office")));
  assert.equal(endTime(first[1].time, first[1].timing!.minutes), "10:30");
  for (const name of templates) {
    const rows = defaults(name);
    const generated = routine(date, "Normal", [], rows);
    assert.equal(routine(date, "Normal", generated, rows.reverse()), generated);
  }
  const edited = slots.map((s) =>
    s.title === "Study" ? { ...s, title: "Reading", minutes: 45 } : s,
  );
  const reading = routine(date, "Normal", [], edited).find(
    (i) => i.title === "Reading · 45 min",
  )!;
  assert.equal(adjust(reading, "Minimum").title, "Reading · 20 min");
  const optional = adjust(reading, "Recovery");
  assert(optional.timing?.optional);
  assert.deepEqual(adjust(optional, "Normal"), reading);
  const moved = { ...reading, date: "2026-12-27", kind: "custom" as const };
  for (const item of [
    moved,
    { ...reading, status: "Done" as const },
    { ...reading, status: "Skipped" as const },
    { ...reading, kind: "block" as const },
    first[0],
    first[1],
    ...first.filter((i) =>
      ["Sleep", "Family time", "Rehab as prescribed"].includes(i.title),
    ),
  ]) {
    assert.equal(adjust(item, "Minimum"), item);
  }
  assert.equal(routine(date, "Normal", first, edited), first);
});
test("accounts, conflict, mobile interaction and persistence within a session", async () => {
  const origin = "http://127.0.0.1:3101",
    invite = "demo-test-invitation",
    password = "Test-only-passphrase";
  const proc = spawn(process.execPath, ["src/server.ts"], {
    env: { ...process.env, ORIGIN: origin, DEMO: "1", INVITE: invite },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await Promise.race([
      once(proc.stdout, "data"),
      once(proc, "exit").then(() => {
        throw Error("Server stopped");
      }),
    ]);
    const call = (p: string, body = {}, cookie = "") =>
      fetch(origin + "/" + p, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json", cookie },
        body: JSON.stringify(body),
      });
    const join = async (name: string) =>
      (await call("join", { name, password, invite })).headers
        .get("set-cookie")!
        .split(";")[0];
    const a = await join("user1"),
      b = await join("user2");
    const payload = { rev: 0, data: { items: [], modes: {} } };
    const sample = routine("2026-12-25", "Normal")[0];
    const slot = defaults("Work")[0];
    for (const patch of [
      { items: [{ ...sample, status: "Lost" }] },
      { items: [{ ...sample, time: "25:00" }] },
      { items: [{ ...sample, date: "2026-02-30" }] },
      { items: [sample, sample] },
      { modes: { "2026-12-25": "Extreme" } },
      { templates: { Work: [slot, slot] } },
      { templates: { Work: [{ ...slot, minutes: -1 }] } },
    ]) {
      assert.equal(
        (await call("save", { rev: 0, data: { ...payload.data, ...patch } }, a))
          .status,
        400,
      );
    }
    assert.equal((await call("save", payload, a)).status, 200);
    assert.equal((await call("save", payload, a)).status, 409);
    assert.equal((await (await call("read", {}, b)).json()).data, null);
    assert.equal((await call("read")).status, 401);
    const read = async (cookie: string) =>
      (await call("read", {}, cookie)).json();
    const changes = sampleChanges(day());
    assert.equal((await call("track", { rev: 0, changes })).status, 401);
    for (const bad of [
      { rev: 1, changes: [] },
      { rev: "1", changes },
      { rev: 1, changes: [{ ...changes[0], owner: 2 }, { kind: "posting" }] },
    ])
      assert.equal((await call("track", bad, a)).status, 400);
    assert.equal((await call("track", { rev: 1, changes }, a)).status, 200);
    assert.equal((await call("track", { rev: 1, changes }, a)).status, 409);
    const { jobs } = sampleJobs;
    const imported = await (await call("import", { rev: 0, jobs }, b)).json();
    assert.equal(imported.added.length, jobs.length);
    const again = await (await call("import", { rev: 1, jobs }, b)).json();
    assert.deepEqual(again, { rev: 2, added: [] });
    // The same job entered by hand is refused without losing the first one.
    const copy = { ...imported.added[0], id: "by-hand" };
    assert.equal(
      (await call("track", { rev: 2, changes: [copy] }, b)).status,
      422,
    );
    const orphan = { ...changes.find((c) => c.kind === "round")!, id: "x" };
    assert.equal(
      (await call("track", { rev: 2, changes: [orphan] }, b)).status,
      400,
    );
    // A link to a block the account does not own is refused.
    const link = {
      kind: "study",
      id: "link",
      parent: "idempotency",
      archived: false,
      body: { entry: "not-mine" },
    };
    assert.equal(
      (await call("track", { rev: 2, changes: [link] }, a)).status,
      400,
    );
    assert.deepEqual((await read(b)).records, imported.added);
    assert.equal((await read(b)).rev, 2);
    assert.deepEqual((await read(a)).records, changes);
    // Uploads are private to the account, and only their own links are kept.
    const upload = (body: Buffer, cookie = "", headers = {}) =>
      fetch(origin + "/media?name=" + encodeURIComponent("<b>drill.gif"), {
        method: "POST",
        headers: {
          origin,
          "Content-Type": "application/octet-stream",
          cookie,
          ...headers,
        },
        body: new Uint8Array(body),
      });
    const gif = sampleGif(40, 4);
    assert.equal((await upload(gif)).status, 401);
    assert.equal(
      (await upload(gif, a, { origin: "https://x.example" })).status,
      403,
    );
    assert.equal(
      (await upload(gif, a, { "Content-Type": "image/gif" })).status,
      403,
    );
    const large = await upload(Buffer.alloc(5242881), a);
    assert.equal(large.status, 413);
    assert.match((await large.json()).error, /5 MB/);
    for (const bad of [Buffer.from("<svg/>"), sampleGif(1), sampleMp4(16)]) {
      const refused = await upload(bad, a);
      assert.equal(refused.status, 400);
      assert((await refused.json()).error);
    }
    const saved = await (await upload(gif, a)).json();
    assert.deepEqual([saved.name, saved.type], ["<b>drill.gif", "image/gif"]);
    // The same file is kept once per account.
    assert.equal((await (await upload(gif, a)).json()).id, saved.id);
    assert.deepEqual((await read(a)).media, [saved]);
    assert.deepEqual((await read(b)).media, []);
    const media = (cookie: string, headers = {}) =>
      fetch(origin + "/media/" + saved.id, { headers: { cookie, ...headers } });
    const got = await media(a);
    assert.equal(got.headers.get("content-type"), "image/gif");
    assert.equal(got.headers.get("x-content-type-options"), "nosniff");
    assert.match(got.headers.get("cache-control")!, /private/);
    assert(gif.equals(Buffer.from(await got.arrayBuffer())));
    for (const [range, from, to] of [
      ["bytes=0-1", 0, 1],
      ["bytes=10-", 10, gif.length - 1],
      ["bytes=-5", gif.length - 5, gif.length - 1],
    ] as const) {
      const part = await media(a, { range });
      assert.equal(part.status, 206);
      assert.equal(
        part.headers.get("content-range"),
        `bytes ${from}-${to}/${gif.length}`,
      );
      assert(
        gif
          .subarray(from, to + 1)
          .equals(Buffer.from(await part.arrayBuffer())),
      );
    }
    assert.equal((await media(a, { range: "bytes=99999-" })).status, 416);
    const etag = got.headers.get("etag")!;
    assert.equal((await media(a, { "if-none-match": etag })).status, 304);
    assert.equal((await media(b, { "if-none-match": etag })).status, 404);
    assert.equal((await media(b)).status, 404);
    assert.equal((await media("")).status, 404);
    const using = {
      kind: "library",
      id: "drill",
      parent: null,
      archived: false,
      body: {
        title: "Drill",
        instructions: "",
        link: "",
        amount: "",
        minutes: null,
        category: "Rehab",
        demo: "file:" + saved.id,
      },
    };
    assert.equal(
      (await call("track", { rev: 2, changes: [using] }, b)).status,
      400,
    );
    const own = await (await upload(gif, b)).json();
    assert.notEqual(own.id, saved.id);
    using.body.demo = "file:" + own.id;
    assert.equal(
      (await call("track", { rev: 2, changes: [using] }, b)).status,
      200,
    );
    // Blocks and what goes in them are saved together or not at all.
    const together = async (entry: string, cookie: string) => {
      const { rev } = await read(cookie);
      const items = [{ ...sample, id: "own-block" }];
      const steps = [{ ...planned, item: "drill" }];
      const changes = [
        {
          kind: "routine",
          id: "drills",
          parent: null,
          archived: false,
          body: {
            title: "Drills",
            area: "Health",
            objective: "",
            steps: [{ item: "drill", amount: "", minutes: null }],
          },
        },
        {
          kind: "plan",
          id: "drills-plan",
          parent: "drills",
          archived: false,
          body: {
            entry,
            day: sample.date,
            title: "Drills",
            objective: "",
            steps,
          },
        },
      ];
      const r = await call(
        "save",
        { rev, data: { items, modes: {} }, changes },
        cookie,
      );
      return r.status;
    };
    const planned = {
      key: "1",
      title: "Drill",
      amount: "",
      minutes: null,
      instructions: "",
      link: "",
      demo: "",
    };
    assert.equal(await together("someone-elses", b), 400);
    assert(!(await read(b)).data?.items.length);
    assert.equal(await together("own-block", b), 200);
    assert.equal((await read(b)).records.at(-1).id, "drills-plan");
    if (process.env.BROWSER_TEST) {
      const chromium = (await import("@sparticuz/chromium")).default;
      const browser = await (
        await import("@playwright/test")
      ).chromium.launch({
        ...(process.platform === "win32"
          ? { channel: "msedge" }
          : { executablePath: await chromium.executablePath() }),
        args: ["--no-sandbox", "--disable-gpu"],
      });
      try {
        const page = await browser.newPage({
          viewport: { width: 375, height: 800 },
        });
        page.setDefaultTimeout(3500);
        page.on("pageerror", console.error);
        const snapshot = async (name: string) => {
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          if (process.env.UI_EVIDENCE)
            await page.screenshot({
              path: process.env.UI_EVIDENCE + "/" + name + ".png",
              fullPage: name === "desktop",
            });
        };
        await page.goto(origin);
        assert.equal(await page.title(), "Deeksha");
        await page.getByLabel("Username").fill("user1");
        await page.getByLabel(/Password/).fill(password);
        await page.getByText("Sign in").click();
        // Nothing planned, but the recall sent earlier is still due.
        await page
          .getByRole("region", { name: "Next action" })
          .getByRole("button", { name: /recalls? due/ })
          .waitFor();
        assert.equal(
          await page.getByText("No entries for this day.").count(),
          0,
        );
        const theme = () =>
          page.evaluate(
            () => getComputedStyle(document.documentElement).colorScheme,
          );
        assert.equal(await theme(), "dark");
        await page.getByRole("button", { name: "Use light mode" }).click();
        await page.reload();
        await page.getByRole("button", { name: "Use dark mode" }).waitFor();
        assert.equal(await theme(), "light");
        await page.getByRole("button", { name: "Use dark mode" }).click();
        assert.equal(await theme(), "dark");
        await snapshot("empty");
        await page.getByRole("button", { name: "More" }).click();
        await page.getByRole("dialog").getByText("Inbox 0").waitFor();
        await page.keyboard.press("Escape");
        await page.getByText("+ Add workday").click();
        const agenda = page.getByRole("region", { name: "Agenda" });
        await agenda.getByText("Study · 90 min", { exact: true }).waitFor();
        const next = page.getByRole("region", { name: "Next action" });
        await next.getByText("05:30").waitFor();
        await agenda.getByLabel("Toggle Cycling").click();
        await next.getByText("09:00").waitFor();
        await next.getByText("Gym with wife").waitFor();
        await page
          .getByRole("button", { name: "Capture", exact: true })
          .click();
        await page.getByRole("textbox", { name: "Quick capture" }).waitFor();
        await page.keyboard.press("Escape");
        await page.getByLabel("Day mode").selectOption("Minimum");
        await agenda.getByText("Study · 20 min", { exact: true }).waitFor();
        await agenda.getByText("Family time").click();
        await page.getByRole("button", { name: "Edit block" }).click();
        const title = "Late meeting " + "A".repeat(70);
        await page.getByLabel("Title", { exact: true }).fill(title);
        await page.getByLabel("Time", { exact: true }).fill("23:45");
        await page.route("**/save", (route) => route.fulfill({ status: 503 }), {
          times: 1,
        });
        const save = page.getByRole("button", { name: "Save", exact: true });
        await save.click();
        await page
          .getByRole("alert")
          .getByText(/Save failed/)
          .waitFor();
        await snapshot("save-error");
        const errorBox = await page.getByRole("alert").boundingBox();
        const titleLabel = await page
          .getByText("Title", { exact: true })
          .boundingBox();
        assert(
          errorBox &&
            titleLabel &&
            errorBox.y + errorBox.height <= titleLabel.y,
        );
        await save.click();
        await agenda.getByText(title).waitFor();
        await page.reload();
        await agenda.getByText("Study · 20 min", { exact: true }).waitFor();
        await agenda.locator("article").last().getByText(title).waitFor();
        await page.evaluate(() => window.scrollTo(0, 0));
        await snapshot("mobile");
        assert(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        );
        await page.setViewportSize({ width: 1320, height: 900 });
        await snapshot("desktop");
        await page.getByRole("button", { name: "Use light mode" }).click();
        await snapshot("light");
        await page.getByRole("button", { name: "Use dark mode" }).click();
        await page.getByRole("button", { name: "Quick capture" }).click();
        await page
          .getByRole("textbox", { name: "Quick capture" })
          .fill("Film idea");
        await page.route("**/save", (route) => route.fulfill({ status: 409 }), {
          times: 1,
        });
        await page
          .getByRole("button", { name: "Capture", exact: true })
          .click();
        await page
          .getByRole("alert")
          .getByText(/Conflict/)
          .waitFor();
        await page
          .getByRole("button", { name: "Capture", exact: true })
          .click();
        await page.getByRole("button", { name: "Inbox 1" }).click();
        await page.getByText("Film idea").waitFor();
        await page.getByRole("button", { name: "Career" }).click();
        const referral = page.getByRole("button", {
          name: /Northstar, Referral/,
        });
        const direct = page.getByRole("button", { name: /Northstar, Direct/ });
        const drawer = page.getByRole("dialog", {
          name: "Senior Platform Engineer",
        });
        const query = page.getByRole("searchbox");
        const stage = page.getByRole("combobox", { name: "Stage" });
        for (const width of [1320, 375]) {
          await page.setViewportSize({ width, height: 900 });
          await referral.waitFor();
          await snapshot("career-" + width);
          await query.fill("northstar");
          await stage.selectOption("Offer");
          await page.getByText("No matching roles").waitFor();
          await stage.selectOption({ label: "All stages" });
          assert.equal(await page.locator("tbody tr").count(), 2);
          await referral.press("Enter");
          await drawer.getByText(/Rohan Das/).waitFor();
          await snapshot("rounds-" + width);
          await drawer.getByRole("button", { name: /Direct/ }).press("Enter");
          await drawer.getByText("Portfolio review").waitFor();
          assert.equal(
            await drawer.getByText("Technical screening").count(),
            0,
          );
          await page.keyboard.press("Escape");
          await drawer.waitFor({ state: "hidden" });
          assert(
            await referral.evaluate((el) => document.activeElement === el),
          );
          await direct.click();
          await drawer.getByText("Portfolio review").waitFor();
          await drawer.getByRole("button", { name: "Close details" }).click();
          await query.fill("");
        }
        // Learn and Career workflows, each checked again after a reload.
        const open = async (area: string) => {
          await page.reload();
          await agenda.waitFor();
          await page.getByRole("button", { name: "More", exact: true }).click();
          await page
            .getByRole("dialog")
            .getByRole("button", { name: area, exact: true })
            .click();
        };
        const act = (name: string | RegExp) =>
          page.getByRole("button", { name, exact: true });
        await act("Import jobs").click();
        const importer = page.getByRole("dialog", { name: "Import jobs" });
        const paste = importer.getByLabel("Or paste JSON");
        await paste.fill("{");
        await importer.getByText("This is not valid JSON.").waitFor();
        await paste.fill(JSON.stringify(sampleJobs));
        await importer.getByRole("button", { name: "Import 2 new" }).click();
        await importer.getByText("2 jobs added.").waitFor();
        await paste.fill(" " + JSON.stringify(sampleJobs));
        assert.equal(await importer.getByText("Already saved").count(), 2);
        assert(
          await importer
            .getByRole("button", { name: "No new jobs" })
            .isDisabled(),
        );
        await snapshot("import");
        await page.keyboard.press("Escape");
        await page
          .getByRole("button", { name: /Keystone, not applied/ })
          .click();
        const keystone = page.getByRole("dialog", {
          name: "Senior Platform Engineer",
        });
        await act("+ New application").click();
        await keystone.getByLabel("CV version").fill("Platform v4");
        await page.route("**/track", (route) => route.fulfill({ status: 409 }));
        await act("Save").click();
        await keystone.getByText(/Conflict/).waitFor();
        // Removed only now. Dropping it while the app reloads loses that request.
        await page.unroute("**/track");
        await snapshot("application-form");
        await act("Save").click();
        await keystone.getByText("Platform v4").waitFor();
        assert(
          await keystone.evaluate((el) => el.contains(document.activeElement)),
        );
        await act("+ Add round").click();
        await keystone
          .getByLabel("Round", { exact: true })
          .fill("Coding round");
        await keystone.getByLabel("Date", { exact: true }).fill("2035-07-01");
        await keystone.getByLabel("Time", { exact: true }).fill("09:00");
        await keystone.getByLabel("Time zone").fill("Mars/Base");
        await act("Save").click();
        await keystone.getByText(/Enter a time zone/).waitFor();
        await keystone.getByLabel("Time zone").fill("America/New_York");
        await keystone.getByLabel("Date", { exact: true }).fill("2035-03-11");
        await keystone.getByLabel("Time", { exact: true }).fill("02:30");
        await act("Save").click();
        await keystone.getByText(/02:30 does not exist/).waitFor();
        await keystone.getByLabel("Date", { exact: true }).fill("2035-11-04");
        await keystone.getByLabel("Time", { exact: true }).fill("01:30");
        await act("Save").click();
        await keystone.getByText(/01:30 happens twice/).waitFor();
        await keystone
          .getByLabel("Which 01:30?")
          .selectOption({ label: "Second, 12:00 IST" });
        await snapshot("repeated-time");
        await act("Save").click();
        await keystone.getByText(/second 01:30.*12:00 IST/).waitFor();
        await act("Edit round: Coding round").click();
        assert.equal(
          await keystone.getByLabel("Which 01:30?").inputValue(),
          "Second",
        );
        await keystone.getByLabel("Date", { exact: true }).fill("2035-07-01");
        await keystone.getByLabel("Time", { exact: true }).fill("09:00");
        await keystone.getByLabel("Mistakes").fill("Missed the empty input");
        await snapshot("round-form");
        await act("Save").click();
        await keystone.getByText(/18:30 IST/).waitFor();
        const download = page.waitForEvent("download");
        await act("Calendar file").click();
        assert.equal(
          (await download).suggestedFilename(),
          "interview-2035-07-01.ics",
        );
        await act("Review this mistake").click();
        assert.equal(
          await keystone.getByLabel("Mistakes").inputValue(),
          "Missed the empty input",
        );
        await keystone.getByLabel("Term or topic").fill("Empty input");
        await act("Save").click();
        await keystone.getByText("In Learn as “Empty input”").waitFor();
        await act("+ Add stage").click();
        await keystone
          .getByRole("combobox", { name: "Stage" })
          .selectOption("Interviewing");
        await act("Save").click();
        await act("Edit stage: Interviewing").waitFor();
        await act("Archive round: Coding round").click();
        await keystone.getByText("Archived (1)").click();
        await act("Restore Coding round").click();
        await act("Edit round: Coding round").waitFor();
        await snapshot("application");
        await open("Career");
        await page.getByRole("button", { name: /Keystone, Direct/ }).click();
        await keystone.getByText("Coding round").waitFor();
        await page.keyboard.press("Escape");
        await act("Compare offers").click();
        const offers = page.getByRole("dialog", { name: "Compare offers" });
        await offers.getByText("₹56,00,000 + unknown").waitFor();
        assert.equal(await offers.getByText("Not given").count(), 2);
        await snapshot("offers");
        await page.keyboard.press("Escape");
        // A second offer from the same company keeps its own label.
        await page.getByRole("button", { name: /Forma Labs, Direct/ }).click();
        await act("+ New application").click();
        const forma = page.getByRole("dialog", {
          name: "Staff Backend Engineer",
        });
        await forma.getByLabel("Channel").selectOption("Recruiter");
        await forma.locator("summary").click();
        await forma.getByLabel("Base per year").fill("5100000");
        await act("Save").click();
        await act("Edit application").waitFor();
        await page.keyboard.press("Escape");
        await act("Compare offers").click();
        for (const name of [
          /Forma Labs, Staff Backend Engineer.*Application 1 of 2 · Direct/,
          /Forma Labs, Staff Backend Engineer.*Application 2 of 2 · Recruiter/,
        ])
          assert.equal(await offers.getByRole("region", { name }).count(), 1);
        await snapshot("same-company");
        await page.keyboard.press("Escape");

        await open("Learn");
        await act("What lets a server recognise a repeated request?").click();
        const recall = page.getByRole("dialog", { name: "Recall" });
        assert.equal(await recall.getByText("Idempotency key").count(), 0);
        await snapshot("recall");
        await recall.getByRole("button", { name: "Show answer" }).click();
        await recall.getByText("Idempotency key").waitFor();
        await act("Missed, retry tomorrow").click();
        const topic = page.getByRole("dialog", { name: "Idempotency key" });
        await topic.getByText("Missed · Cue to term").waitFor();
        await act("Log attempt").click();
        await topic.getByLabel("Minutes spent").fill("25");
        await topic.getByLabel("Result").selectOption("Not solved");
        await topic.getByLabel("Help").selectOption("With help");
        await act("Save").click();
        await topic.getByText("Not solved with help · 25 min").waitFor();
        await topic.getByText("25 logged · 30 planned").waitFor();
        await snapshot("topic");
        await open("Learn");
        await page.getByText("Nothing due today.").waitFor();
        await act(/^Empty input/).waitFor();
        await act("+ New topic").click();
        const added = page.getByRole("dialog", { name: "New topic" });
        await added.getByLabel("Subject").fill("DSA");
        await added.getByLabel("Term or topic").fill("Binary search");
        await added
          .getByLabel("Problem link")
          .fill("https://problems.example/1");
        await snapshot("topic-form");
        await act("Save").click();
        await act(/^Binary search/).click();
        await act("Archive topic").click();
        await act("Restore topic").waitFor();
        await page.keyboard.press("Escape");
        assert.equal(await act(/^Binary search/).count(), 0);
        await page.getByLabel("Subject").selectOption("Archived topics");
        await act(/^Binary search/).waitFor();
        await snapshot("learn");
        await open("Career");
        await page.getByRole("button", { name: "Career entries" }).click();
        await page.getByText("+ New entry").waitFor();
        await page.getByRole("button", { name: "More" }).click();
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Health" })
          .click();
        const trend = page.getByRole("region", { name: "Cycling distance" });
        // Nothing recorded yet is not zero.
        await trend.getByText("nothing recorded").waitFor();
        assert.equal(await trend.getByText(/0 km/).count(), 0);
        await page.getByRole("button", { name: "Rides", exact: true }).click();
        const drawerForm = page.getByRole("dialog");
        const logRide = async (km: string) => {
          await page.getByRole("button", { name: "Log ride" }).click();
          await drawerForm.getByLabel("Distance (km)").fill(km);
          await drawerForm
            .getByRole("button", { name: "Save", exact: true })
            .click();
        };
        await logRide("");
        await drawerForm.getByRole("alert").waitFor();
        await drawerForm.getByLabel("Distance (km)").fill("0");
        await drawerForm
          .getByRole("button", { name: "Save", exact: true })
          .click();
        await drawerForm.waitFor({ state: "hidden" });
        await page
          .getByRole("button", { name: "Overview", exact: true })
          .click();
        await trend.locator("li").getByText("0 km", { exact: true }).waitFor();
        await trend.getByText("Not logged", { exact: true }).first().waitFor();
        await snapshot("health-mobile");
        assert.equal(
          await trend.getByText("Not logged", { exact: true }).count(),
          6,
        );
        await page.getByRole("button", { name: "Food", exact: true }).click();
        const addMeal = page.getByRole("button", { name: "Log food" });
        await addMeal.click();
        const meal = page.getByRole("dialog", { name: "Food" });
        await meal.getByLabel("Name").fill("Oat milk");
        await meal.getByLabel("Quantity").fill("0");
        await meal.getByRole("combobox", { name: "Unit" }).selectOption("ml");
        const saveMeal = meal.getByRole("button", {
          name: "Save",
          exact: true,
        });
        await saveMeal.click();
        assert.equal(await meal.locator("input:invalid").count(), 1);
        await meal.getByLabel("Quantity").fill("125.5");
        await saveMeal.hover();
        const contrast = await saveMeal.evaluate((el) => {
          function luminance(rgb: string) {
            const [r, g, b] = rgb
              .match(/\d+/g)!
              .map((n) => Number(n) / 255)
              .map((c) =>
                c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
              );
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          }
          const style = getComputedStyle(el);
          const a = luminance(style.color),
            b = luminance(style.backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
        assert(contrast >= 4.5, "Hovered meal action must remain readable");
        await snapshot("health-form");
        await saveMeal.click();
        const portion = page.getByText(/125.5 ml · calories unknown/);
        await portion.waitFor();
        assert(
          await portion.evaluate(
            (el) =>
              el.getBoundingClientRect().right <= innerWidth &&
              el.scrollWidth <= el.clientWidth,
          ),
        );
        assert(await addMeal.evaluate((el) => document.activeElement === el));
        await page.setViewportSize({ width: 1320, height: 900 });
        await snapshot("health-desktop");
        await page.getByRole("button", { name: "Health entries" }).click();
        await page.getByText("+ New entry").waitFor();
        await page.getByRole("button", { name: "Health overview" }).click();
        const foodToday = page.getByRole("region", { name: "Food today" });
        await foodToday.waitFor();

        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        const navigate = async (name: string) => {
          // A page that is still loading shows no buttons yet.
          await button("More").waitFor();
          if (!(await button(name).isVisible())) await button("More").click();
          await button(name).click();
        };
        for (const width of [375, 768, 1320]) {
          await page.setViewportSize({ width, height: 900 });
          for (const screen of ["Today", "Career", "Learn", "Health"]) {
            await navigate(screen);
            if (screen === "Today") await agenda.getByText(title).waitFor();
            if (screen === "Career") await referral.waitFor();
            if (screen === "Learn") await button("+ New topic").waitFor();
            if (screen === "Health") await foodToday.waitFor();
            const active = page.locator("nav:visible [aria-current]");
            const inMenu =
              screen === "Learn" || (width <= 850 && screen !== "Today");
            assert.equal(
              (await active.innerText()).replace("⌄", "").trim(),
              inMenu ? "More" : screen,
            );
            await page.mouse.move(0, 0);
            await page.evaluate(() => window.scrollTo(0, 0));
            await snapshot(screen + "-" + width);
            const smallTargets = await page
              .locator("button, input, select, summary")
              .evaluateAll((elements) =>
                elements
                  .filter((el) => {
                    const { width, height } = el.getBoundingClientRect();
                    return (
                      width > 0 && height > 0 && (width < 44 || height < 44)
                    );
                  })
                  .map((el) => el.getAttribute("aria-label") || el.textContent),
              );
            assert.deepEqual(smallTargets, [], screen + " at " + width);
          }
        }
        await navigate("Progress");
        await button("+ Daily check-in").click();
        const progressDrawer = page.getByRole("dialog");
        await progressDrawer.getByLabel("Weight (kg)").fill("78.4");
        await progressDrawer
          .getByRole("button", { name: "Save", exact: true })
          .click();
        await progressDrawer.waitFor({ state: "hidden" });
        await button("+ Set progress goal").click();
        await progressDrawer.getByLabel("Starting value").fill("85");
        await progressDrawer.getByLabel("Target", { exact: true }).fill("75");
        await progressDrawer
          .getByRole("button", { name: "Save", exact: true })
          .click();
        await page.getByText("66% of goal").waitFor();
        await button("Review").click();
        await button("+ Add reflection").click();
        await progressDrawer
          .getByLabel("What would you like")
          .fill("Early study worked well.");
        await progressDrawer
          .getByRole("button", { name: "Save", exact: true })
          .click();
        await progressDrawer.waitFor({ state: "hidden" });
        await page.reload();
        await navigate("Progress");
        await button("Review").click();
        await page.getByText("Early study worked well.").waitFor();
        for (const width of [375, 850, 900, 1320]) {
          await page.setViewportSize({ width, height: 900 });
          for (const name of ["Goals", "Patterns", "Review", "Overview"]) {
            await button(name).click();
            await snapshot("progress-" + name + "-" + width);
          }
        }
        await page.setViewportSize({ width: 375, height: 820 });
        await page.locator("button.pg-row").first().click();
        await button("4W").click();
        await button("View records ↗").click();
        await progressDrawer
          .getByText(/78.4 kg/)
          .first()
          .waitFor();
        await button("Close details").click();
        await page.setViewportSize({ width: 1320, height: 900 });
        await navigate("Planner");
        await button("Edit template").click();
        const template = page.getByRole("dialog", { name: "Work template" });
        await template
          .getByLabel("Routine", { exact: true })
          .first()
          .fill("Morning ride");
        await button("Save template").click();
        await template.waitFor({ state: "hidden" });
        await page.reload();
        await navigate("Planner");
        await page.getByText(/Morning ride · Gym/).waitFor();
        const dayInput = page.getByLabel("Day", { exact: true });
        await dayInput.fill("2035-03-12");
        await button("Apply template").click();
        await page.getByText("Morning ride", { exact: true }).click();
        await button("Edit block").click();
        await page.getByLabel("Date", { exact: true }).fill("2035-03-13");
        await save.click();
        await button("Apply template").waitFor();
        assert(await button("Apply template").isDisabled());
        await button("+ Office block").click();
        assert.equal(
          await page.getByLabel("Time", { exact: true }).inputValue(),
          "10:30",
        );
        await page.getByLabel("Duration (minutes)").fill("360");
        await save.click();
        await page.getByText("Office", { exact: true }).waitFor();
        await page.reload();
        await navigate("Planner");
        const ride = page
          .getByRole("article")
          .filter({ hasText: "Morning ride" });
        await ride.getByText(/2035-03-13/).waitFor();
        assert.equal(await ride.count(), 1);
        await dayInput.fill("2035-03-12");
        assert(await button("Apply template").isDisabled());
        await page.setViewportSize({ width: 375, height: 900 });
        await snapshot("planner");
        await button("Edit template").click();
        await snapshot("template");
        await page.keyboard.press("Escape");
        await dayInput.fill("2035-03-15");
        await page.getByLabel("Day mode").selectOption("Minimum");
        await page.getByText("Saved", { exact: true }).waitFor();
        await dayInput.fill("2035-03-12");
        await page.getByLabel("Repeat for 7 days").check();
        await button("Apply template").click();
        await page
          .getByRole("article")
          .filter({ hasText: "2035-03-15" })
          .getByText("Study · 20 min")
          .waitFor();
        await page
          .getByRole("article")
          .filter({ hasText: "2035-03-16" })
          .getByText("Study · 90 min")
          .waitFor();
        assert(await button("Apply template").isDisabled());
        // Agenda details: one plan, seen and logged from Today and Planner.
        await button("Routines").click();
        const routines = page.getByRole("dialog", { name: "Routines" });
        await button("+ New routine").click();
        await routines.getByLabel("Routine name").fill("Upper body");
        await routines.getByLabel("Objective").fill("Keep sets controlled");
        const steps = routines.getByLabel("Step", { exact: true });
        await steps.fill("Warm up");
        // A name that says nothing about an exercise needs an answer.
        const category = routines.getByLabel("Category");
        assert.equal(await category.inputValue(), "");
        await category.selectOption("Not an exercise");
        await routines.getByLabel("Minutes").fill("10");
        await button("+ Add step").click();
        await steps.nth(1).fill("Seated row");
        assert.equal(await category.nth(1).inputValue(), "Gym");
        await routines.getByText("Suggested match").waitFor();
        await button("Use animation: Seated or cable row").click();
        await routines.getByText("Selected").waitFor();
        await routines.getByLabel("Quantity").nth(1).fill("3 × 10");
        await snapshot("routine-form");
        await button("Save").click();
        await button("Edit item: Seated row").click();
        await routines.getByLabel("Instructions").fill("Pause at the top");
        await button("Save").click();
        await button("Edit item: Seated row").waitFor();
        await snapshot("routines");
        await page.keyboard.press("Escape");
        await navigate("Today");
        const gymRow = agenda
          .getByRole("article")
          .filter({ hasText: "Gym with wife" });
        const openGym = gymRow.getByRole("button", { name: /^Gym with wife/ });
        await openGym.click();
        const gym = page.getByRole("dialog", { name: "Gym with wife" });
        await gym.getByLabel("Routine").selectOption("Upper body");
        await button("Attach routine").click();
        await gym.getByText("Keep sets controlled").waitFor();
        await button("Step done: Warm up").click();
        await gym.getByText(/1 of 2 steps/).waitFor();
        await button("Log step: Seated row").click();
        await gym.getByLabel(/^Actual/).fill("2 of 3 sets");
        await page.route(
          "**/track",
          (route) => route.fulfill({ status: 503 }),
          {
            times: 1,
          },
        );
        await button("Save").click();
        await gym.getByText(/Save failed/).waitFor();
        await button("Save").click();
        await gym.getByText("Partly done · 2 of 3 sets").waitFor();
        // A small loop follows the exercise title. Other steps have none.
        const icon = gym.locator("li svg");
        const rowStep = gym
          .getByRole("listitem")
          .filter({ hasText: "Seated row" });
        const motion = () =>
          icon.evaluate(
            (el) =>
              el.getAnimations({ subtree: true }).filter((a) => {
                const { iterations } = a.effect!.getTiming();
                return a.playState === "running" && iterations === Infinity;
              }).length,
          );
        assert.equal(await icon.count(), 1);
        const heading = (await rowStep.locator("b").boundingBox())!;
        const drawn = (await rowStep.locator("svg").boundingBox())!;
        const plain = (await gym
          .getByRole("listitem")
          .filter({ hasText: "Warm up" })
          .locator("b")
          .boundingBox())!;
        assert(drawn.x > heading.x && drawn.x + drawn.width < 375);
        assert(Math.abs(heading.height - plain.height) <= 1);
        await page.emulateMedia({ reducedMotion: "no-preference" });
        assert((await motion()) > 0);
        await page.emulateMedia({ reducedMotion: "reduce" });
        assert.equal(await motion(), 0);
        await page.emulateMedia({ reducedMotion: null });
        await snapshot("block");
        await page.keyboard.press("Escape");
        assert(await openGym.evaluate((el) => document.activeElement === el));
        await gymRow.getByText(/1 of 2 steps, 1 partly done/).waitFor();
        await snapshot("today-progress");
        // Change the source, then move the block. The dated copy stays.
        await page.reload();
        await navigate("Planner");
        await button("Routines").click();
        await button("Edit item: Seated row").click();
        await routines.getByLabel("Instructions").fill("Rewritten later");
        await button("Save").click();
        await button("Archive routine: Upper body").click();
        await routines.getByText("Archived (1)").waitFor();
        await page.keyboard.press("Escape");
        const planned = page
          .getByRole("article")
          .filter({ hasText: "1 of 2 steps, 1 partly done" });
        await planned.getByRole("button", { name: /^Gym with wife/ }).click();
        await button("Edit block").click();
        await page.getByLabel("Date", { exact: true }).fill("2035-04-02");
        await save.click();
        await page.reload();
        await navigate("Planner");
        await planned.getByText(/2035-04-02/).waitFor();
        await planned.getByRole("button", { name: /^Gym with wife/ }).click();
        await gym.getByText("Pause at the top").waitFor();
        assert.equal(await icon.count(), 1);
        await gym.getByText("Partly done · 2 of 3 sets").waitFor();
        assert.equal(await gym.getByText("Rewritten later").count(), 0);
        await page.keyboard.press("Escape");
        // Demonstrations: suggested by name, and used only once confirmed.
        const demos = routines.getByRole("group", { name: "Demonstration" });
        const choose = async (at: number, query: string, name: RegExp) => {
          const demo = demos.nth(at);
          await demo.getByRole("button", { name: /^(Change|Choose)$/ }).click();
          await demo.getByLabel("Search demonstrations").fill(query);
          await demo
            .getByRole("listitem")
            .getByRole("button", { name })
            .click();
          await demo.getByRole("button", { name: "Done" }).click();
        };
        const file = (buffer: Buffer, name = "drill.gif") => ({
          name,
          mimeType: "image/gif",
          buffer,
        });
        const loops = (inside: ReturnType<typeof page.getByRole>) =>
          inside
            .locator("li [data-demo]")
            .evaluateAll((all) =>
              all.map((el) => el.getAttribute("data-demo")),
            );
        // Gym: an alias, a changed mind, then no animation at all.
        await button("Routines").click();
        await button("+ New item").click();
        const name = routines.getByLabel("Name", { exact: true });
        await name.fill("RDL");
        await demos.getByText("Deadlift or hip hinge").waitFor();
        await demos.getByText("Suggested match").waitFor();
        assert.equal(await category.inputValue(), "Gym");
        const bar = await button("Use animation & save").boundingBox();
        assert(bar!.height < 60 && bar!.width > 150);
        await snapshot("demo-suggested");
        await button("Pause").click();
        await button("Replay").click();
        await choose(0, "lunge", /^Lunge/);
        await button("Use animation & save").waitFor();
        await button("Change").click();
        await snapshot("demo-change");
        await button("Clear selection").click();
        await button("Done").click();
        await button("Save").waitFor();
        await choose(0, "hinge", /^Deadlift/);
        // A refused form does not carry the choice over to the next button.
        await name.fill("");
        await button("Save without animation").click();
        await name.fill("RDL");
        await choose(0, "squat", /^Squat/);
        await button("Use animation & save").click();
        await button("Edit item: RDL").click();
        await demos.getByText("Squat", { exact: true }).waitFor();
        await button("Change").click();
        assert(!(await demos.getByLabel("Demonstration file").isVisible()));
        await button("Done").click();
        await choose(0, "hinge", /^Deadlift/);
        await button("Save without animation").click();
        await button("Edit item: RDL").click();
        await demos.getByText("None", { exact: true }).waitFor();
        await button("Cancel").click();
        // Gym: a custom exercise with nothing to suggest and its own file.
        await button("+ New item").click();
        await name.fill("Sled shove");
        await category.selectOption("Gym exercise");
        await demos.getByText("No match for this name").waitFor();
        const picker = demos.getByLabel("Demonstration file");
        await picker.setInputFiles(file(Buffer.from("not a picture")));
        await demos
          .getByRole("alert")
          .getByText(/Choose a GIF/)
          .waitFor();
        await picker.setInputFiles(file(Buffer.alloc(5242881)));
        await demos.getByRole("alert").getByText(/5 MB/).waitFor();
        await picker.setInputFiles(file(sampleGif(), "sled.gif"));
        await demos.locator(".demoNow").getByText("sled.gif").waitFor();
        await page.emulateMedia({ reducedMotion: "no-preference" });
        const moving = demos.locator(".demoStage img");
        await moving.waitFor();
        assert(
          await moving.evaluate((el: HTMLImageElement) =>
            el.decode().then(() => el.naturalWidth === 1),
          ),
        );
        // Without motion an upload is one still frame.
        await page.emulateMedia({ reducedMotion: "reduce" });
        await demos.locator(".demoStage canvas").waitFor();
        assert.equal(await moving.count(), 0);
        assert.equal(await button("Pause").count(), 0);
        await page.emulateMedia({ reducedMotion: null });
        await snapshot("demo-upload");
        await button("Use animation & save").click();
        await button("Edit item: Sled shove").waitFor();
        // Rehab: confirmed, left unconfirmed, custom choice, custom file and a
        // step that is not an exercise.
        await button("+ New routine").click();
        await routines.getByLabel("Routine name").fill("Knee rehab");
        const rehabSteps = [
          "Glute bridge",
          "Bird dogs",
          "Flamingo drill",
          "Towel scrunch",
          "Notes",
        ];
        for (const [i, title] of rehabSteps.entries()) {
          if (i) await button("+ Add step").click();
          await steps.nth(i).fill(title);
        }
        await button("Use animation: Glute bridge").click();
        await category.nth(2).selectOption("Rehab exercise");
        await choose(2, "balance", /^Single-leg balance/);
        await category.nth(3).selectOption("Rehab exercise");
        await demos
          .nth(3)
          .getByLabel("Demonstration file")
          .setInputFiles(file(sampleGif(3), "towel.gif"));
        await demos.nth(3).getByText("towel.gif").first().waitFor();
        await category.nth(4).selectOption("Not an exercise");
        await snapshot("demo-routine");
        await button("Save").click();
        await button("Edit item: Bird dogs").waitFor();
        await page.keyboard.press("Escape");
        await navigate("Today");
        await dayInput.fill(day());
        const openRehab = agenda.getByRole("button", { name: /^Rehab/ });
        const rehab = page.getByRole("dialog", { name: /^Rehab/ });
        await openRehab.click();
        await rehab.getByLabel("Routine").selectOption("Knee rehab");
        await button("Attach routine").click();
        await rehab.getByText("Flamingo drill").waitFor();
        const planned1 = await loops(rehab);
        assert.deepEqual(planned1.slice(0, 2), ["move:bridge", "move:balance"]);
        assert.match(planned1[2]!, /^file:/);
        assert.equal(planned1.length, 3);
        await rehab.locator("li img").waitFor();
        await snapshot("rehab");
        // The animation sits beside the title and opens a search when tapped.
        const lookUp = rehab.getByRole("link", {
          name: "Search YouTube: Flamingo drill",
        });
        const beside = await lookUp.boundingBox();
        const titled = await rehab.getByText("Flamingo drill").boundingBox();
        assert(Math.abs(beside!.y - titled!.y) < 24);
        assert(beside!.x > titled!.x && beside!.width >= 44);
        const asked: string[] = [];
        await page.context().route("https://www.youtube.com/**", (route) => {
          asked.push(route.request().url());
          return route.fulfill({ body: "Search" });
        });
        const [tab] = await Promise.all([
          page.waitForEvent("popup"),
          lookUp.click(),
        ]);
        await tab.waitForLoadState();
        assert.deepEqual(asked, [
          "https://www.youtube.com/results?search_query=Flamingo%20drill%20exercise",
        ]);
        await tab.close();
        // One control pauses all of them. Off screen they stop by themselves.
        await page.emulateMedia({ reducedMotion: "no-preference" });
        const figure = lookUp.locator("svg");
        const playing = () =>
          figure.evaluate(
            (el) =>
              getComputedStyle(el.querySelector(".joint")!).animationPlayState,
          );
        const settles = async (state: string) => {
          for (let i = 0; i < 30 && (await playing()) !== state; i++)
            await page.waitForTimeout(50);
          assert.equal(await playing(), state);
        };
        await lookUp.scrollIntoViewIfNeeded();
        await settles("running");
        await button("Pause animations").click();
        await settles("paused");
        await rehab.locator("li canvas").waitFor();
        await button("Play animations").click();
        await settles("running");
        const view = page.viewportSize()!;
        await page.setViewportSize({ width: view.width, height: 320 });
        await rehab.getByText("Change plan or links").scrollIntoViewIfNeeded();
        await settles("paused");
        await page.setViewportSize(view);
        await lookUp.scrollIntoViewIfNeeded();
        await settles("running");
        await page.emulateMedia({ reducedMotion: "reduce" });
        await button("Pause animations").waitFor({ state: "detached" });
        await page.emulateMedia({ reducedMotion: null });
        await page.keyboard.press("Escape");
        // Rename one, change another and confirm the one left open. The plan
        // already saved keeps what it had. A new one gets the new choices.
        await navigate("Planner");
        await button("Routines").click();
        await button("Edit item: Glute bridge").click();
        await name.fill("Evening lift");
        await button("Save").click();
        await button("Edit item: Flamingo drill").click();
        await choose(0, "wall", /^Wall sit/);
        await button("Use animation & save").click();
        await button("Edit item: Bird dogs").click();
        await demos.getByText("Suggested match").waitFor();
        await button("Use animation & save").click();
        await button("Edit item: Evening lift").waitFor();
        await page.keyboard.press("Escape");
        await page.reload();
        await navigate("Planner");
        await page
          .getByRole("article")
          .filter({ hasText: "0 of 5 steps" })
          .getByRole("button", { name: /^Rehab/ })
          .click();
        await rehab.getByText("Glute bridge").waitFor();
        assert.deepEqual(await loops(rehab), planned1);
        await rehab.getByText("Change plan or links").click();
        await rehab.getByLabel("Routine").selectOption("Knee rehab");
        await button("Replace plan").click();
        await rehab
          .getByRole("listitem")
          .filter({ hasText: "Evening lift" })
          .waitFor();
        assert.deepEqual(await loops(rehab), [
          "move:bridge",
          "move:birdDog",
          "move:wallSit",
          planned1[2],
        ]);
        await page.keyboard.press("Escape");
        // Interviews show on their day and open their own preparation.
        await dayInput.fill(day(1));
        await navigate("Today");
        const interview = agenda.getByRole("button", {
          name: /^System design · Northstar/,
        });
        await interview.click();
        const prep = page.getByRole("dialog", { name: "Interview" });
        await prep.getByText(/queue that handles duplicate/).waitFor();
        await prep.getByText(/14:30 IST · 60 min/).waitFor();
        await snapshot("prep");
        await page.keyboard.press("Escape");
        assert.equal(await agenda.getByText(/recalls? due/).count(), 0);
        // A linked preparation block keeps the interview, also once it moves.
        const reschedule = async (from: string, to: string) => {
          await navigate("Career");
          await referral.click();
          await button("Edit round: System design").click();
          await page.getByLabel("Date", { exact: true }).fill(to);
          await button("Save").click();
          await button("Edit round: System design").waitFor();
          await page.keyboard.press("Escape");
          await navigate("Today");
          await dayInput.fill(from);
          await agenda.getByText("Prepare design").waitFor();
          assert.equal(await interview.count(), from === to ? 1 : 0);
          await dayInput.fill(to);
          await interview.waitFor();
        };
        await button("+ New entry").click();
        await page.getByLabel("Title").fill("Prepare design");
        await page.getByLabel("Date", { exact: true }).fill(day(1));
        await save.click();
        await agenda.getByRole("button", { name: /^Prepare design/ }).click();
        const block = page.getByRole("dialog", { name: "Prepare design" });
        await block
          .getByLabel("Topic or interview")
          .selectOption("prep/northstar-design");
        await button("Link").click();
        await block.getByText(/queue that handles duplicate/).waitFor();
        await page.keyboard.press("Escape");
        await interview.waitFor();
        await reschedule(day(1), day(2));
        await reschedule(day(1), day(1));
        // A cancelled round leaves the agenda and offers no way to join.
        const outcome = async (value: string) => {
          await navigate("Career");
          await referral.click();
          await button("Edit round: System design").click();
          await page.getByLabel("Outcome").selectOption(value);
          await button("Save").click();
          await button("Edit round: System design").waitFor();
          await page.keyboard.press("Escape");
          await navigate("Today");
        };
        const openBlock = agenda.getByRole("button", {
          name: /^Prepare design/,
        });
        const join = block.getByText("Join interview");
        await openBlock.click();
        await join.waitFor();
        await page.keyboard.press("Escape");
        await outcome("Cancelled");
        assert.equal(await interview.count(), 0);
        await openBlock.click();
        await block.getByText("Cancelled", { exact: true }).waitFor();
        assert.equal(await join.count(), 0);
        await page.keyboard.press("Escape");
        await outcome("Scheduled");
        await interview.waitFor();
        // Outstanding recalls are part of finishing the day.
        await dayInput.fill(day());
        const nextUp = page.getByRole("region", { name: "Next action" });
        await page.route("**/read", async (route) => {
          const response = await route.fetch();
          const body = await response.json();
          for (const i of body.data.items)
            if (i.date === day()) i.status = "Done";
          for (const r of body.records) {
            if (r.kind === "topic") r.body.learned = day(-1);
            if (r.kind === "log") r.archived = true;
            // Saved before clock changes were checked.
            if (r.id === "northstar-design")
              Object.assign(r.body, {
                day: "2026-03-08",
                time: "02:30",
                zone: "America/New_York",
              });
          }
          await route.fulfill({ response, json: body });
        });
        await page.reload();
        await nextUp.getByRole("button", { name: /recalls? due/ }).waitFor();
        await agenda.getByText(/complete · \d recalls? left/).waitFor();
        assert.equal(await page.getByText("Minimum plan complete").count(), 0);
        await snapshot("recalls-left");
        await nextUp.getByRole("button", { name: /recalls? due/ }).click();
        await page.getByRole("dialog", { name: "Recalls due" }).waitFor();
        await page.keyboard.press("Escape");
        await navigate("Career");
        await button("Check time: System design · Northstar").click();
        await page.getByText(/02:30 does not exist/).waitFor();
        assert.equal(await button("Calendar file").count(), 0);
        await snapshot("old-time");
        await button("Edit round: System design").click();
        await button("Cancel").click();
        await page.keyboard.press("Escape");
        await navigate("Today");
        await dayInput.fill("2026-03-08");
        await agenda
          .getByRole("button", { name: /^Check time: System design/ })
          .click();
        await prep.getByText(/02:30 does not exist/).waitFor();
        await page.keyboard.press("Escape");
        await page.unroute("**/read");
        await page.reload();
        await dayInput.fill(day());
        // A study block opens its topic, and recall works in place.
        await agenda.getByRole("button", { name: /^Study/ }).click();
        const study = page.getByRole("dialog", { name: /^Study/ });
        await study
          .getByLabel("Topic or interview")
          .selectOption("Two pointers");
        await button("Link").click();
        await study
          .getByRole("region", { name: "Topic: Two pointers" })
          .waitFor();
        await study.getByRole("region", { name: "Recalls due" }).waitFor();
        await snapshot("study");
        await button("Start recall: Two pointers").click();
        await recall.getByText(/finds a pair in a sorted array/).waitFor();
        await button("Show answer").click();
        await button("Got it").click();
        await study
          .getByRole("region", { name: "Topic: Two pointers" })
          .waitFor();
        await button("Remove link: Two pointers").click();
        await study
          .getByRole("region", { name: "Topic: Two pointers" })
          .waitFor({ state: "hidden" });
        await page.keyboard.press("Escape");
        // Another device saves while a form is open here. The draft stays, the
        // other change arrives, and saving again keeps both.
        const elsewhere = async (change: (items: any[]) => any) => {
          const { rev, data } = await read(a);
          const items = [change(data.items)];
          const r = await call("save", { rev, data: { items, modes: {} } }, a);
          assert.equal(r.status, 200);
        };
        const other = { ...sample, id: "other", title: "From the phone" };
        const note = page.getByLabel("Notes");
        const conflict = page.getByRole("alert").getByText(/^Conflict/);
        const editGym = async () => {
          await agenda.getByRole("button", { name: /^Gym/ }).click();
          await button("Edit block").click();
        };
        await editGym();
        await note.fill("Bring the belt");
        await elsewhere(() => ({ ...other, date: day() }));
        await save.click();
        await conflict.getByText(/Something else changed/).waitFor();
        assert.equal(await note.inputValue(), "Bring the belt");
        await save.click();
        await agenda.getByText("From the phone").waitFor();
        await editGym();
        assert.equal(await note.inputValue(), "Bring the belt");
        await note.fill("Bring the belt and straps");
        await elsewhere((items) => ({
          ...items.find((i) => i.title === "Gym with wife" && i.date === day()),
          note: "Changed on the phone",
        }));
        await save.click();
        await conflict.getByText(/also changed elsewhere/).waitFor();
        assert.equal(await note.inputValue(), "Bring the belt and straps");
        await save.click();
        await note.waitFor({ state: "detached" });
        // A record form in a drawer keeps its draft the same way.
        await navigate("Learn");
        await button("+ New topic").click();
        await page
          .getByRole("dialog")
          .getByLabel("Subject")
          .fill("System Design");
        const topicName = page.getByRole("dialog").getByLabel("Term or topic");
        await topicName.fill("Consistent hashing");
        await elsewhere(() => ({ ...other, date: day(), note: "Again" }));
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Save", exact: true })
          .click();
        await page
          .getByRole("dialog")
          .getByText(/^Conflict/)
          .waitFor();
        assert.equal(await topicName.inputValue(), "Consistent hashing");
        await page.keyboard.press("Escape");
        // Weekly planning: this week is the source, next week the target.
        const start = monday(day()),
          target = shift(start, 7),
          reduced = day(7);
        await navigate("Planner");
        await dayInput.fill(reduced);
        await page.getByLabel("Day mode").selectOption("Minimum");
        await page.getByRole("status").getByText("Saved").waitFor();
        const nextWeek = async () =>
          (await read(a)).data.items.filter((i: any) => i.date >= target);
        const before = await read(a);
        const early = await nextWeek();
        await button("Plan week").click();
        const week = page.getByRole("region", { name: "Week plan" });
        const dayOf = week.getByRole("region", {
          name: new Date(reduced).toLocaleDateString("en-IN", {
            weekday: "long",
            timeZone: "UTC",
          }),
        });
        const row = (name: RegExp) => dayOf.getByRole("button", { name });
        for (const width of [375, 1320]) {
          await page.setViewportSize({ width, height: 900 });
          await button("Copy week").click();
          await week.getByText(/\d+ new blocks/).waitFor();
          await row(/Study · 20 min.*New/).waitFor();
          await snapshot("week-" + width);
          await button("Discard").click();
          await week.getByText("No changes to confirm.").waitFor();
          assert.equal(await row(/Study/).count(), 0);
        }
        // Nothing was saved, and a preview is gone after a reload.
        assert.deepEqual(await read(a), before);
        await page.setViewportSize({ width: 375, height: 800 });
        await button("Copy week").click();
        // Each week has its own draft. Only the week on screen can be saved.
        await week.getByText(/\d+ new blocks/).waitFor();
        await button("Next week").click();
        await week.getByText("No changes to confirm.").waitFor();
        assert(await button("Confirm week").isDisabled());
        await week.getByText("Also not saved:").waitFor();
        await snapshot("week-other");
        await button("Copy week").click();
        await week.getByText(/\d+ new blocks/).waitFor();
        await button("Discard").click();
        await week.getByText("No changes to confirm.").waitFor();
        await button("Copy week").click();
        await week.getByText(/\d+ new blocks/).waitFor();
        await button("Previous week").click();
        await week.getByText(/\d+ new blocks/).waitFor();
        await row(/Gym with wife.*New/).waitFor();
        // The draft survives a look at another screen.
        await navigate("Today");
        await navigate("Planner");
        await row(/Gym with wife/).click();
        await week.getByLabel(/^Swap Gym/).selectOption({
          label: await week
            .getByLabel(/^Swap Gym/)
            .locator("option", { hasText: "Rehab" })
            .first()
            .innerText(),
        });
        await button("Swap times").click();
        await row(/20:30.*Gym with wife.*New/).waitFor();
        await row(/09:00.*Rehab as prescribed.*Knee rehab/).waitFor();
        await snapshot("week-swap");
        await elsewhere(() => ({ ...other, date: day(), note: "Later" }));
        await button("Confirm week").click();
        await week
          .getByRole("alert")
          .getByText(/^Conflict/)
          .waitFor();
        await button("Confirm week").dblclick();
        await week.getByText("No changes to confirm.").waitFor();
        const confirmed = await nextWeek();
        const beyond = (all: any[]) =>
          all.filter((i) => i.date >= shift(target, 7));
        assert.deepEqual(beyond(confirmed), beyond(early));
        // The other week is still a preview.
        await week.getByText("Also not saved:").getByRole("button").click();
        await week.getByText(/\d+ new blocks/).waitFor();
        await button("Discard").click();
        await button("Previous week").click();
        assert.equal(await week.getByText("Also not saved:").count(), 0);
        assert(confirmed.length > early.length);
        assert.equal(
          new Set(confirmed.map((i: any) => i.id)).size,
          confirmed.length,
        );
        assert(confirmed.every((i: any) => i.status === "Pending" && !i.note));
        const now = await read(a);
        const plans = (all: any) =>
          all.records.filter((r: any) => r.kind === "plan" && !r.archived);
        assert.equal(plans(now).length, plans(before).length + 1);
        for (const kind of ["progress", "round", "prep"])
          assert.deepEqual(
            now.records.filter((r: any) => r.kind === kind),
            before.records.filter((r: any) => r.kind === kind),
          );
        // A swap waits as a pair when one side changes on another device.
        const swapWith = async (name: string) => {
          await row(/Gym with wife/).click();
          const choice = week.getByLabel(/^Swap Gym/);
          await choice.selectOption({
            label: await choice
              .locator("option", { hasText: name })
              .first()
              .innerText(),
          });
          await button("Swap times").click();
          await week.getByText("2 moved blocks. Not saved yet.").waitFor();
        };
        const saved = (name: RegExp) =>
          confirmed.find((i: any) => i.date === reduced && name.test(i.title));
        const gymBlock = saved(/^Gym/),
          sleep = saved(/^Sleep/);
        const held = week.getByRole("alert").getByText(/neither has moved/);
        for (const [change, answer] of [
          [{ time: "21:15" }, "Keep as they are"],
          [{ time: "21:45" }, "Swap again"],
        ] as const) {
          await swapWith("Sleep");
          await elsewhere(() => ({ ...sleep, ...change }));
          await button("Confirm week").click();
          await held.waitFor();
          await snapshot("week-held");
          assert(await button("Confirm week").isDisabled());
          const now = await nextWeek();
          assert.equal(
            now.find((i: any) => i.id === gymBlock.id).time,
            gymBlock.time,
          );
          await button(answer).click();
          await held.waitFor({ state: "detached" });
        }
        await row(/21:45.*Gym with wife.*Moved/).waitFor();
        await button("Discard").click();
        await elsewhere(() => sleep);
        await button("Copy week").click();
        await week.getByText(/already planned/).waitFor();
        await page.reload();
        await navigate("Planner");
        await button("Plan week").click();
        await row(/20:30.*Gym with wife/).waitFor();
        await button("Copy week").click();
        await week.getByText(/already planned/).waitFor();
        assert.deepEqual(await nextWeek(), confirmed);
        // Templates fill in what is missing and leave the rest.
        await week.getByLabel("Template").selectOption("Rest");
        await button("Add template").click();
        await week.getByText(/\d+ new blocks/).waitFor();
        await row(/20:30.*Gym with wife/).waitFor();
        await row(/Study · 20 min/).waitFor();
        await button("Discard").click();
        await button("All entries").click();
        await button("+ New entry").waitFor();
        await navigate("Today");
        await page.setViewportSize({ width: 1320, height: 900 });
        {
          // Training and rehab. A session from yesterday, and one to run today.
          const exercise = (id: string, name: string, body = {}) => ({
            kind: "library",
            id,
            parent: null,
            archived: false,
            body: {
              title: name,
              instructions: "Slow and controlled.",
              link: "",
              amount: "3 × 8",
              minutes: null,
              category: "Gym",
              demo: "",
              equipment: "Dumbbells",
              ...body,
            },
          });
          const own = await (
            await fetch(origin + "/media?name=own.gif", {
              method: "POST",
              headers: {
                origin,
                "Content-Type": "application/octet-stream",
                cookie: a,
              },
              body: new Uint8Array(sampleGif()),
            })
          ).json();
          const strength = [
            exercise("t4-press", "Floor press", { demo: "move:benchPress" }),
            exercise("t4-hold", "Knee hold", {
              category: "Rehab",
              amount: "2 × 20 s",
              demo: "file:" + own.id,
            }),
            exercise("t4-text", "Wrist circles", { category: "Rehab" }),
            {
              kind: "routine",
              id: "t4-routine",
              parent: null,
              archived: false,
              body: {
                title: "Strength and rehab",
                area: "Health",
                objective: "",
                steps: ["t4-press", "t4-hold", "t4-text"].map((item) => ({
                  item,
                  amount: "",
                  minutes: null,
                })),
              },
            },
          ] as Rec[];
          const block = (
            id: string,
            name: string,
            date: string,
            time: string,
          ) => ({
            ...sample,
            id,
            title: name,
            area: "Health",
            kind: "block",
            date,
            time,
            timing: { minutes: 45 },
          });
          const blocks = [
            block("t4-before", "Strength", day(-1), "00:01"),
            block("t4-now", "Strength", day(), "00:01"),
            block("t4-ride", "Evening ride", day(), "23:00"),
          ];
          const planOf = (i: number, id: string) => ({
            ...planFrom(
              strength.at(-1) as Rec<"routine">,
              strength,
              blocks[i] as any,
            ),
            id,
          });
          const set = { reps: 8, load: 40, unit: "kg", seconds: null };
          const setup = await call(
            "save",
            {
              rev: (await read(a)).rev,
              data: { items: blocks, modes: {} },
              changes: [
                ...strength,
                planOf(0, "t4-plan-before"),
                planOf(1, "t4-plan-now"),
                {
                  kind: "progress",
                  id: "t4-plan-before-1",
                  parent: "t4-plan-before",
                  archived: false,
                  body: {
                    step: "1",
                    state: "Partial",
                    actual: "",
                    note: "",
                    day: day(-1),
                    sets: [set, set, { ...set, reps: 6 }],
                    discomfort: null,
                  },
                },
                {
                  kind: "progress",
                  id: "t4-plan-before-3",
                  parent: "t4-plan-before",
                  archived: false,
                  body: {
                    step: "3",
                    state: "Partial",
                    actual: "",
                    note: "",
                    day: day(-1),
                  },
                },
              ],
            },
            a,
          );
          assert.equal(setup.status, 200);
          await page.setViewportSize({ width: 375, height: 800 });
          await page.reload();
          const stepLog = async (n: number) =>
            (await read(a)).records.find(
              (r: any) => r.id === "t4-plan-now-" + n,
            )?.body;
          const smallTargets = async () =>
            assert.deepEqual(
              await page
                .locator(
                  "dialog[open] :is(button, input, select, summary), .switcher button",
                )
                .evaluateAll((all) =>
                  all
                    .filter((el) => {
                      const { width, height } = el.getBoundingClientRect();
                      return (
                        width > 0 && height > 0 && (width < 44 || height < 44)
                      );
                    })
                    .map(
                      (el) => el.getAttribute("aria-label") || el.textContent,
                    ),
                ),
              [],
            );
          await page
            .getByRole("region", { name: "Next action" })
            .getByRole("button", { name: "Start routine" })
            .click();
          const run = page.getByRole("dialog", { name: "Strength" });
          const next = run.getByRole("button", { name: "Save and continue" });
          await run.getByText("Step 1 of 3").waitFor();
          await run
            .getByText(/Last time.*Partly done · 2 × 8 reps at 40 kg, 6 reps/)
            .waitFor();
          // Nothing is filled in or saved until the person does it.
          assert.equal(await run.getByLabel("Set 1 Reps").inputValue(), "");
          assert.equal(await stepLog(1), undefined);
          await run.getByRole("button", { name: "Start rest" }).click();
          await run.getByRole("timer").waitFor();
          await run.getByRole("button", { name: "Stop rest" }).click();
          await run
            .getByRole("button", { name: "Fill from last time" })
            .click();
          for (const n of [1, 2, 3])
            await run.getByLabel(`Set ${n} Load (kg)`).fill("42.5");
          await run.getByText(/\+2.5 kg top load, same reps/).waitFor();
          // Backdated to before that session, there is nothing to compare or
          // fill. The typed sets stay, and today's date brings it back.
          const fill = run.getByRole("button", { name: "Fill from last time" });
          await run.getByLabel("Date", { exact: true }).fill(day(-2));
          await run.getByText("No earlier session of this exercise.").waitFor();
          assert.equal(await fill.count(), 0);
          assert.equal(await run.getByText(/^Against last time/).count(), 0);
          assert.equal(
            await run.getByLabel("Set 1 Load (kg)").inputValue(),
            "42.5",
          );
          await run.getByLabel("Date", { exact: true }).fill(day());
          await fill.waitFor();
          await run.getByText(/\+2.5 kg top load, same reps/).waitFor();
          await run.getByLabel(/^Discomfort/).selectOption("2");
          await smallTargets();
          await snapshot("run-375");
          // Another device saves meanwhile. The typed sets stay.
          await elsewhere(() => ({ ...other, date: day(), note: "Run" }));
          await next.click();
          await run.getByText(/^Conflict/).waitFor();
          assert.equal(
            await run.getByLabel("Set 3 Load (kg)").inputValue(),
            "42.5",
          );
          await next.click();
          await run.getByText("Step 2 of 3").waitFor();
          const first = await stepLog(1);
          assert.deepEqual(first.sets, [
            { ...set, load: 42.5 },
            { ...set, load: 42.5 },
            { ...set, reps: 6, load: 42.5 },
          ]);
          assert.equal(first.discomfort, 2);
          // The private demonstration plays, stops and starts again.
          const loop = run.locator(".runStage img");
          await loop.waitFor();
          assert.match((await loop.getAttribute("src"))!, new RegExp(own.id));
          await run
            .getByRole("button", { name: "Pause demonstration" })
            .click();
          await run.locator(".runStage canvas").waitFor();
          await run
            .getByRole("button", { name: "Replay demonstration" })
            .click();
          await loop.waitFor();
          // Leaving out reps keeps them unknown.
          await run.getByLabel("Set 1 Hold (s)").fill("20");
          await next.click();
          await run.getByText("Step 3 of 3").waitFor();
          assert.deepEqual((await stepLog(2)).sets, [
            { reps: null, load: null, unit: "kg", seconds: 20 },
          ]);
          await run.getByText(/^No demonstration/).waitFor();
          await run.getByText(/Last time.*Partly done, no sets/).waitFor();
          await run.getByText("Slow and controlled.").waitFor();
          await run.getByRole("button", { name: "Skip step" }).click();
          await run.getByText("2 of 3 steps done, 1 skipped.").waitFor();
          const statusOf = async (id: string) =>
            (await read(a)).data.items.find((i: any) => i.id === id).status;
          assert.equal(await statusOf("t4-now"), "Pending");
          await run.getByRole("button", { name: "Log symptom" }).click();
          await run.getByLabel("Body part").fill("Left knee");
          await run
            .getByRole("combobox", { name: "Symptom", exact: true })
            .selectOption("Pain");
          await run.getByRole("button", { name: "Save", exact: true }).click();
          await run.getByRole("button", { name: "Mark block done" }).click();
          await run.getByText("Left knee · Pain · not rated").waitFor();
          assert.equal(await statusOf("t4-now"), "Done");
          await page.keyboard.press("Escape");
          // A ride target and what was ridden stay apart.
          await agenda.getByRole("button", { name: /^Evening ride/ }).click();
          const outing = page.getByRole("dialog", { name: "Evening ride" });
          const saveIn = outing.getByRole("button", {
            name: "Save",
            exact: true,
          });
          await outing.getByRole("button", { name: "Set target" }).click();
          await outing.getByLabel("Distance (km)").fill("25");
          await outing.getByLabel("Duration (minutes)").fill("60");
          await saveIn.click();
          await outing.getByText("Target: 25 km · 1 h").waitFor();
          await outing.getByText("Ridden: Not logged").waitFor();
          await outing.getByRole("button", { name: "Log ride" }).click();
          await outing.getByLabel("Distance (km)").fill("24.2");
          await outing.getByLabel("Average power (W)").fill("150");
          await saveIn.click();
          await outing.getByText("Against target: −0.8 km").waitFor();
          await snapshot("ride-375");
          await page.keyboard.press("Escape");
          await agenda.getByText(/Rode 24.2 km · 150 W/).waitFor();
          // Health keeps the history.
          await navigate("Health");
          const dialog = page.getByRole("dialog");
          const keep = dialog.getByRole("button", {
            name: "Save",
            exact: true,
          });
          await button("Rides").click();
          await page.getByRole("button", { name: "Log FTP" }).click();
          await dialog.getByLabel("FTP (W)").fill("200");
          await keep.click();
          await page.getByText("150 W · 75% of FTP").waitFor();
          await button("Sleep").click();
          const logSleep = page.getByRole("button", { name: "Log sleep" });
          await logSleep.click();
          await keep.click();
          await dialog.getByRole("alert").waitFor();
          await dialog.getByLabel("Hours asleep").fill("7");
          await dialog.getByLabel("Minutes", { exact: true }).fill("20");
          await keep.click();
          await page.getByText(/^Average 7 h 20 min over 1/).waitFor();
          await logSleep.click();
          await dialog.getByLabel("Hours asleep").fill("6");
          await keep.click();
          await dialog.getByText(/already logged/).waitFor();
          await page.keyboard.press("Escape");
          await button("Overview").click();
          await page.getByRole("button", { name: "New goal" }).click();
          await dialog.getByLabel(/^Target/).fill("120");
          await keep.click();
          await page
            .getByText("Ride distance: 24.2 of 120 km a week")
            .waitFor();
          // Two rides are logged, but this goal starts next week.
          await page.getByRole("button", { name: "New goal" }).click();
          await dialog
            .getByRole("combobox", { name: "Goal", exact: true })
            .selectOption("Rides");
          await dialog.getByLabel(/^Target/).fill("1");
          await dialog.getByLabel("From", { exact: true }).fill(day(7));
          await keep.click();
          const later = page.getByRole("button", { name: /^Rides: 1/ });
          await later.getByText(/^Starts/).waitFor();
          assert.equal(await later.getByText(/Reached/).count(), 0);
          await page.getByText(/\d of \d+ done, 1 partly done/).waitFor();
          await page.reload();
          for (const width of [375, 1320]) {
            await page.setViewportSize({ width, height: 900 });
            await navigate("Health");
            for (const [tab, text] of [
              ["Overview", "Ride distance: 24.2 of 120 km a week"],
              ["Rides", "24.2 km"],
              ["Gym", "+2.5 kg top load, same reps"],
              ["Rehab", "Partly done, no sets recorded"],
              ["Rehab", "Left knee · Pain"],
              ["Sleep", "7 h 20 min"],
            ]) {
              await button(tab).click();
              await page.getByText(text, { exact: false }).first().waitFor();
              await smallTargets();
              await snapshot("health-" + tab + "-" + width);
            }
          }
          // An archived record leaves the figures and can come back.
          await button("Sleep").click();
          await page.locator("tbody button").first().click();
          await dialog.getByRole("button", { name: "Archive sleep" }).click();
          await page
            .getByText("No nights recorded in the last 7 days.")
            .waitFor();
          await page.getByText("Archived (1)").click();
          await page.getByRole("button", { name: /^Restore/ }).click();
          await page.getByText(/^Average 7 h 20 min/).waitFor();
          assert(
            !(await read(b)).records?.some((r: any) =>
              ["ride", "sleep", "symptom", "progress"].includes(r.kind),
            ),
          );
          await navigate("Today");
        }
        {
          // Recipes and nutrition, on a phone first.
          await page.setViewportSize({ width: 375, height: 800 });
          await navigate("Health");
          await button("Food").click();
          const drawer = page.getByRole("dialog");
          const keep = drawer.getByRole("button", {
            name: "Save",
            exact: true,
          });
          const press = (name: string | RegExp) =>
            drawer.getByRole("button", { name }).click();
          const recordsOf = async (kind: string) =>
            (await read(a)).records.filter((r: any) => r.kind === kind);
          await button("Recipes").click();
          await press("New recipe");
          await drawer.getByLabel("Recipe name").fill("Test porridge");
          const part = (n: number) =>
            drawer.getByRole("group", { name: "Ingredient " + n, exact: true });
          const fillPart = async (
            n: number,
            name: string,
            quantity: string,
            values: Record<string, string>,
          ) => {
            await part(n).getByLabel("Name").fill(name);
            await part(n).getByLabel("Quantity").fill(quantity);
            await part(n)
              .getByText(/^Nutrition for/)
              .click();
            for (const [label, value] of Object.entries(values))
              await part(n).getByLabel(label).fill(value);
          };
          await fillPart(1, "Oats", "50", {
            Calories: "190",
            Protein: "6.5",
            Carbohydrates: "33",
            "Fat (g)": "3.5",
            Fibre: "5",
          });
          await press("Add ingredient");
          // Fibre is left out, and stays unknown.
          await fillPart(2, "Milk", "200", {
            Calories: "124",
            Protein: "6.4",
            Carbohydrates: "9.6",
            "Fat (g)": "0",
          });
          await part(2)
            .getByRole("combobox", { name: "Unit" })
            .selectOption("ml");
          await drawer.getByLabel("Instructions").fill("Simmer gently.");
          await page.setInputFiles('.clip input[type="file"]', {
            name: "stir.gif",
            mimeType: "image/gif",
            buffer: Buffer.from(sampleGif()),
          });
          await drawer.getByRole("button", { name: "Remove clip" }).waitFor();
          await keep.click();
          await press(/^Test porridge/);
          const facts = drawer.getByRole("table", { name: "Nutrition" });
          const fact = (name: string) =>
            facts
              .getByRole("row", { name: new RegExp("^" + name) })
              .innerText();
          assert.match(await fact("Calories"), /314 kcal/);
          await drawer.getByLabel("Portions").fill("2");
          await drawer.getByText("100 g", { exact: true }).waitFor();
          await drawer.getByText("400 ml", { exact: true }).waitFor();
          assert.match(await fact("Calories"), /314 kcal\s+628 kcal/);
          assert.match(await fact("Fat"), /3.5 g\s+7 g/);
          assert.match(await fact("Fibre"), /10 g\s+1 missing/);
          await drawer.getByRole("button", { name: "Pause clip" }).waitFor();
          await snapshot("recipe-375");
          const recipe = (await recordsOf("recipe"))[0];
          assert.equal(recipe.body.servings, 1);
          assert.equal(recipe.body.items[1].fibre, null);
          assert.equal(recipe.body.items[1].fat, 0);
          // Plan two portions, then eat them with another milk.
          // The portions chosen on the recipe come along, and stay on return.
          for (const [use, field] of [
            ["Log this", "Portions eaten"],
            ["Plan this", "Portions"],
          ]) {
            await press(use);
            const chosen = drawer.getByLabel(field, { exact: true });
            assert.equal(await chosen.inputValue(), "2", use);
            await drawer.getByText(/^628 kcal/).waitFor();
            await press("Cancel");
            await drawer.getByText("100 g", { exact: true }).waitFor();
          }
          await press("Plan this");
          await drawer
            .getByRole("combobox", { name: "Meal", exact: true })
            .selectOption("Lunch");
          await drawer.getByLabel("Time").fill("13:00");
          await keep.click();
          await drawer.waitFor({ state: "hidden" });
          const plan = (await recordsOf("meal"))[0];
          assert.equal(plan.parent, recipe.id);
          assert.equal(plan.body.items[0].quantity, 100);
          await page
            .getByText(/Planned · 13:00 · 2 portions · Not logged/)
            .waitFor();
          await page.getByRole("button", { name: "Log Test porridge" }).click();
          await press("Substitute Milk");
          assert(
            await drawer
              .getByLabel("Name")
              .evaluate((el) => el === document.activeElement),
          );
          await drawer.getByLabel("Name").fill("Soy milk");
          await drawer.getByLabel("Quantity").fill("300");
          await drawer.getByText(/^Nutrition for/).click();
          await drawer.getByLabel("Calories").fill("120");
          await snapshot("substitute-375");
          // Another device saves meanwhile. The substitute stays typed.
          {
            const { rev } = await read(a);
            const elsewhere = await call(
              "track",
              {
                rev,
                changes: [
                  { ...recipe, body: { ...recipe.body, diet: "Vegan" } },
                ],
              },
              a,
            );
            assert.equal(elsewhere.status, 200);
          }
          await keep.click();
          await drawer.getByText(/^Conflict/).waitFor();
          assert.equal(
            await drawer.getByLabel("Name").inputValue(),
            "Soy milk",
          );
          await keep.click();
          await drawer.waitFor({ state: "hidden" });
          await page.getByText("Soy milk instead of Milk").waitFor();
          const ate = (await recordsOf("food")).find(
            (r: any) => r.parent === plan.id,
          );
          assert.equal(ate.body.items[1].instead, "Milk");
          assert.equal(ate.body.items[1].protein, null);
          assert.deepEqual((await recordsOf("meal"))[0], plan);
          assert.deepEqual(
            (await recordsOf("recipe"))[0].body.items,
            recipe.body.items,
          );
          await page.locator(".foodCard .card", { hasText: "Planned" }).click();
          const change = drawer.getByRole("table", {
            name: "Planned against eaten",
          });
          assert.match(
            await change.getByRole("row", { name: /^Calories/ }).innerText(),
            /628 kcal\s+500 kcal\s+−128 kcal/,
          );
          assert.match(
            await change.getByRole("row", { name: /^Protein/ }).innerText(),
            /1 missing\s+–/,
          );
          await page.keyboard.press("Escape");
          // Editing the recipe leaves both the plan and the log alone.
          await button("Recipes").click();
          await press(/^Test porridge/);
          await press("Edit recipe");
          await part(1).getByLabel("Quantity").fill("80");
          await keep.click();
          await drawer.getByText("80 g", { exact: true }).waitFor();
          await page.keyboard.press("Escape");
          assert.deepEqual((await recordsOf("meal"))[0], plan);
          // Drinks, electrolytes and supplements.
          const drinks = page.getByRole("region", {
            name: "Drinks and electrolytes",
          });
          await drinks.getByRole("button", { name: "Log drink" }).click();
          await keep.click();
          await drawer.getByRole("alert").waitFor();
          await drawer.getByLabel("Volume (ml)").fill("500");
          await drawer.getByLabel("Sodium (mg)").fill("300");
          await keep.click();
          await drinks.getByText("Sodium 300 mg.").waitFor();
          assert.equal(await drinks.getByText(/Potassium/).count(), 0);
          await drinks
            .getByRole("button", { name: /^Log again: Water/ })
            .click();
          const totals = page.getByRole("table", { name: "Day totals" });
          await totals.getByText("1000 ml").waitFor();
          const pills = page.getByRole("region", { name: "Supplements" });
          await pills.getByRole("button", { name: "Log supplement" }).click();
          await drawer
            .getByLabel("Supplement", { exact: true })
            .fill("Vitamin D3");
          await drawer.getByLabel("Quantity").fill("2");
          await keep.click();
          await pills.getByText(/2 tablets/).waitFor();
          await page.getByRole("button", { name: "Set targets" }).click();
          await drawer.getByLabel("Calories").fill("2100");
          await keep.click();
          await totals.getByText("2100 kcal").waitFor();
          assert.equal(await totals.getByText("Not set").count(), 5);
          // An archived log leaves the totals and can come back.
          await page.getByText("Soy milk instead of Milk").click();
          await press("Archive food");
          await page.getByText(/2 portions · Not logged/).waitFor();
          await page.getByText("Archived (1)").click();
          await page
            .getByRole("button", { name: "Restore Test porridge" })
            .click();
          await page.getByText("Soy milk instead of Milk").waitFor();
          {
            // Food added by hand keeps its amount, before and after saving.
            const item = (r: any, name: string) =>
              r.body.items.find((i: any) => i.name === name);
            const said = drawer.getByText(/^\d+ kcal/);
            const same = async (kcal: string) =>
              assert.match(await said.innerText(), new RegExp("^" + kcal));
            const addToast = async () => {
              await press("Add food");
              const toast = drawer.getByRole("group", { name: /^Food/ });
              await toast.getByLabel("Name").fill("Toast");
              await toast.getByLabel("Quantity").fill("50");
              await toast.getByText(/^Nutrition for/).click();
              await toast.getByLabel("Calories").fill("135");
            };
            const card = (title: string) =>
              page.locator(".foodCard .card", { hasText: title });
            for (const planning of [false, true]) {
              const kind = planning ? "meal" : "food";
              const title = "Toast " + kind;
              const portions = drawer.getByLabel(
                planning ? "Portions" : "Portions eaten",
                { exact: true },
              );
              const saved = async () =>
                (await recordsOf(kind)).find(
                  (r: any) => r.body.title === title,
                );
              await page
                .getByRole("button", {
                  name: planning ? "+ Plan meal" : "+ Log food",
                })
                .click();
              await drawer
                .getByRole("combobox", { name: "Recipe" })
                .selectOption("Test porridge");
              await drawer.getByLabel("Title").fill(title);
              await addToast();
              await same("449");
              await portions.fill("2");
              await same("763");
              await portions.fill("1");
              await keep.click();
              await drawer.waitFor({ state: "hidden" });
              const before = await saved();
              await card(title).click();
              if (planning) await press("Edit plan");
              await portions.fill("2");
              await same("763");
              await keep.click();
              if (!planning) await drawer.waitFor({ state: "hidden" });
              else await drawer.getByText("Planned: 2 portions").waitFor();
              if (planning) await page.keyboard.press("Escape");
              const after = await saved();
              assert.deepEqual(item(after, "Toast"), item(before, "Toast"));
              assert.equal(item(after, "Toast").quantity, 50);
              assert.equal(item(after, "Toast").protein, null);
              assert.equal(item(after, "Oats").quantity, 160);
              assert.equal(item(after, "Milk").fibre, null);
            }
            // The same holds for a log of a plan that has an added food.
            const plan = (await recordsOf("meal")).find(
              (r: any) => r.body.title === "Toast meal",
            );
            await page.getByRole("button", { name: "Log Toast meal" }).click();
            const eaten = drawer.getByLabel("Portions eaten");
            await eaten.fill("1");
            await same("449");
            await keep.click();
            await drawer.waitFor({ state: "hidden" });
            await page
              .locator(".foodCard .card", { hasText: "Toast meal" })
              .filter({ hasText: "Eaten" })
              .click();
            await same("449");
            await eaten.fill("2");
            await same("763");
            await press("Cancel");
            assert.deepEqual(
              (await recordsOf("meal")).find((r: any) => r.id === plan.id),
              plan,
            );
            // With no original ingredient left the record still knows its
            // recipe: Portions stays, and what was typed keeps its amount.
            const both = ["Oat drink", "Toast"];
            const fixed = async (portions: any) => {
              await same("235");
              await portions.fill("2");
              await same("235");
            };
            const strip = async () => {
              await press("Substitute Milk");
              const swap = drawer.getByRole("group", {
                name: "Instead of Milk",
              });
              await swap.getByLabel("Name").fill("Oat drink");
              await swap.getByLabel("Quantity").fill("200");
              await swap.getByText(/^Nutrition for/).click();
              await swap.getByLabel("Calories").fill("100");
              await press("Leave out Oats");
            };
            const spare = {
              ...plan,
              id: "spare-plan",
              body: { ...plan.body, title: "Spare plan", portions: 1 },
            };
            assert.equal(
              (
                await call(
                  "track",
                  { rev: (await read(a)).rev, changes: [spare] },
                  a,
                )
              ).status,
              200,
            );
            await page.reload();
            await navigate("Health");
            await button("Food").click();
            for (const kind of ["meal", "food", "log"]) {
              const planning = kind === "meal";
              const title = "Bare " + kind;
              const portions = drawer.getByLabel(
                planning ? "Portions" : "Portions eaten",
                { exact: true },
              );
              const stored = async () =>
                (await recordsOf(planning ? "meal" : "food")).find(
                  (r: any) => r.body.title === title,
                );
              if (kind === "log")
                await page
                  .getByRole("button", { name: "Log Spare plan" })
                  .click();
              else {
                await page
                  .getByRole("button", {
                    name: planning ? "+ Plan meal" : "+ Log food",
                  })
                  .click();
                await drawer
                  .getByRole("combobox", { name: "Recipe" })
                  .selectOption("Test porridge");
                await addToast();
              }
              await drawer.getByLabel("Title").fill(title);
              await strip();
              await fixed(portions);
              await portions.fill("1");
              await keep.click();
              await drawer.waitFor({ state: "hidden" });
              const before = await stored();
              assert.equal(
                before.body.origin,
                kind === "log" ? "plan" : "recipe",
              );
              if (!planning)
                await card(title)
                  .getByText(/1 portion /)
                  .waitFor();
              await card(title).click();
              if (planning) await press("Edit plan");
              await fixed(portions);
              await keep.click();
              if (planning) {
                await drawer.getByText("Planned: 2 portions").waitFor();
                await page.keyboard.press("Escape");
              } else await drawer.waitFor({ state: "hidden" });
              const after = await stored();
              assert.equal(after.body.portions, 2);
              assert.equal(after.body.origin, before.body.origin);
              for (const name of both)
                assert.deepEqual(item(after, name), item(before, name));
            }
          }
          {
            // Targets are read, changed and archived for the day on screen.
            const dayField = page.getByLabel("Food day");
            const chosen = await dayField.inputValue();
            const past = (n: number) =>
              new Date(Date.parse(chosen) - n * 86400000)
                .toISOString()
                .slice(0, 10);
            const targets = async () =>
              Object.fromEntries(
                (await recordsOf("intake"))
                  .filter((r: any) => !r.archived)
                  .map((r: any) => [r.body.from, r.body.kcal]),
              );
            const change = page.getByRole("button", {
              name: /^(Set|Change) t/,
            });
            const calories = drawer.getByLabel("Calories");
            await dayField.fill(past(10));
            await change.click();
            assert.equal(await calories.inputValue(), "");
            assert.equal(
              await drawer.getByLabel("From").inputValue(),
              past(10),
            );
            await drawer.getByText(/^Saving adds targets from/).waitFor();
            assert.equal(
              await drawer.getByRole("button", { name: /^Archive/ }).count(),
              0,
            );
            await calories.fill("1900");
            await keep.click();
            await totals.getByText("1900 kcal").waitFor();
            await dayField.fill(past(5));
            await change.click();
            assert.equal(await calories.inputValue(), "1900");
            await drawer.getByText(/^Saving adds targets from/).waitFor();
            // The start date decides which record changes.
            await drawer.getByLabel("From").fill(past(10));
            await drawer
              .getByText(/^Saving changes the targets from/)
              .waitFor();
            await snapshot("targets-375");
            await drawer.getByLabel("From").fill(past(5));
            await calories.fill("2000");
            await keep.click();
            await totals.getByText("2000 kcal").waitFor();
            assert.deepEqual(await targets(), {
              [past(10)]: 1900,
              [past(5)]: 2000,
              [chosen]: 2100,
            });
            await change.click();
            await press(/^Archive targets from/);
            await totals.getByText("1900 kcal").waitFor();
            assert.deepEqual(await targets(), {
              [past(10)]: 1900,
              [chosen]: 2100,
            });
            await dayField.fill(chosen);
            await totals.getByText("2100 kcal").waitFor();
          }
          await page.reload();
          for (const theme of ["light", "dark"])
            for (const width of [1320, 375]) {
              await page.setViewportSize({ width, height: 900 });
              await page.evaluate(
                (t) => (document.documentElement.dataset.theme = t),
                theme,
              );
              await navigate("Health");
              await button("Food").click();
              await page.getByText("Soy milk instead of Milk").waitFor();
              assert(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth,
                ),
              );
              assert.deepEqual(
                await page
                  .locator(".career :is(button, input, summary):visible")
                  .evaluateAll((all) =>
                    all
                      .filter((el) => {
                        const { width, height } = el.getBoundingClientRect();
                        return width < 44 || height < 44;
                      })
                      .map(
                        (el) => el.getAttribute("aria-label") || el.textContent,
                      ),
                  ),
                [],
              );
              await snapshot(`food-${theme}-${width}`);
            }
          assert(
            !(await read(b)).records?.some((r: any) =>
              [
                "recipe",
                "meal",
                "food",
                "drink",
                "supplement",
                "intake",
              ].includes(r.kind),
            ),
          );
          await navigate("Today");
        }
        {
          // Two people plan a week, shop from one list and keep private logs.
          await page.setViewportSize({ width: 375, height: 800 });
          const other = await (
            await browser.newContext({ viewport: { width: 375, height: 800 } })
          ).newPage();
          await other.goto(origin);
          await other.getByLabel("Username").fill("user2");
          await other.getByLabel(/^Password/).fill(password);
          await other.getByRole("button", { name: "Sign in" }).click();
          await other.getByRole("region", { name: "Agenda" }).waitFor();
          const on = (p: typeof page) => {
            const drawer = p.getByRole("dialog");
            return {
              drawer,
              tap: (name: string | RegExp) =>
                p.getByRole("button", { name, exact: true }).click(),
              press: (name: string | RegExp) =>
                drawer.getByRole("button", { name, exact: true }).click(),
              list: p.getByRole("region", { name: "Grocery list" }),
              line: (name: string) =>
                p.locator(".groceries li", { hasText: name }),
            };
          };
          const [mine, theirs] = [on(page), on(other)];
          // Long enough to see what the other person changed arrive.
          for (const p of [page, other]) p.setDefaultTimeout(12000);
          const homeOf = async (cookie: string) => (await read(cookie)).home;
          const dishes = async () =>
            (await homeOf(a)).shared.filter(
              (s: any) => s.kind === "dish" && !s.archived,
            );
          await navigate("Health");
          await mine.tap("Food");
          await mine.tap("Week");
          await mine.tap("Start a household");
          await mine.tap("Invite your partner");
          const code = await page.locator(".code").innerText();
          await other.getByRole("button", { name: "More" }).click();
          await other
            .getByRole("button", { name: "Health", exact: true })
            .click();
          await theirs.tap("Food");
          await theirs.tap("Week");
          const field = other.getByLabel("Code from your partner");
          await field.fill("not-a-code");
          await theirs.tap("Join household");
          await other.getByText(/^That code is not valid/).waitFor();
          await field.fill(code);
          await theirs.tap("Join household");
          await other.getByText(/^You share this plan .* user1/).waitFor();
          assert.equal((await homeOf(b)).members.length, 2);
          await page.getByText(/^You share this plan .* user2/).waitFor();

          // Porridge for both today, from a recipe only one of them has.
          const today = new Date(day()).toLocaleDateString("en-IN", {
            weekday: "long",
            timeZone: "UTC",
          });
          const oats = (await read(a)).records.find(
            (r: any) => r.kind === "recipe" && r.body.title === "Test porridge",
          );
          const add = page.getByRole("button", {
            name: "Add a meal on " + today,
          });
          await add.click();
          await mine.drawer.getByLabel("Dish").selectOption("Test porridge");
          await mine.drawer.getByLabel("Portions for user2").fill("0.5");
          await mine.drawer.getByText("To cook, 1.5 portions").waitFor();
          await mine.drawer.getByText("120 g", { exact: true }).waitFor();
          await mine.press("Save");
          await mine.drawer.waitFor({ state: "hidden" });
          await add.click();
          await mine.drawer.getByLabel("Title").fill("Rice bowl");
          await mine.drawer
            .getByRole("combobox", { name: "Meal" })
            .selectOption("Lunch");
          const part = mine.drawer.getByRole("group", { name: "Ingredient 1" });
          await part.getByLabel("Name").fill("Rice");
          await part.getByLabel("Quantity").fill("90");
          await mine.press("Save");
          await mine.drawer.waitFor({ state: "hidden" });
          await snapshot("week-375");
          const [porridge] = await dishes();
          assert.equal(porridge.body.items[0].quantity, 80);
          await mine.tap("Groceries");
          await mine.line("Oats").getByText("120 g").waitFor();
          await mine.line("Milk").getByText("300 ml").waitFor();
          await mine.line("Rice").getByText("180 g").waitFor();
          assert.equal(await page.locator(".groceries li").count(), 3);

          // Both tick, and each sees the other's without reloading.
          await theirs.tap("Groceries");
          await theirs.line("Oats").getByRole("checkbox").check();
          await mine.line("Milk").getByRole("checkbox").check();
          await mine.list.getByText("2 of 3 bought").waitFor();
          await mine
            .line("Oats")
            .getByText(/Bought by user2/)
            .waitFor();
          await theirs.list.getByText("2 of 3 bought").waitFor();
          assert(
            (
              await page
                .locator(".groceries label")
                .evaluateAll((all) =>
                  all.map((el) => el.getBoundingClientRect().height),
                )
            ).every((height) => height >= 44),
          );
          await snapshot("groceries-375");

          // The partner swaps lunch, and only that changes on the list.
          await theirs.tap("Week");
          await other.getByRole("button", { name: /^Rice bowl/ }).click();
          await theirs.press("Swap");
          await theirs.drawer
            .getByLabel("Swap for")
            .selectOption("Test porridge");
          assert.equal(
            await theirs.drawer
              .getByRole("combobox", { name: "Meal" })
              .inputValue(),
            "Lunch",
          );
          // Meanwhile the first one moves another meal, so this save is stale.
          await mine.tap("Week");
          await page.getByRole("button", { name: /^Test porridge/ }).click();
          await mine.press("Edit");
          await mine.drawer.getByLabel("Time").fill("19:45");
          await mine.press("Save");
          await mine.drawer.waitFor({ state: "hidden" });
          await theirs.press("Save");
          await theirs.drawer.getByText(/^Conflict/).waitFor();
          assert.equal(
            await theirs.drawer.getByLabel("Title").inputValue(),
            "Test porridge",
          );
          await theirs.press("Save");
          await theirs.drawer.waitFor({ state: "hidden" });
          await mine.tap("Groceries");
          await mine.line("Oats").getByText("280 g").waitFor();
          await mine
            .line("Oats")
            .getByText(/More needed than the 120 g bought/)
            .waitFor();
          assert.equal(await mine.line("Rice").count(), 0);
          await mine.list.getByText("0 of 2 bought").waitFor();
          assert.equal(
            (await dishes()).find((d: any) => d.id === porridge.id).body.time,
            "19:45",
          );

          // Next week is copied and changed. This one and the recipe stay.
          const before = await dishes();
          await mine.tap("Week");
          await mine.tap("Week after");
          await mine.tap("Copy or use a template");
          await mine.drawer.getByText("Adds 2 meals.").waitFor();
          await mine.press("Copy last week");
          await mine.drawer.waitFor({ state: "hidden" });
          await page
            .getByRole("button", { name: /^Test porridge/ })
            .first()
            .click();
          await mine.press("Edit");
          await mine.drawer.getByLabel("Your portions").fill("3");
          await mine.press("Save");
          await mine.drawer.waitFor({ state: "hidden" });
          const after = await dishes();
          assert.equal(after.length, 4);
          for (const d of before)
            assert.deepEqual(
              after.find((x: any) => x.id === d.id),
              d,
            );
          assert.deepEqual(
            (await read(a)).records.find((r: any) => r.id === oats.id),
            oats,
          );
          await mine.tap("Copy or use a template");
          await mine.drawer.getByText(/^Nothing to add/).waitFor();
          await mine.press("Save this week or a day");
          await mine.drawer.getByLabel("Template name").fill("Usual week");
          await mine.press("Save template");
          await mine.drawer.getByText(/Whole week · Nothing to add/).waitFor();
          await page.keyboard.press("Escape");

          // From Today, one tap opens what to cook. The log is private.
          await navigate("Today");
          const meals = page.getByRole("region", { name: "Meals" });
          await meals.getByRole("button", { name: /Dinner.*Shared/ }).click();
          await mine.drawer.getByText("Simmer gently.").waitFor();
          await mine.drawer.getByText("120 g", { exact: true }).waitFor();
          await snapshot("cook-375");
          await mine.press("Log as eaten");
          await mine.press("Save");
          await mine.drawer.waitFor({ state: "hidden" });
          await meals
            .getByRole("button", { name: /Dinner.*Shared · Logged/ })
            .waitFor();
          const eaten = (await read(a)).records.at(-1);
          assert.equal(eaten.body.dish, porridge.id);
          assert.equal(eaten.parent, null);
          assert.equal(eaten.body.portions, 1);
          assert.equal(eaten.body.items[0].quantity, 80);
          const seen = JSON.stringify(await read(b));
          for (const id of [eaten.id, oats.id, "intake-" + day()])
            assert(!seen.includes(id), id);
          await other.reload();
          const row = other
            .getByRole("region", { name: "Meals" })
            .getByRole("button", { name: /Dinner/ });
          assert.match(
            await row.innerText(),
            /0.5 portions · Shared · Not logged/,
          );
          await navigate("Health");
          for (const theme of ["light", "dark"])
            for (const width of [1320, 375]) {
              await page.setViewportSize({ width, height: 900 });
              await page.evaluate(
                (t) => (document.documentElement.dataset.theme = t),
                theme,
              );
              await navigate("Today");
              await navigate("Health");
              await mine.tap("Food");
              for (const view of ["Week", "Groceries"]) {
                await mine.tap(view);
                await page.locator(".weekDays, .groceries").waitFor();
                assert(
                  await page.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                  ),
                );
                await snapshot(`${view.toLowerCase()}-${theme}-${width}`);
              }
            }
          // Holds the next matching request until it is let go.
          const hold = async (
            path: string,
            which: (body: any) => boolean = () => true,
          ) => {
            let release = () => {};
            let arrived = () => {};
            const free = new Promise<void>((done) => (release = done));
            const held = new Promise<void>((done) => (arrived = done));
            let answered = Promise.resolve<unknown>(undefined);
            let taken = false;
            await page.route("**/" + path, async (route) => {
              if (taken || !which(route.request().postDataJSON()))
                return route.continue();
              taken = true;
              arrived();
              await free;
              await route.continue();
            });
            return {
              held,
              release: async () => {
                answered = page.waitForResponse(
                  (r) => taken && r.url().endsWith("/" + path),
                );
                release();
                await answered;
                await page.unroute("**/" + path);
              },
            };
          };
          const put = async (path: string, body: object) =>
            assert.equal((await call(path, body, a)).status, 200, path);

          // A refresh that lands under an open form never hides that the other
          // person changed the same meal.
          await other.getByRole("button", { name: "More" }).click();
          await other
            .getByRole("button", { name: "Health", exact: true })
            .click();
          await theirs.tap("Food");
          await theirs.tap("Week");
          await mine.tap("Week");
          const evening = (p: typeof page) =>
            p
              .getByRole("region", { name: today })
              .getByRole("button", { name: /^Test porridge.*Dinner/ });
          const portions = async () =>
            Object.values(
              (await dishes()).find((d: any) => d.id === porridge.id).body
                .portions,
            );
          const look = await hold("home", (body) => !body.action);
          await look.held;
          await evening(page).click();
          await mine.press("Edit");
          await mine.drawer.getByLabel("Your portions").fill("1.5");
          await evening(other).click();
          await theirs.press("Edit");
          await theirs.drawer.getByLabel("Your portions").fill("2");
          await theirs.press("Save");
          await theirs.drawer.waitFor({ state: "hidden" });
          await look.release();
          await mine.drawer.getByText(/^Changed elsewhere.*user2 2/).waitFor();
          await mine.press("Save");
          await mine.drawer.getByText(/^Conflict/).waitFor();
          assert.deepEqual(await portions(), [1, 2]);
          assert.equal(
            await mine.drawer.getByLabel("Your portions").inputValue(),
            "1.5",
          );
          await snapshot("conflict-375");
          await mine.drawer.getByLabel("Portions for user2").fill("2");
          await mine.press("Save");
          await mine.drawer.waitFor({ state: "hidden" });
          assert.deepEqual(await portions(), [1.5, 2]);

          // Quick taps end on the last one, even if the first arrives last.
          await theirs.tap("Groceries");
          await mine.tap("Groceries");
          const [box, theirBox] = [mine, theirs].map((x) =>
            x.line("Milk").getByRole("checkbox"),
          );
          const milk = async () =>
            (await homeOf(b)).shared.find((s: any) => /milk/.test(s.id)).body
              .done;
          const saved = () =>
            page.waitForResponse((r) => r.url().endsWith("/tick"));
          await Promise.all([saved(), box.check()]);
          const first = await hold("tick");
          await box.uncheck();
          await first.held;
          await Promise.all([saved(), box.check()]);
          await first.release();
          assert.equal(await milk(), true);
          await theirs.list.getByText("1 of 2 bought").waitFor();
          assert(await box.isChecked());
          // The partner's tap after that also outlives a late one.
          const second = await hold("tick");
          await box.uncheck();
          await second.held;
          await Promise.all([saved(), box.check()]);
          await theirBox.uncheck();
          await mine.list.getByText("0 of 2 bought").waitFor();
          await second.release();
          assert.equal(await milk(), false);
          assert(!(await theirBox.isChecked()));
          // A look sent before a tap never puts the old state back.
          const stale = await hold("home", (body) => !body.action);
          await stale.held;
          await Promise.all([saved(), box.check()]);
          await stale.release();
          await theirs.list.getByText("1 of 2 bought").waitFor();
          assert(await box.isChecked());

          // The server saves a tick, but its answer is late. The partner's newer
          // change must win on both phones without another tap or a reload.
          await theirBox.uncheck();
          await mine.list.getByText("0 of 2 bought").waitFor();
          let releaseAnswer = () => {};
          const answerReleased = new Promise<void>(
            (done) => (releaseAnswer = done),
          );
          await page.route("**/tick", async (route) => {
            const response = await route.fetch();
            await answerReleased;
            await route.fulfill({ response });
          });
          await box.check();
          await theirs.list.getByText("1 of 2 bought").waitFor();
          const partnerChangeSeen = page.waitForResponse(
            async (r) =>
              r.url().endsWith("/home") &&
              (await r.json()).home?.shared.some(
                (s: any) => /milk/.test(s.id) && !s.body.done,
              ),
          );
          await theirBox.uncheck();
          await partnerChangeSeen;
          await Promise.all([saved(), releaseAnswer()]);
          await page.unroute("**/tick");
          await mine.list.getByText("0 of 2 bought").waitFor();
          await page.waitForResponse(
            async (r) =>
              r.url().endsWith("/home") && (await r.json()).same === true,
          );
          assert(!(await box.isChecked()));
          assert(!(await theirBox.isChecked()));
          assert.equal(await milk(), false);

          // A logged meal moved to today is not logged today.
          const { id, rev } = await homeOf(a);
          const wrap = {
            kind: "dish",
            id: "wrap",
            archived: false,
            body: {
              ...porridge.body,
              slot: "Snack",
              title: "Test wrap",
              day: day(-1),
            },
          };
          const wrapLog = {
            ...eaten,
            id: "wrap-log",
            body: {
              ...eaten.body,
              day: day(-1),
              title: "Test wrap",
              dish: "wrap",
            },
          };
          await put("share", { home: id, rev, changes: [wrap] });
          await put("track", {
            rev: (await read(a)).rev,
            changes: [wrapLog],
          });
          await put("share", {
            home: id,
            rev: rev + 1,
            changes: [{ ...wrap, body: { ...wrap.body, day: day() } }],
          });
          await page.reload();
          await meals
            .getByRole("button", { name: /Test wrap.*Not logged/ })
            .click();
          await mine.drawer
            .getByRole("button", { name: "Log as eaten" })
            .waitFor();
          assert.equal(await mine.drawer.getByText(/^Logged/).count(), 0);
          await page.keyboard.press("Escape");
          assert.deepEqual(
            (await read(a)).records.find((r: any) => r.id === "wrap-log"),
            wrapLog,
          );
          await navigate("Health");
          await mine.tap("Food");
          await page
            .getByRole("button", { name: "Log Test wrap", exact: true })
            .waitFor();
          await mine.tap("Day before");
          await page
            .getByRole("button", { name: /^Test wrap.*Eaten/ })
            .waitFor();

          // Leaving ends the sharing and keeps the log.
          await mine.tap("Week");
          await mine.tap("Leave household");
          await mine.tap("Leave now");
          await page.getByText("Plan meals together").waitFor();
          assert.equal(await homeOf(a), null);
          assert((await read(a)).records.some((r: any) => r.id === eaten.id));
          assert.equal((await homeOf(b)).members.length, 1);
          await other.context().close();
          await navigate("Today");
        }
        // Simulate the non-demo read contract without touching a production DB.
        await page.route("**/read", async (route) => {
          const response = await route.fetch();
          await route.fulfill({
            response,
            json: { ...(await response.json()), demo: false },
          });
        });
        await page.reload();
        await agenda.getByText(title).waitFor();
        await navigate("Health");
        // Training and food are real everywhere.
        await page.getByRole("region", { name: "Cycling distance" }).waitFor();
        await page.getByRole("region", { name: "Food today" }).waitFor();
        await button("Food").click();
        await page
          .getByText(/^Eaten.*2 portions/)
          .first()
          .waitFor();
        await navigate("Career");
        await referral.waitFor();
      } finally {
        await browser.close();
      }
    }
  } finally {
    proc.kill();
  }
});
