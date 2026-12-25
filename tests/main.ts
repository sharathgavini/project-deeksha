import { test } from "node:test";
import assert from "node:assert/strict";
import { routine, adjust, defaults, templates, endTime } from "../web/plan.ts";
import { spawn } from "node:child_process";
import { once } from "node:events";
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
        await page.getByText("No entries for this day.").waitFor();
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
          await drawer.getByText("System design", { exact: true }).waitFor();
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
        await page.getByRole("button", { name: "Career entries" }).click();
        await page.getByText("+ New entry").waitFor();
        await page.getByRole("button", { name: "More" }).click();
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Health" })
          .click();
        const trend = page.getByRole("region", { name: "Cycling distance" });
        await trend.getByText("0 km", { exact: true }).waitFor();
        await trend.getByText("Not logged", { exact: true }).waitFor();
        await snapshot("health-mobile");
        const addMeal = page.getByRole("button", { name: "Log meal" });
        await addMeal.click();
        const meal = page.getByRole("dialog", { name: "Log meal" });
        await meal.getByLabel("Food").fill("Oat milk");
        await meal.getByLabel("Quantity").fill("0");
        await meal.getByRole("combobox", { name: "Unit" }).selectOption("ml");
        const saveMeal = meal.getByRole("button", { name: "Save meal" });
        await saveMeal.click();
        await meal.getByRole("alert").waitFor();
        await meal.getByLabel("Quantity").fill("125.5");
        assert.equal(await meal.getByRole("alert").count(), 0);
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
        const portion = page.getByText("125.5 ml", { exact: true });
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
        await portion.waitFor();

        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        const navigate = async (name: string) => {
          if (!(await button(name).isVisible())) await button("More").click();
          await button(name).click();
        };
        for (const width of [375, 768, 1320]) {
          await page.setViewportSize({ width, height: 900 });
          for (const screen of ["Today", "Career", "Health"]) {
            await navigate(screen);
            if (screen === "Today") await agenda.getByText(title).waitFor();
            if (screen === "Career") await referral.waitFor();
            if (screen === "Health") await portion.waitFor();
            const active = page.locator("nav:visible [aria-current]");
            assert.equal(
              (await active.innerText()).trim(),
              width <= 850 && screen !== "Today" ? "More" : screen,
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
        await page.setViewportSize({ width: 1320, height: 900 });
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
        for (const area of ["Career", "Health"]) {
          assert.equal(await button(area).count(), 0);
          await navigate(area);
          await button("+ New entry").waitFor();
          assert.equal(await button(area + " entries").count(), 0);
          assert.equal(
            await page.getByText(/Northstar|Cycling distance/).count(),
            0,
          );
        }
      } finally {
        await browser.close();
      }
    }
  } finally {
    proc.kill();
  }
});
