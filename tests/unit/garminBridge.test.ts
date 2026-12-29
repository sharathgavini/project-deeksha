import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const reader = readFileSync("scripts/nas/garmin.mjs", "utf8");
const fixture = `
globalThis.fetch=async(url,init)=>{
if(url!=="http://127.0.0.1:3000/mcp"||init.headers.Authorization!=="Bearer private-fixture")throw Error();
const {name,arguments:args}=JSON.parse(init.body).params;
const recovery=name==="get_recovery_for_date";
if(!recovery&&name!=="get_activities_by_date_range")throw Error();
const data=recovery?{date:args.date,sleep:{sleep_score:85},hrv:{last_night_avg:52},note:"private-fixture"}:{total_matches:1,activities:[{id:123,date:args.start_date,type:"cycling",gps:"private-fixture"}]};
const response=JSON.stringify({id:1,result:{structuredContent:data}});
return recovery?new Response("event: message\\ndata: "+response+"\\n\\n",{headers:{"content-type":"text/event-stream"}}):new Response(response);
};
`;
test("local Garmin bridge reads SSE and JSON, strips private fields and aborts on incomplete responses", () => {
  const run = (mock: string) =>
    spawnSync(process.execPath, ["--input-type=module"], {
      input: mock + reader,
      encoding: "utf8",
      env: {
        ...process.env,
        PORT: "3000",
        MCP_BEARER_TOKEN: "private-fixture",
      },
    });
  const good = run(fixture);
  assert.equal(good.status, 0);
  assert.equal(JSON.parse(good.stdout).days.length, 7);
  assert.doesNotMatch(good.stdout + good.stderr, /private-fixture/);
  const failed = run(fixture.replace("total_matches:1", "total_matches:2"));
  assert.equal(failed.status, 1);
  assert.equal(failed.stdout, "");
});
