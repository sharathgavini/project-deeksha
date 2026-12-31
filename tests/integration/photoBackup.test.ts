import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { samplePhoto } from "../../scripts/samplePhoto.ts";

function findOpenssl(): string | null {
  for (const candidate of [
    "openssl",
    "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
  ]) {
    if (candidate === "openssl") {
      try {
        execFileSync(candidate, ["version"], { stdio: "ignore" });
        return candidate;
      } catch {
        continue;
      }
    }
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

test("encrypted photo backup CMS AES-256-GCM round-trips bytes with synthetic key", (t) => {
  const openssl = findOpenssl();
  if (!openssl) {
    t.skip("openssl not installed");
    return;
  }
  const dir = mkdtempSync(path.join(tmpdir(), "deeksha-photo-cms-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const keyFile = path.join(dir, "synthetic.key");
  const certFile = path.join(dir, "synthetic.crt");
  const plainFile = path.join(dir, "photo.jpg");
  const cmsFile = path.join(dir, "photos-part.cms");
  const outFile = path.join(dir, "restored.jpg");

  // Generate a synthetic self-signed keypair used only for this test.
  execFileSync(
    openssl,
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      keyFile,
      "-out",
      certFile,
      "-days",
      "1",
      "-subj",
      "/CN=deeksha-synthetic-test",
    ],
    { stdio: "ignore" },
  );

  const original = samplePhoto(640);
  writeFileSync(plainFile, original);

  // Match the exact encryption command in scripts/backup.sh.
  execFileSync(
    openssl,
    [
      "cms",
      "-encrypt",
      "-binary",
      "-stream",
      "-outform",
      "DER",
      "-aes-256-gcm",
      "-in",
      plainFile,
      "-out",
      cmsFile,
      certFile,
    ],
    { stdio: "ignore" },
  );

  const encrypted = readFileSync(cmsFile);
  assert.ok(
    !encrypted.includes(original),
    "ciphertext must not contain plaintext photo",
  );

  execFileSync(
    openssl,
    [
      "cms",
      "-decrypt",
      "-binary",
      "-inform",
      "DER",
      "-in",
      cmsFile,
      "-recip",
      certFile,
      "-inkey",
      keyFile,
      "-out",
      outFile,
    ],
    { stdio: "ignore" },
  );

  assert.deepEqual(readFileSync(outFile), original);
});
