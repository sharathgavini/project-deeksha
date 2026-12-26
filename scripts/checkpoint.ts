import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
for (const args of [
  ["log", "-1", "--oneline"],
  ["status", "--short"],
]) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.stdout) console.log(result.stdout.trim());
}
console.log(readFileSync("CHECKPOINT.md", "utf8"));
