import assert from "node:assert/strict";
import { test } from "node:test";
import { samplePhoto } from "../../scripts/samplePhoto.ts";
import { on } from "../helpers/app.ts";
import { openTwo, sharePorridge } from "../helpers/household.ts";

// As a phone takes it: larger than needed, and with the place in it.
const taken = () => {
  const picture = samplePhoto(2400);
  const place = Buffer.from("Exif\0\0GPSLatitude 12.9716", "latin1");
  const head = Buffer.from([255, 0xe1, 0, place.length + 2]);
  return {
    name: "IMG_0001.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.concat([
      ...[picture.subarray(0, 2), head, place, picture.subarray(2)],
    ]),
  };
};

test("food is logged with a photo, found again, and private", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press, navigate, server } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  await navigate("Health");
  await tap("Food");
  await tap("+ Log other food");
  const file = drawer.getByLabel(/photo/i);
  // Something else first.
  await file.setInputFiles({
    ...{ name: "notes.heic", mimeType: "image/heic" },
    buffer: Buffer.from("no picture"),
  });
  await drawer.getByText(/^This photo cannot be opened here/).waitFor();
  await file.setInputFiles(taken());
  await drawer.getByRole("img", { name: "Chosen photo" }).waitFor();
  // The photo alone is enough.
  await drawer
    .getByRole("combobox", { name: "Meal" })
    .selectOption("Pre-workout");
  await mine.snapshot("log-photo-375");
  await press("Save");
  await closed();
  const [log] = await mine.recordsOf("food");
  assert.equal(log.body.title, "Pre-workout");
  assert.deepEqual(log.body.items, []);
  await page.getByRole("img", { name: "Photo of Pre-workout" }).waitFor();

  // Smaller, and without the place.
  const { rows } = await server.db.query<{
    bytes: Uint8Array;
    small: Uint8Array;
  }>(`SELECT bytes,small FROM photos WHERE id='${log.body.photo}'`);
  const kept = Buffer.from(rows[0].bytes);
  assert(!kept.includes("GPS") && !kept.includes("Exif"));
  const size = await page.evaluate(async (path) => {
    const picture = await createImageBitmap(await (await fetch(path)).blob());
    return [picture.width, picture.height];
  }, "/photo/" + log.body.photo);
  assert.deepEqual(size, [1600, 1200]);
  assert(rows[0].small.length < 64 * 1024);

  // One of an earlier day, with a name.
  await tap("+ Log other food");
  await file.setInputFiles(taken());
  await drawer.getByRole("img", { name: "Chosen photo" }).waitFor();
  await drawer.getByLabel("Title (optional)").fill("Masala dosa");
  await drawer.getByLabel("Date").fill(on(-20));
  await press("Save");
  await closed();

  await navigate("Meals");
  await tap("Photos");
  const photos = page.getByRole("region", { name: "Photos" });
  const list = photos.locator(".photos button");
  await list.nth(1).waitFor();
  await list
    .nth(1)
    .getByRole("img")
    .evaluate((img: HTMLImageElement) => img.decode());
  assert.deepEqual(await list.locator("span:not(.photo)").allTextContents(), [
    "Pre-workout",
    "Masala dosa",
  ]);
  await mine.snapshot("photos-375");
  await photos.getByLabel("Dish or food").fill("dosa");
  await list.nth(1).waitFor({ state: "detached" });
  await photos.getByLabel("Meal").selectOption("Pre-workout");
  await photos.getByText("No photos here.").waitFor();
  await photos.getByLabel("Meal").selectOption("All meals");
  await list.click();
  await drawer.getByRole("img", { name: "Photo of Masala dosa" }).waitFor();
  await mine.snapshot("photo-375");
  // An edit keeps the photo.
  await press("Edit");
  await drawer.getByLabel("Note").fill("With coconut chutney");
  await press("Save");
  await drawer.getByText("With coconut chutney").waitFor();
  const dosa = (await mine.recordsOf("food")).find(
    (f) => f.body.title === "Masala dosa",
  )!;
  assert(dosa.body.photo);

  // The partner has no way to it.
  await theirs.navigate("Meals");
  await theirs.tap("Photos");
  await theirs.page.getByText("No photos here.").waitFor();
  assert.equal(
    await theirs.page.evaluate(
      async (path) => (await fetch(path)).status,
      "/photo/" + dosa.body.photo,
    ),
    404,
  );

  await press("Delete photo");
  await closed();
  await photos.getByText("No photos here.").waitFor();
  const left = async () =>
    (
      await server.db.query("SELECT id FROM photos WHERE id=$1", [
        dosa.body.photo,
      ])
    ).rows.length;
  assert.equal(await left(), 0);

  // Archiving a log says what it takes along.
  await navigate("Health");
  await tap("Food");
  await page.getByRole("button", { name: /^Pre-workout.*Eaten/ }).click();
  await press("Archive food and delete its photo for good");
  await closed();
  const [gone] = await mine.recordsOf("food");
  assert.deepEqual([gone.archived, gone.body.photo], [true, undefined]);
});

test("undoing a one-tap log says that its photo goes too", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, press, server } = mine;
  const plan = page.getByRole("button", { name: /^Test porridge.*19:45/ });
  await mine.openFood("Week");
  await plan.click();
  await press("Log food");
  await drawer.waitFor({ state: "hidden" });
  const [log] = await mine.recordsOf("food");
  const id = "00000000-0000-4000-8000-000000000001";
  await server.db.query(
    "INSERT INTO photos(owner,id,size,small,bytes) VALUES((SELECT owner FROM records WHERE id=$1),$2,1,'x','x')",
    [log.id, id],
  );
  await server.db.query(
    `UPDATE records SET body=body||jsonb_build_object('photo',$2::text) WHERE id=$1`,
    [log.id, id],
  );
  await page.reload();
  await mine.openFood("Week");
  await plan.click();
  await press("Undo and delete its photo for good");
  await drawer.getByRole("button", { name: "Log food", exact: true }).waitFor();
  const { rows } = await server.db.query("SELECT 1 FROM photos WHERE id=$1", [
    id,
  ]);
  assert.equal(rows.length, 0);
});
test("a photo that does not arrive keeps the form, and a lost one the log", async (t) => {
  const [mine] = await openTwo(t);
  const { page, drawer, tap, press, navigate, server } = mine;
  await navigate("Health");
  await tap("Food");
  await tap("+ Log other food");
  await drawer.getByLabel(/photo/i).setInputFiles(taken());
  await drawer.getByRole("img", { name: "Chosen photo" }).waitFor();
  await drawer.getByLabel("Title (optional)").fill("Upma");
  await page.route("**/photo?*", (route) => route.abort());
  await press("Save");
  await drawer.getByText(/^The photo did not arrive/).waitFor();
  assert.equal((await mine.recordsOf("food")).length, 0);
  await page.unroute("**/photo?*");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  const [log] = await mine.recordsOf("food");

  // As after restoring a backup without the photos.
  await server.db.query("DELETE FROM photos WHERE id=$1", [log.body.photo]);
  // An open page still holds the picture, a new one does not.
  await page.reload();
  await navigate("Meals");
  await tap("Photos");
  await page.getByRole("img", { name: "Photo not available" }).waitFor();
  await mine.snapshot("photo-missing-375");
  await page.locator(".photos button").click();
  await press("Edit");
  await drawer.getByLabel("Note").fill("Still here");
  await press("Save");
  await drawer.getByText("Still here").waitFor();
});
