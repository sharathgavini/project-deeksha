// Run on the host inside the Compose project. No external calls or database writes.
import { execFileSync } from "node:child_process";
const runDocker = (...args: string[]) =>
  execFileSync("docker", args, { encoding: "utf8", timeout: 15000 }).trim();
export function checkNas(
  docker: typeof runDocker,
  report: (...values: unknown[]) => void,
) {
  let passed = true;
  for (const [name, mib] of [
    ["app", 256],
    ["db", 384],
  ] as const) {
    const id = docker("compose", "ps", "-q", name);
    if (!id) throw Error(name + " is not running");
    const result = docker(
      "inspect",
      "-f",
      "{{.HostConfig.Memory}} {{.HostConfig.NanoCpus}} {{.RestartCount}} {{.State.OOMKilled}} {{.HostConfig.LogConfig.Type}}",
      id,
    );
    const [bytes, cpu, restarts, oom, driver] = result.split(" ");
    report(name, {
      MiB: Number(bytes) / 1048576,
      cpu: Number(cpu) / 1e9,
      restarts,
      oom,
      driver,
    });
    if (
      Number(bytes) !== mib * 1048576 ||
      Number(cpu) !== 5e8 ||
      restarts !== "0" ||
      oom !== "false" ||
      driver !== "local"
    )
      passed = false;
    report(
      docker(
        "stats",
        "--no-stream",
        "--format",
        "{{.CPUPerc}} CPU | {{.MemUsage}} | {{.BlockIO}} cumulative block I/O",
        id,
      ),
    );
  }
  report(
    docker(
      "compose",
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "deeksha",
      "-Atc",
      "SELECT pg_size_pretty(pg_database_size(current_database())) || ' logical database size'",
    ),
  );
  return passed;
}
if (import.meta.main && !checkNas(runDocker, console.log)) process.exitCode = 1;
