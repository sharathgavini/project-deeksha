import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";

const windows = process.platform === "win32";
const script = resolve("scripts/backup.sh");
// Git for Windows brings the shell. It is not always on the PATH.
const sh = windows
  ? resolve(
      execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim(),
      "../../../usr/bin/sh.exe",
    )
  : "sh";

// Stands in for docker: a readable archive is a file that starts with "good".
const docker = `#!/bin/sh
case "$*" in
  *pg_dump*) printf '%s' "$DUMP"; exit "$DUMP_EXIT" ;;
  *pg_restore*) read -r first; case "$first" in good*) exit 0 ;; *) exit 1 ;; esac ;;
esac
exit 99
`;
const date = `#!/bin/sh
case "$1" in +%F) echo "$DAY" ;; +%u) echo "$WEEKDAY" ;; esac
`;

function nas(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "deeksha backup "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const backups = join(root, "backups");
  mkdirSync(backups);
  mkdirSync(join(root, "bin"));
  writeFileSync(join(root, "compose.yaml"), "");
  for (const [name, body] of Object.entries({ docker, date })) {
    writeFileSync(join(root, "bin", name), body);
    chmodSync(join(root, "bin", name), 0o755);
  }
  copyFileSync(script, join(root, "backup.sh"));
  return {
    root,
    // A higher age is older.
    add(name: string, age: number, content = "good") {
      writeFileSync(join(backups, name), content);
      const when = new Date(Date.UTC(2026, 11, 28) - age * 3_600_000);
      utimesSync(join(backups, name), when, when);
    },
    path: (name: string) => join(backups, name),
    names: () => readdirSync(backups).toSorted(),
    run(args: string[] = [], env: Record<string, string> = {}, cwd = root) {
      const result = spawnSync(
        sh,
        [
          "-c",
          'cd "$HERE" && PATH="$PWD/bin:/usr/bin:$PATH" && cd "$CWD" && exec sh "$@"',
          "sh",
          join(root, "backup.sh").replaceAll("\\", "/"),
          ...args,
        ],
        {
          encoding: "utf8",
          env: {
            ...process.env,
            HERE: root.replaceAll("\\", "/"),
            CWD: cwd.replaceAll("\\", "/"),
            DUMP: "good new",
            DUMP_EXIT: "0",
            DAY: "2026-12-28",
            WEEKDAY: "1",
            ...env,
          },
        },
      );
      return {
        status: result.status,
        out: result.stdout,
        err: result.stderr,
      };
    },
  };
}

function days(count: number, prefix: string) {
  return Array.from(
    { length: count },
    (_, index) =>
      `${prefix}-2026-12-${String(index + 1).padStart(2, "0")}.dump`,
  );
}

test("a nightly backup keeps seven days and four Sundays", (t) => {
  const box = nas(t);
  for (const name of [...days(9, "deeksha"), ...days(5, "weekly")])
    box.add(name, 1);
  const sunday = box.run([], { WEEKDAY: "7" }, tmpdir());
  assert.equal(sunday.status, 0, sunday.err);
  assert.equal(sunday.err, "");
  assert.match(sunday.out, /Backup written: deeksha-2026-12-28\.dump/);
  assert.deepEqual(box.names(), [
    ...days(9, "deeksha").slice(3),
    "deeksha-2026-12-28.dump",
    ...days(5, "weekly").slice(2),
    "weekly-2026-12-28.dump",
  ]);
  assert.equal(
    readFileSync(box.path("deeksha-2026-12-28.dump"), "utf8"),
    "good new",
  );
  if (!windows)
    assert.equal(
      statSync(box.path("deeksha-2026-12-28.dump")).mode & 0o777,
      0o600,
    );
});

test("a backup that fails or cannot be read deletes nothing", (t) => {
  const box = nas(t);
  const before = [
    "before-aaaaaaa.dump",
    "before-bbbbbbb.dump",
    "before-ccccccc.dump",
    ...days(9, "deeksha"),
    ...days(6, "weekly"),
  ];
  for (const name of before) box.add(name, 1);
  const failed = box.run([], { DUMP_EXIT: "4" });
  assert.equal(failed.status, 4);
  const damaged = box.run([], { DUMP: "bad" });
  assert.equal(damaged.status, 1);
  for (const result of [failed, damaged])
    assert.doesNotMatch(result.out, /Backup written|Deleted/);
  assert.deepEqual(
    box.names().filter((name) => name !== "unfinished"),
    before,
  );
});

test("the two newest rollback copies stay, by time and for every name", (t) => {
  const box = nas(t);
  box.add("before-fffffff.dump", 9);
  box.add("before-1111111-20261228-101500-AbC123", 1);
  box.add("before-0000000.dump", 2);
  box.add("before-91574f2-7BVJYG", 3);
  box.add(`before-${"a".repeat(40)}`, 4);
  const result = box.run(["--rotate-only"]);
  assert.equal(result.status, 0, result.err);
  assert.equal(result.err, "");
  assert.deepEqual(box.names(), [
    "before-0000000.dump",
    "before-1111111-20261228-101500-AbC123",
  ]);
});

test("files that are not rotated backups are never touched", (t) => {
  const box = nas(t);
  const others = [
    "before-91574f2 copy.dump",
    "before-91574f2.dump.sha256",
    "before-abc.dump",
    `before-${"a".repeat(41)}`,
    "before-launch.dump",
    "deeksha-2026-12-01 copy.dump",
    "deeksha-restored.dump",
    "restored-2026-12-01.dump",
    "synthetic-2026-12-01.dump",
    "weekly-old.dump",
  ];
  for (const name of others) box.add(name, 900);
  mkdirSync(box.path("before-ddddddd"));
  const kept = [...days(7, "deeksha"), "before-1111111", "before-2222222"];
  for (const name of kept) box.add(name, 1);
  box.add("before-3333333", 5);
  const result = box.run(["--rotate-only"]);
  assert.equal(result.status, 0, result.err);
  assert.deepEqual(
    box.names(),
    [...others, ...kept, "before-ddddddd"].toSorted(),
  );
});

test("a link is neither followed nor removed", { skip: windows }, (t) => {
  const box = nas(t);
  box.add("target", 900);
  symlinkSync("target", box.path("before-eeeeeee"));
  for (const name of ["before-1111111", "before-2222222", "before-3333333"])
    box.add(name, 1);
  assert.equal(box.run(["--rotate-only"]).status, 0);
  assert.equal(existsSync(box.path("before-eeeeeee")), true);
  assert.equal(existsSync(box.path("target")), true);
  assert.equal(box.names().length, 4);
});

test("unreadable rollback copies do not count and are kept with a warning", (t) => {
  const box = nas(t);
  box.add("before-1111111", 1, "bad");
  box.add("before-2222222", 2);
  box.add("before-3333333", 3);
  box.add("before-4444444", 4);
  const result = box.run(["--rotate-only"]);
  assert.equal(result.status, 0);
  assert.match(result.err, /WARNING.*before-1111111/);
  assert.deepEqual(box.names(), [
    "before-1111111",
    "before-2222222",
    "before-3333333",
  ]);
});

test("nothing is deleted while fewer than two rollback copies are readable", (t) => {
  const box = nas(t);
  box.add("before-1111111", 1, "bad");
  box.add("before-2222222", 2);
  box.add("before-3333333", 3, "");
  const result = box.run(["--rotate-only"]);
  assert.equal(result.status, 0);
  assert.match(result.err, /WARNING.*nothing deleted/i);
  assert.equal(box.names().length, 3);
  const one = nas(t);
  one.add("before-2222222", 2);
  const quiet = one.run(["--rotate-only"]);
  assert.deepEqual([quiet.status, quiet.err], [0, ""]);
  assert.equal(one.names().length, 1);
});

test("a dry run names what would go and changes nothing", (t) => {
  const box = nas(t);
  for (const name of days(8, "deeksha")) box.add(name, 1);
  for (const [index, name] of ["1111111", "2222222", "3333333"].entries())
    box.add(`before-${name}`, index);
  const before = box.names();
  const result = box.run(["--dry-run"], { DUMP_EXIT: "4", LIMIT_BYTES: "1" });
  assert.equal(result.status, 0, result.err);
  assert.deepEqual(result.out.trim().split(/\r?\n/), [
    "Would delete backups/deeksha-2026-12-01.dump",
    "Would delete backups/before-3333333",
  ]);
  assert.deepEqual(box.names(), before);
});

test("too much in the folder warns with its own exit code and keeps the backup", (t) => {
  const box = nas(t);
  box.add("synthetic big.dump", 1, "x".repeat(5000));
  const over = box.run([], { LIMIT_BYTES: "5007" });
  assert.equal(over.status, 75);
  assert.match(over.out, /Backup written/);
  assert.match(over.err, /WARNING.*5008 bytes/);
  assert.match(over.err, /5000 .*synthetic big\.dump/);
  assert.equal(existsSync(box.path("deeksha-2026-12-28.dump")), true);
  assert.equal(box.run([], { LIMIT_BYTES: "5008" }).status, 0);
});

test("the folder can be named, and a wrong folder or option stops", (t) => {
  const box = nas(t);
  const other = nas(t);
  for (const name of days(8, "deeksha")) other.add(name, 1);
  const folder = other.root.replaceAll("\\", "/");
  assert.equal(box.run(["--rotate-only", folder]).status, 0);
  assert.equal(other.names().length, 7);
  rmSync(join(box.root, "compose.yaml"));
  for (const args of [[], ["--rotate-only"], ["--rotate"]]) {
    const result = box.run(args);
    assert.equal(result.status, 2, args.join());
    assert.notEqual(result.err, "");
  }
  assert.deepEqual(box.names(), []);
});
