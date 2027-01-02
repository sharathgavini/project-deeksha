import assert from "node:assert/strict";
import { after, type TestContext } from "node:test";
import type { Browser, Page } from "@playwright/test";
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Kind, Rec } from "../../src/contracts/records.ts";
import { shift } from "../../web/shared/dates.ts";
import { launchBrowser } from "./browser.ts";
import { startServer, type Server } from "./server.ts";

// Every page believes that it is ten in the morning on this day. Another day
// can be tried with TEST_DAY=2026-12-31.
export const today = process.env.TEST_DAY || "2026-03-18";
export const on = (days = 0) => shift(today, days);

// One server and one browser for each test file, started by its first test.
let server: Promise<Server> | undefined;
let browser: Promise<Browser> | undefined;
let people = 0;
const start = () =>
  Promise.all([(server ??= startServer()), (browser ??= launchBrowser())]);
// When one of them did not start, the other still has to stop.
after(() =>
  Promise.allSettled([
    browser?.then((it) => it.close()),
    server?.then((it) => it.stop()),
  ]),
);

// Opens what is folded away under this name, if it is shut.
export async function unfold(page: Page, name: string | RegExp) {
  const summary = page.locator("summary:visible", { hasText: name }).last();
  await summary.waitFor();
  const open = await summary.evaluate(
    (el) => (el.parentElement as HTMLDetailsElement).open,
  );
  if (!open) await summary.click();
}

const otherLook = "Another button changed: ";
// In every test, on every screen: a tap that saves something changes the look of
// no other button. Compares each with what it was at the tap.
function watchLooks(report: string) {
  const lookOf = (el: Element) => {
    const s = getComputedStyle(el);
    return [
      ...[s.color, s.backgroundColor, s.borderColor, s.opacity],
      ...[s.textDecorationLine, s.paddingLeft, s.paddingRight],
    ].join(" ");
  };
  // What an element says about itself. When that changed, so may its look.
  const stateOf = (el: Element) =>
    el.className +
    ["pressed", "expanded", "current", "checked", "selected"]
      .map((name) => el.getAttribute("aria-" + name))
      .join();
  let looks = new Map<Element, [look: string, state: string]>();
  let tapped: Element | null = null;
  const note = (e: Event) => {
    if (document.body.hasAttribute("data-saving")) return;
    const at = e.target as Element;
    tapped =
      (e as SubmitEvent).submitter ??
      at.closest?.("button, label") ??
      at.closest?.("form")?.querySelector("button.primary") ??
      at;
    looks = new Map(
      [...document.querySelectorAll("button, label.addPhoto")]
        .filter((el) => !el.matches(":hover"))
        .map((el) => [el, [lookOf(el), stateOf(el)]]),
    );
  };
  for (const type of ["pointerdown", "keydown", "click", "submit", "change"])
    addEventListener(type, note, true);
  const check = () => {
    if (!document.body?.hasAttribute("data-saving")) return;
    for (const [el, [look, state]] of looks)
      if (
        el.isConnected &&
        el !== tapped &&
        !el.matches(":hover") &&
        stateOf(el) === state &&
        lookOf(el) !== look
      ) {
        looks.delete(el);
        const nameOf = (it: Element | null) =>
          it?.getAttribute("aria-label") || it?.textContent;
        console.log(
          `${report}${nameOf(el)}, after ${nameOf(tapped)}: ${look} > ${lookOf(el)}`,
        );
      }
  };
  new MutationObserver(check).observe(document, {
    ...{ subtree: true, childList: true, attributes: true },
    attributeFilter: ["disabled", "data-saving"],
  });
}

type Seed = {
  width?: number;
  // A phone: fingers only, nothing that hovers.
  touch?: boolean;
  // Leaves the sign-in form open.
  signedOut?: boolean;
  // Saved before the page opens.
  items?: Item[];
  modes?: Data["modes"];
  records?: Rec[];
};
// Signs a new person in, in a browser context of their own, and opens the app.
export async function openApp(t: TestContext, seed: Seed = {}) {
  const [server, browser] = await start();
  const name = "person" + ++people;
  const cookie = await server.join(name);
  // A request that has to succeed.
  const send = async (path: string, body: object) => {
    const answer = await server.call(path, body, cookie);
    assert.equal(answer.status, 200, path);
    return answer.json();
  };
  const read = () => server.read(cookie);
  if (seed.items || seed.modes)
    await send("save", {
      rev: 0,
      data: { items: seed.items ?? [], modes: seed.modes ?? {} },
      ...(seed.records && { changes: seed.records }),
    });
  else if (seed.records) await send("track", { rev: 0, changes: seed.records });

  const context = await browser.newContext({
    viewport: { width: seed.width ?? 1320, height: 900 },
    ...(seed.touch && { hasTouch: true, isMobile: true }),
  });
  const [key, value] = cookie.split("=");
  if (!seed.signedOut)
    await context.addCookies([{ name: key, value, url: server.origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.clock.setFixedTime(new Date(today + "T10:00:00+05:30"));
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (line) => {
    if (line.text().startsWith(otherLook)) problems.push(line.text());
  });
  await page.addInitScript(watchLooks, otherLook);
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, []);
  });

  const button = (label: string | RegExp) =>
    page.getByRole("button", { name: label, exact: true });
  const agenda = page.getByRole("region", { name: "Agenda" });
  await page.goto(server.origin);
  if (!seed.signedOut) await agenda.waitFor();
  return {
    server,
    name,
    cookie,
    page,
    agenda,
    drawer: page.getByRole("dialog"),
    button,
    send,
    read,
    recordsOf: async <K extends Kind>(kind: K) =>
      (await read()).records.filter((r) => r.kind === kind) as Rec<K>[],
    itemsOf: async () => (await read()).data?.items ?? [],
    // Opens an area from the dock, or from the More menu of a phone.
    navigate: async (area: string) => {
      // A screen can have a button with the name of another one.
      const link = page
        .locator("nav, dialog footer")
        .getByRole("button", { name: area, exact: true });
      await button("More").waitFor();
      if (!(await link.isVisible())) await button("More").click();
      await link.click();
      // The new screen comes a moment later, as the old one fades into it.
      await page.waitForFunction(
        () => !document.documentElement.matches(":active-view-transition"),
      );
    },
    // Saves one entry as another device of the same person would.
    elsewhere: async (change: (items: Item[]) => object) => {
      const { rev, data } = await read();
      assert(data);
      const items = [change(data.items)];
      await send("save", { rev, data: { items, modes: {} } });
    },
    // Nothing may be wider than the screen, nor than an open drawer. UI_EVIDENCE names a folder that
    // also gets a picture.
    snapshot: async (picture: string) => {
      const wide = await page.evaluate(
        () =>
          document.documentElement.scrollWidth > innerWidth ||
          [...document.querySelectorAll("dialog[open]")].some(
            (el) => el.scrollWidth > el.clientWidth,
          ),
      );
      assert(!wide, picture + " is too wide");
      // No word leaves its button, unless it is cut on purpose. The dock of a computer
      // shows its names on hover. Measured by the words, since the mark that
      // slides between choices counts in the scroll width.
      const cut = await page
        .locator("button:visible:not(.dock *)")
        .evaluateAll((all) =>
          all
            .filter((b) => {
              if (
                getComputedStyle(b).textOverflow === "ellipsis" ||
                [...b.querySelectorAll("*")].some(
                  (el) => getComputedStyle(el).overflowX === "hidden",
                )
              )
                return false;
              const words = document.createRange();
              words.selectNodeContents(b);
              const [inner, outer] = [words, b].map((x) =>
                x.getBoundingClientRect(),
              );
              return (
                inner.width > 0 &&
                (inner.left < outer.left - 1 || inner.right > outer.right + 1)
              );
            })
            .map((b) => b.textContent),
        );
      assert.deepEqual(cut, [], picture + " cuts a button");
      if (process.env.UI_EVIDENCE)
        await page.screenshot({
          path: process.env.UI_EVIDENCE + "/" + picture + ".png",
        });
    },
    // A finger needs 44 pixels each way. Wait for finite screen/tap transitions
    // so mid-animation transforms do not distort measured button sizes.
    smallTargets: async (selector: string) => {
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter(
              (a) =>
                a.effect?.getComputedTiming().iterations !==
                Number.POSITIVE_INFINITY,
            )
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      return page.locator(selector).evaluateAll((all) =>
        all
          .filter((el) => {
            const { width, height } = el.getBoundingClientRect();
            return width > 0 && height > 0 && (width < 44 || height < 44);
          })
          .map((el) => el.getAttribute("aria-label") || el.textContent),
      );
    },
  };
}
export type App = Awaited<ReturnType<typeof openApp>>;
