import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  instructions,
  macSender,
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

test(
  "what a Mac sends is taken, checked and started by the pasted command",
  {
    skip: process.platform === "win32",
  },
  async (t) => {
    const root = realpathSync(
      mkdtempSync(path.join(tmpdir(), "deeksha-send-")),
    );
    t.after(() => rmSync(root, { recursive: true }));
    const [app, folder] = [path.join(root, "app"), path.join(root, "release")];
    for (const place of [app, folder]) mkdirSync(place);
    writeFileSync(path.join(app, "compose.yaml"), "");
    // Stands in for deploy.sh, so that nothing of Docker runs.
    writeFileSync(path.join(folder, "deploy.sh"), "echo DONE, synthetic\n");
    writeFileSync(path.join(folder, "image.tar"), Buffer.alloc(3_000_000, 7));
    execFileSync("tar", ["-cf", "bundle.tar", "deploy.sh", "image.tar"], {
      cwd: folder,
    });
    const sha256 = createHash("sha256")
      .update(readFileSync(path.join(folder, "bundle.tar")))
      .digest("hex");
    const port = await new Promise<number>((resolve) => {
      const probe = createServer().listen(0, "127.0.0.1", () => {
        const { port } = probe.address() as AddressInfo;
        probe.close(() => resolve(port));
      });
    });
    const here = { address: "127.0.0.1", port, folder: app };
    copyFileSync("scripts/nas/send.py", path.join(folder, "send-to-nas.py"));
    const sender = path.join(folder, "send-to-nas.command");
    writeFileSync(sender, macSender(here, "bundle.tar", sha256));
    const run = (args: string[]) =>
      new Promise<string>((resolve) => {
        const child = spawn("sh", args, { stdio: ["ignore", "pipe", "pipe"] });
        let text = "";
        for (const out of [child.stdout, child.stderr])
          out.on("data", (part) => (text += part));
        child.on("close", () => resolve(text));
      });
    const [nasSays, macSays] = await Promise.all([
      run(["-c", receiveCommand(here, sha256)]),
      run([sender]),
    ]);
    assert.match(macSays, /SENT\. Now read/);
    assert.match(nasSays, /Checksum is right[^]*DONE, synthetic/);
    // A file that changed after the build never leaves the Mac.
    writeFileSync(path.join(folder, "bundle.tar"), "damaged");
    assert.match(await run([sender]), /NOT SENT\. The file on this Mac/);
  },
);
