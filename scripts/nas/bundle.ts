// Builds the bundle for the NAS from the current commit. It contacts nothing but
// the local Docker, and the owner sends it. See docs/NAS.md.
//   node scripts/nas/bundle.ts FOLDER
// FOLDER lies outside Git and holds nas.json with the real address, port and
// app folder of the NAS. The bundle, the file to double-click and DEPLOY.txt are
// written there.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  createReadStream,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export type Nas = { address: string; port: number; folder: string };
export function readNas(text: string): Nas {
  const { address, port, folder } = JSON.parse(text) as Nas;
  // These end up in commands, so nothing else than plain ones is accepted.
  if (
    !/^\d{1,3}(\.\d{1,3}){3}$/.test(address) ||
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65535 ||
    !/^(\/[A-Za-z0-9_-]+)+$/.test(folder)
  )
    throw Error("nas.json needs a plain address, port and folder");
  return { address, port, folder };
}

// One line for the TrueNAS shell. It takes one connection on the address of the
// NAS and runs only a bundle that has exactly this checksum.
export function receiveCommand(nas: Nas, sha256: string) {
  const python = [
    "import socket,hashlib,sys",
    'sys.excepthook=lambda t,e,b:print("PROBLEM:",e)',
    `s=socket.create_server(("${nas.address}",${nas.port}))`,
    "s.settimeout(180)",
    'print("Waiting 3 minutes. Now double-click the file on your computer.",flush=True)',
    "c,_=s.accept()",
    "c.settimeout(60)",
    "h=hashlib.sha256()",
    'f=open("deploy/bundle.tar","wb")',
    '[(h.update(b),f.write(b)) for b in iter(lambda:c.recv(1<<20),b"")]',
    "f.close()",
    `ok=h.hexdigest()=="${sha256}"`,
    'c.sendall(b"O" if ok else b"X")',
    'print("Checksum",("is right" if ok else "is WRONG"),flush=True)',
    "sys.exit(0 if ok else 1)",
  ].join(";");
  return (
    `if cd ${nas.folder} && test -f compose.yaml && mkdir -p deploy && ` +
    `python3 -c '${python}' && tar -xf deploy/bundle.tar -C deploy --no-same-owner; ` +
    `then sh deploy/deploy.sh; ` +
    `else echo "Nothing was changed."; echo "FAILED, old version still running"; fi`
  );
}

// What the NAS runs, also when a Mac with another processor builds the image.
const nasPlatform = "linux/amd64";

// The file to double-click on a Mac.
export const macSender = (nas: Nas, name: string, sha256: string) =>
  `#!/bin/sh
cd "$(dirname "$0")" || exit 1
python3 send-to-nas.py ${nas.address} ${nas.port} "${name}" ${sha256}
echo
printf "Press Enter to close. "
read -r _
`;

export const instructions = (nas: Nas, commit: string, sha256: string) =>
  `DEEKSHA ${commit}: INSTALL ON THE NAS

1. TrueNAS: System, Shell. Paste this one line and press Enter:

${receiveCommand(nas, sha256)}

2. When it says "Waiting", double-click the file in this folder:
   send-to-nas.command on a Mac, send-to-nas.cmd on Windows. You have 3 minutes.
   If Windows asks, choose Run. If a Mac asks about the local network, choose Allow.

3. Read the last line in the TrueNAS shell. It takes about 1 to 2 minutes.
   DONE    The new version runs. Reload Deeksha on your phone.
   FAILED  The last line says whether the old version is still running. Send me the lines above it.

If the shell signs out meanwhile, the work goes on. See the result with:

tail -n 20 ${nas.folder}/deploy/last.log

GO BACK TO THE VERSION BEFORE (keeps everything you entered):

sh ${nas.folder}/deploy/deploy.sh rollback

Good to know: your database is backed up first, to backups/before-${commit}.dump.
Photos of food are not in that file. Your data, .env and Compose files are not changed.
`;

const sha256Of = async (file: string) => {
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part as Buffer);
  return hash.digest("hex");
};

// The files of one version in a tar, with `image` as the name of the image.
export async function writeBundle(
  image: string,
  commit: string,
  target: string,
) {
  const work = mkdtempSync(path.join(path.dirname(target), "unfinished-"));
  try {
    const inside = (name: string) => path.join(work, name);
    execFileSync("docker", ["save", "-o", inside("image.tar"), image]);
    writeFileSync(
      inside("image.sha256"),
      (await sha256Of(inside("image.tar"))) + "  image.tar\n",
    );
    writeFileSync(inside("commit"), commit + "\n");
    writeFileSync(
      inside("deploy.sh"),
      readFileSync("scripts/nas/deploy.sh", "utf8").replaceAll("\r\n", "\n"),
    );
    const names = ["deploy.sh", "commit", "image.sha256", "image.tar"];
    // Started inside the folder, as tar reads C: as the name of a machine.
    execFileSync("tar", ["-cf", "bundle.tar", ...names], { cwd: work });
    renameSync(inside("bundle.tar"), target);
  } finally {
    rmSync(work, { recursive: true });
  }
  return sha256Of(target);
}

async function main(folder: string) {
  const nas = readNas(readFileSync(path.join(folder, "nas.json"), "utf8"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  if (git("status", "--porcelain")) throw Error("Commit everything first");
  const commit = git("rev-parse", "--short=7", "HEAD");
  const image = "deeksha:" + commit;
  execFileSync(
    "docker",
    ["build", "-q", "--platform", nasPlatform, "-t", image, "."],
    {
      stdio: "inherit",
    },
  );
  const name = `deeksha-bundle-${commit}.tar`;
  const sha256 = await writeBundle(image, commit, path.join(folder, name));
  const put = (file: string, text: string) =>
    writeFileSync(path.join(folder, file), text.replaceAll("\n", "\r\n"));
  put(name + ".sha256", `${sha256}  ${name}\n`);
  put(
    "send-to-nas.ps1",
    readFileSync("scripts/nas/send.ps1", "utf8").replaceAll("\r\n", "\n"),
  );
  put(
    "send-to-nas.cmd",
    `@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0send-to-nas.ps1" -Address ${nas.address} -Port ${nas.port} -File "${name}" -Sha256 ${sha256}
pause
`,
  );
  writeFileSync(
    path.join(folder, "send-to-nas.py"),
    readFileSync("scripts/nas/send.py", "utf8").replaceAll("\r\n", "\n"),
  );
  const mac = path.join(folder, "send-to-nas.command");
  writeFileSync(mac, macSender(nas, name, sha256));
  chmodSync(mac, 0o755);
  put("DEPLOY.txt", instructions(nas, commit, sha256));
  console.log(name, sha256);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  await main(process.argv[2] ?? "");
