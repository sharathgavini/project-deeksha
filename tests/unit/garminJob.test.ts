import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const windows = process.platform === "win32";
const bash = windows
  ? resolve(
      execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim(),
      "../../../usr/bin/bash.exe",
    )
  : "bash";
test("NAS setup never imports until bound, fills exact weeks and stops at the first failure", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "garmin-job-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const file of ["garmin.sh", "garmin.mjs"])
    copyFileSync("scripts/nas/" + file, join(cwd, file));
  const stub = (name: string, body: string) =>
    writeFileSync(join(cwd, name), "#!/bin/bash\n" + body + "\n", {
      mode: 0o700,
    });
  stub("flock", 'test -z "$LOCKED"');
  stub(
    "docker",
    `case "$*" in
 *GARMIN_FROM=*) cat >/dev/null; echo "$*" >> ranges; [[ "$*" != *"$BAD"* ]] || exit 1; echo 'sample-packet';;
 *importGarmin.ts*) read -r packet && [[ "$packet" = sample-packet ]] && echo ok >> imports;;
 *deeksha-app-1*) test -z "$WRONG";;
 *garmin-mcp*) exit 0;;
 *) exit 2;;
 esac`,
  );
  const run = (args: string[], env = {}) =>
    spawnSync(
      bash,
      [
        "-c",
        'export PATH="$PWD:/usr/bin:/bin"; exec bash garmin.sh "$@"',
        "test",
        ...args,
      ],
      { cwd, encoding: "utf8", env: { ...process.env, BAD: "never", ...env } },
    );
  const binds = ["bind", "7", "rider"];
  const initial = run(["check"]);
  assert.equal(initial.status, 0, initial.stderr);
  assert.notEqual(run(["sync"]).status, 0);
  assert.notEqual(run(binds, { WRONG: "1" }).status, 0);
  assert.equal(run(binds).status, 0);
  assert.notEqual(run(["bind", "8", "other"]).status, 0);
  for (const e of [{ WRONG: "yes" }, { LOCKED: "yes" }])
    assert.notEqual(run(["sync"], e).status, 0);
  for (const d of ["2024-02-31", "2025-03-01", "x", "2024-2-1"])
    assert.notEqual(run(["fill", d, "2024-03-01"]).status, 0);
  assert.equal(existsSync(join(cwd, "ranges")), false);
  const fill = ["fill", "2024-02-24", "2024-03-10"];
  const interrupted = run(fill, { BAD: "2024-03-02" });
  assert.notEqual(interrupted.status, 0);
  assert.match(interrupted.stderr, /2024-03-02/);
  const count = () =>
    readFileSync(join(cwd, "imports"), "utf8").trim().split("\n").length;
  assert.equal(count(), 1);
  const result = run(fill);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(count(), 4);
  const ranges = readFileSync(join(cwd, "ranges"), "utf8").trim().split("\n");
  assert.equal(ranges.length, 5);
  assert.match(ranges[2], /FROM=2024-02-24.*TO=2024-03-01/);
  assert.match(ranges[4], /FROM=2024-03-09.*TO=2024-03-10/);
  assert.equal(run(["sync"]).status, 0);
  assert.equal(count(), 5);
});
