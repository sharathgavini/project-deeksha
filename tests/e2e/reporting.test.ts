import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";

test("weekly targets, additive preview, explicit confirmation and duplicate skip on a phone", async (t) => {
  const { page, navigate, button, drawer, itemsOf, recordsOf } = await openApp(
    t,
    { width: 390, touch: true },
  );
  await navigate("Progress");
  await button("Review").click();
  await button("Set weekly targets").click();
  await drawer.getByLabel(/Cycling/).fill("75");
  await button("Save").click();
  await button("Edit targets").waitFor();
  assert.equal((await recordsOf("weeklyTarget"))[0].body.targets.cycling, 75);
  await page.getByText("Import or restore data").click();
  const file = {
    name: "today.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        items: [
          {
            id: "legacy",
            title: "Before",
            date: today,
            time: "",
            note: "",
            area: "Planner",
            status: "Pending",
          },
        ],
      }),
    ),
  };
  const choose = () => page.getByLabel("JSON export").setInputFiles(file);
  await choose();
  await button("Confirm import").waitFor();
  assert.equal((await itemsOf()).length, 0);
  await button("Confirm import").click();
  await button("Reload account").click();
  await navigate("Progress");
  await button("Review").click();
  assert.equal((await itemsOf())[0].title, "Before");
  await page.getByText("Import or restore data").click();
  await choose();
  await page.getByText(/0 new rows/).waitFor();
  assert.equal(await button("Confirm import").count(), 0);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
});
