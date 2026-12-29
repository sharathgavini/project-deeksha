import assert from "node:assert/strict";
import { test } from "node:test";
import {
  instructions,
  readNas,
  receiveCommand,
} from "../../scripts/nas/bundle.ts";

const nas = { address: "192.0.2.1", port: 18999, folder: "/mnt/pool/deeksha" };
const sha = "a".repeat(64);

test("only plain NAS settings get into the commands", () => {
  assert.deepEqual(readNas(JSON.stringify({ ...nas, more: 1 })), nas);
  for (const bad of [
    { ...nas, address: "nas.example; reboot" },
    { ...nas, port: 80 },
    { ...nas, folder: "/mnt/pool/$(id)" },
    { ...nas, folder: "/mnt/a b" },
    { ...nas, folder: "/" },
  ])
    assert.throws(() => readNas(JSON.stringify(bad)), /plain address/);
});

test("the pasted command is one line that any shell reads the same way", () => {
  const line = receiveCommand(nas, sha);
  assert(!/[\n!`$\\]/.test(line));
  // Python stands between two single quotes, and there are no others.
  assert.equal(line.split("'").length, 3);
  assert(line.includes(sha) && line.includes('("192.0.2.1",18999)'));
  // Nothing of the bundle runs before its checksum was right.
  assert(line.indexOf("sys.exit(0 if ok else 1)") < line.indexOf("tar -xf"));
  const text = instructions(nas, "abc1234", sha);
  assert(text.includes(line) && text.includes("deploy.sh rollback"));
});
