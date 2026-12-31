import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "../helpers/database.ts";
import { purgeRoute } from "../../src/planning/purge.ts";

test("purge requires a current removed entry and clears only its own attachments", async (t) => {
  const { db, query } = await openStore();
  t.after(() => db.close());
  await query("INSERT INTO users(name) VALUES ('a'),('b')");
  await query(`INSERT INTO entries(owner,id,title,area,day,at_time,status,note,removed) VALUES
(1,'one','First','Health','','','Pending','','2026-01-01'),
(1,'two','Active','Health','','','Pending','',NULL),
(2,'one','Other','Health','','','Pending','','2026-01-01')`);
  await query(`INSERT INTO records(owner,kind,id,parent_kind,parent,archived,body) VALUES
(1,'plan','a',NULL,NULL,true,'{"entry":"one"}'),
(1,'progress','p','plan','a',false,'{}'),
(1,'ride','r',NULL,NULL,false,'{"entry":"one","km":5}'),
(1,'studyPlan','s',NULL,NULL,false,'{"sessions":["one","two"],"away":["one"]}'),
(2,'plan','a',NULL,NULL,false,'{"entry":"one"}')`);
  const purge = purgeRoute(query);
  assert.deepEqual(await purge("1", { id: "two", rev: 0 }), [409]);
  assert.deepEqual(await purge("1", { id: "one", rev: 1 }), [409]);
  assert.deepEqual(await purge("1", { id: "one", rev: 0 }), [200, { rev: 1 }]);
  assert.deepEqual(await purge("1", { id: "one", rev: 1 }), [409]);
  assert.deepEqual(await query("SELECT title FROM entries ORDER BY title"), [
    { title: "Active" },
    { title: "Other" },
  ]);
  assert.deepEqual(
    await query("SELECT body FROM records ORDER BY owner,kind"),
    [
      { body: { entry: "", km: 5 } },
      { body: { sessions: ["two"], away: [] } },
      { body: { entry: "one" } },
    ],
  );
});
