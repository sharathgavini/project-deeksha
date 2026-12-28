import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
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
  *to_regclass*) echo "$PHOTO_TABLE"; exit "$SQL_EXIT" ;;
  *"count(*) FROM photos"*) echo "$PHOTO_COUNT" ;;
  *--data-only*--table=public.photos*) cat "$HERE/photos.dump"; exit "$PHOTO_EXIT" ;;
  *pg_dump*--exclude-table-data=public.photos*) printf '%s' "$DUMP"; exit "$DUMP_EXIT" ;;
  *pg_restore*) read -r first; case "$first" in good*) exit 0 ;; *) exit 1 ;; esac ;;
  *) exit 99 ;;
esac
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
            ...{ PHOTO_TABLE: "f", PHOTO_COUNT: "0" },
            ...{ PHOTO_EXIT: "0", SQL_EXIT: "0" },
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

// Made for one test and gone with its folder. The real key is made by the owner
// and never leaves their hands.
const openssl = (cwd: string, line: string) =>
  spawnSync(sh, ["-c", `PATH="/usr/bin:$PATH" && openssl ${line}`], {
    cwd,
    encoding: "buffer",
    maxBuffer: 1 << 26,
    env: { ...process.env, MSYS2_ARG_CONV_EXCL: "*" },
  });
function withPhotos(t: TestContext) {
  const box = nas(t);
  const away = mkdtempSync(join(tmpdir(), "deeksha key "));
  t.after(() => rmSync(away, { recursive: true, force: true }));
  const made = openssl(
    away,
    "req -x509 -newkey rsa:2048 -nodes -days 30 -subj /CN=throwaway -keyout key.pem -out photo-backup.crt",
  );
  assert.equal(made.status, 0, String(made.stderr));
  // Random, as photos are, and with every kind of byte.
  const dump = randomBytes(700_000);
  writeFileSync(join(box.root, "photos.dump"), dump);
  const env = { PHOTO_TABLE: "t", PHOTO_COUNT: "3", PART_BYTES: "300000" };
  return {
    ...box,
    away,
    dump,
    certificate: join(box.root, "photo-backup.crt"),
    run: (args: string[] = [], more = {}) => box.run(args, { ...env, ...more }),
    photos: () => box.names().filter((n) => n.startsWith("photos-")),
  };
}
const parts = (day: string, count = 3) =>
  Array.from(
    { length: count },
    (_, i) =>
      `photos-2026-12-${day}.${String(i).padStart(3, "0")}-of-${String(count).padStart(3, "0")}.cms`,
  );

test("photos go into encrypted parts that only the owner's key opens", (t) => {
  const box = withPhotos(t);
  copyFileSync(join(box.away, "photo-backup.crt"), box.certificate);
  const result = box.run();
  assert.equal(result.status, 0, result.err);
  assert.equal(result.err, "");
  assert.match(
    result.out,
    /Photos written: 3 photos, .* 3 part\(s\), encrypted/,
  );
  assert.deepEqual(box.names(), ["deeksha-2026-12-28.dump", ...parts("28")]);
  const opened = parts("28").map((name) => {
    const bytes = readFileSync(box.path(name));
    for (let at = 0; at < box.dump.length; at += 50_000)
      assert(!bytes.includes(box.dump.subarray(at, at + 32)), "plain text");
    copyFileSync(box.path(name), join(box.away, "part"));
    const plain = openssl(
      box.away,
      "cms -decrypt -binary -inform DER -in part -inkey key.pem",
    );
    assert.equal(plain.status, 0, String(plain.stderr));
    return plain.stdout;
  });
  assert.deepEqual(Buffer.concat(opened), box.dump);
  // Neither another key nor a changed file opens.
  openssl(
    box.away,
    "req -x509 -newkey rsa:2048 -nodes -subj /CN=other -keyout other.pem -out other.crt",
  );
  const other = "cms -decrypt -binary -inform DER -in part -inkey other.pem";
  assert.notEqual(openssl(box.away, other).status, 0);
  const changed = readFileSync(join(box.away, "part"));
  changed[changed.length - 1000] ^= 1;
  writeFileSync(join(box.away, "part"), changed);
  const own = "cms -decrypt -binary -inform DER -in part -inkey key.pem";
  assert.notEqual(openssl(box.away, own).status, 0);
});

test("two sets of photos are kept, whole", (t) => {
  const box = withPhotos(t);
  copyFileSync(join(box.away, "photo-backup.crt"), box.certificate);
  for (const name of [...parts("25", 4), ...parts("26"), ...parts("27", 2)])
    box.add(name, 1);
  // From a run earlier today, when there were more.
  for (const name of parts("28", 5)) box.add(name, 1);
  box.add("photos-unfinished.part-000", 1);
  box.add("photos-2026-12-01 copy.cms", 900);
  const plan = box.run(["--dry-run"]);
  assert.equal(plan.out.match(/Would delete/g)?.length, 7);
  const result = box.run();
  assert.equal(result.status, 0, result.err);
  assert.deepEqual(box.photos(), [
    "photos-2026-12-01 copy.cms",
    ...parts("27", 2),
    ...parts("28"),
  ]);
});

test("without a usable certificate everything but the photos is backed up", (t) => {
  const box = withPhotos(t);
  for (const name of parts("26")) box.add(name, 1);
  const expect = (reason: RegExp, more = {}) => {
    const result = box.run([], more);
    assert.equal(result.status, 75, result.err);
    assert.match(result.out, /Backup written/);
    assert.doesNotMatch(result.out, /Photos written/);
    assert.match(result.err, /WARNING: PHOTOS ARE NOT BACKED UP/);
    assert.match(result.err, reason);
    assert.deepEqual(box.photos(), parts("26"));
  };
  expect(/photo-backup\.crt is missing/);
  writeFileSync(box.certificate, "something else");
  expect(/is no certificate/);
  copyFileSync(join(box.away, "key.pem"), box.certificate);
  expect(/holds a private key/);
  copyFileSync(join(box.away, "photo-backup.crt"), box.certificate);
  expect(/Writing them failed/, { PHOTO_EXIT: "1" });
  expect(/did not answer/, { SQL_EXIT: "2" });
});

test("an app without photos needs no certificate", (t) => {
  const box = withPhotos(t);
  for (const none of [{ PHOTO_TABLE: "f" }, { PHOTO_COUNT: "0" }]) {
    const result = box.run([], none);
    assert.deepEqual([result.status, result.err], [0, ""]);
  }
  assert.deepEqual(box.names(), ["deeksha-2026-12-28.dump"]);
});
