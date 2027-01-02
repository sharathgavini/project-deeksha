import { openTwo } from "../helpers/household.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today, on, unfold } from "../helpers/app.ts";

test("move a component with a private receipt, retain service history and find its decision", async (t) => {
  const { page, navigate, button, server, cookie, read } = await openApp(t, {
    width: 390,
  });
  await navigate("Life");
  const fill = (name: string, v: string) =>
    page.getByLabel(name, { exact: true }).fill(v);
  const save = async () => {
    await button("Save").click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  };
  for (const title of ["Road bike", "Gravel bike", "Wheelset"]) {
    await unfold(page, "+ Add to Life");
    await button("+ Asset").click();
    await fill("Asset name", title);
    if (title === "Wheelset") {
      await page
        .getByRole("combobox", { name: "Part of" })
        .selectOption({ label: "Road bike" });
      await fill("Move date", on(-7));
      await page.getByLabel(/Private receipt/).setInputFiles({
        name: "purchase.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\nSynthetic\n%%EOF"),
      });
      await button("Unlink").waitFor();
    }
    await save();
  }
  const wheel = page
    .locator(".life article")
    .filter({ has: page.getByRole("heading", { name: "Wheelset" }) });
  await wheel.getByText("Log service").click();
  await fill("Service performed", "True rim");
  await fill("Next service date", today);
  await save();
  await wheel.getByText("Service due").waitFor();
  await wheel.getByText("Edit asset").click();
  await page
    .getByRole("combobox", { name: "Part of" })
    .selectOption({ label: "Gravel bike" });
  await save();
  await unfold(page, "+ Add to Life");
  await button("+ Decision").click();
  await fill("Decision", "Swap hubs");
  await fill("Reasons", "Salt buildup");
  await page.getByLabel("Linked asset").selectOption({ label: "Wheelset" });
  await save();
  await page.reload();
  await navigate("Life");
  await wheel.locator("summary").click();
  await wheel.getByText(/True rim/).waitFor();
  await wheel.getByText(/Gravel bike/).waitFor();
  await wheel.getByText(/Road bike/).waitFor();
  const href = await wheel
    .getByRole("link", { name: "purchase.pdf" })
    .getAttribute("href");
  assert.ok(href);
  const file = await page.request.get(new URL(href, page.url()).href);
  assert.equal(file.status(), 200);
  assert.equal(file.headers()["content-disposition"], "attachment");
  const stranger = await server.join("otherlife");
  const access = await fetch(new URL(href, page.url()), {
    headers: { Cookie: stranger },
  });
  assert.equal(access.status, 404);
  const account = await read();
  const bikes = await page.locator(".life article h3").allTextContents();
  assert.ok(bikes.includes("Wheelset"));
  const result = await server.call(
    "track",
    {
      rev: account.rev,
      changes: [
        {
          id: "loop",
          kind: "asset",
          parent: null,
          archived: false,
          body: {
            title: "Self",
            tag: "",
            owner: "",
            location: "",
            serial: "",
            condition: "",
            purchase: "",
            price: "",
            warranty: "",
            retired: "",
            files: [],
            meter: null,
            unit: "km",
            moves: [{ day: today, parent: "loop" }],
          },
        },
      ],
    },
    cookie,
  );
  assert.equal(result.status, 400);
  await fill("Find Life records", "salt buildup");
  await page.getByText("Swap hubs").waitFor();
  assert.equal(await wheel.count(), 0);
});

test("only explicit lists cross household accounts", async (t) => {
  const [a, b] = await openTwo(t);
  await a.send("home", { action: "start" });
  const { code } = await a.send("home", { action: "invite" });
  await b.send("home", { action: "join", code });
  await a.page.reload();
  await a.navigate("Life");
  await unfold(a.page, "+ Add to Life");
  await a.button("+ Personal plan").click();
  await a.page.getByRole("dialog").getByLabel("Name").fill("Private trip");
  await a.button("Save").click();
  await a.page.getByText("Private trip").waitFor();
  await unfold(a.page, "+ Add to Life");
  await a.button("+ Shared list").click();
  await a.page.getByLabel("List name").fill("Packing");
  await a.page.getByLabel("One item per line").fill("Umbrella");
  await a.button("Save for household").click();
  await a.page.getByText("Packing").waitFor();
  await b.page.reload();
  await b.navigate("Life");
  await b.page.getByLabel("Umbrella").click();
  await b.page
    .getByRole("checkbox", { name: "Umbrella", checked: true })
    .waitFor();
  assert.equal(await b.page.getByText("Private trip").count(), 0);
  await a.page.reload();
  await a.navigate("Life");
  await a.page
    .getByRole("checkbox", { name: "Umbrella", checked: true })
    .waitFor();
});
