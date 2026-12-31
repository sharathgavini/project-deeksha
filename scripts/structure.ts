// Who may import whom. `npm run check` fails on anything else, and on files
// that import each other in a circle.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

// A feature may use the features after it. New features get a place here.
export const features = [
  "week",
  "agenda",
  "create",
  "life",
  "career",
  "progress",
  "health",
  "food",
  "household",
  "nutrition",
  "exercises",
  "learn",
  "planner",
];
const everyFeature = features.map((name) => "web/features/" + name);
const contracts = "src/contracts";

const backendGroups = [
  "src/db",
  "src/health",
  "src/planning",
  "src/auth",
  "src/media",
  "src/household",
  "src/archive",
  "src/mcp",
];
const backendRules: Record<string, string[]> = {
  "src/db": [contracts, "src"],
  "src/health": [contracts, "src", "src/db"],
  "src/planning": [contracts, "src", "src/db", "src/health"],
  "src/auth": [contracts, "src", "src/db", "src/planning"],
  "src/media": [contracts, "src", "src/db", "src/auth"],
  "src/household": [contracts, "src", "src/db", "src/auth", "src/planning"],
  "src/archive": [
    contracts,
    "src",
    "src/db",
    "src/auth",
    "src/planning",
    "src/household",
  ],
  "src/mcp": [contracts, "src", "src/db", "src/auth", "src/planning"],
};

// The folders that a part may import from, besides itself.
function allowed(part: string) {
  if (part === contracts) return [];
  if (part === "src") return [contracts, ...backendGroups];
  if (part in backendRules) return backendRules[part];
  if (part === "web/shared") return [contracts];
  if (part === "web/ui") return [contracts, "web/shared"];
  const common = [contracts, "web/shared", "web/ui"];
  if (part === "web/app") return [...common, ...everyFeature];
  if (part === "web") return ["web/app"];
  const place = everyFeature.indexOf(part);
  return place < 0 ? null : [...common, ...everyFeature.slice(place + 1)];
}
function partOf(file: string) {
  const [top, area, name] = path.posix.dirname(file).split("/");
  if (top === "web" && area === "features") return `web/features/${name}`;
  if (
    top === "src" &&
    [
      "db",
      "health",
      "planning",
      "auth",
      "media",
      "household",
      "archive",
      "mcp",
    ].includes(area)
  )
    return `src/${area}`;
  return (top === "web" || area === "contracts") && area
    ? `${top}/${area}`
    : top;
}

// Files with what each imports, both as paths from the root of the repo.
export type Imports = Map<string, string[]>;

export function misplaced(imports: Imports) {
  const found: string[] = [];
  for (const [file, targets] of imports) {
    const part = partOf(file);
    const parts = allowed(part);
    if (!parts) {
      found.push(`${file}: ${part} has no place in scripts/structure.ts`);
      continue;
    }
    for (const target of targets)
      if (partOf(target) !== part && !parts.includes(partOf(target)))
        found.push(`${file} may not import ${target}`);
      else if (target === "src/server.ts")
        found.push(`${file} would start the server by importing ${target}`);
  }
  return found;
}

export function circles(imports: Imports) {
  const found: string[] = [];
  const done = new Set<string>();
  const visit = (file: string, trail: string[]) => {
    const start = trail.indexOf(file);
    if (start >= 0) found.push([...trail.slice(start), file].join(" > "));
    if (start >= 0 || done.has(file)) return;
    for (const next of imports.get(file) ?? []) visit(next, [...trail, file]);
    done.add(file);
  };
  for (const file of imports.keys()) visit(file, []);
  return found;
}

function readImports(root: string): Imports {
  const files = ["src", "web"].flatMap((top) =>
    readdirSync(path.join(root, top), { recursive: true, encoding: "utf8" })
      .map((file) => top + "/" + file.replaceAll("\\", "/"))
      .filter((f) => /\.tsx?$/.test(f) && !f.startsWith("web/dist/")),
  );
  return new Map(
    files.map((file) => [
      file,
      ts
        // Also finds screens that are loaded later with import().
        .preProcessFile(readFileSync(path.join(root, file), "utf8"))
        .importedFiles.map((i) => i.fileName)
        .filter((name) => /^[./]/.test(name))
        .map((name) =>
          // Vite reads "/ui/x.css" from the web folder.
          name.startsWith("/")
            ? "web" + name
            : path.posix.join(path.posix.dirname(file), name),
        ),
    ]),
  );
}

if (import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const imports = readImports(".");
  const problems = [...misplaced(imports), ...circles(imports)];
  for (const problem of problems) console.error(problem);
  console.log(`${imports.size} files, ${problems.length} structure problems`);
  if (problems.length) process.exitCode = 1;
}
