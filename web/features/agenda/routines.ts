import type { Item } from "../../../src/contracts/plan.ts";
import type {
  Category,
  Demo,
  Target,
} from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { areaOf, type Area } from "./areas.ts";

// With areas, only the steps of those, in the order of the routine.
export function planFrom(
  routine: Rec<"routine">,
  records: Rec[],
  entry: Pick<Item, "id" | "date">,
  areas?: readonly Area[],
): Rec<"plan"> {
  const library = new Map(
    children(records, "library").map((r) => [r.id, r.body]),
  );
  return {
    kind: "plan",
    id: crypto.randomUUID(),
    parent: routine.id,
    archived: false,
    body: {
      entry: entry.id,
      day: entry.date,
      title: routine.body.title,
      objective: routine.body.objective,
      steps: routine.body.steps.flatMap((step, i) => {
        const source = library.get(step.item)!;
        if (areas && !areas.includes(areaOf(source))) return [];
        return {
          key: String(i + 1),
          item: step.item,
          title: source.title,
          // The usual quantity would contradict a target.
          amount: step.amount || (step.target ? "" : source.amount),
          minutes: step.minutes ?? source.minutes,
          instructions: step.instructions ?? source.instructions,
          link: source.link,
          // The plan keeps this one, whatever the exercise uses later.
          demo: (source.category && source.demo) || "",
          category: source.category ?? "",
          ...(source.bodyArea && { bodyArea: source.bodyArea }),
          ...(source.equipment && { equipment: source.equipment }),
          ...(step.target && { target: step.target }),
        };
      }),
    },
  };
}

type StepRow = {
  title: string;
  // The library item this step already used, with its name when loaded.
  source?: { id: string; title: string };
  amount: string;
  minutes: number | null;
  // Answers given in the form, saved with the library item.
  category?: Category | "";
  demo?: Demo;
  target?: Target;
  instructions?: string;
};
// A step keeps its library item unless its name was changed. A new name means
// the active item called that.
export const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
export const itemOf = (
  { title, source }: Pick<StepRow, "title" | "source">,
  library: Rec<"library">[],
) =>
  source && sameName(source.title, title)
    ? library.find((l) => l.id === source.id)
    : library.find((l) => active(l) && sameName(l.body.title, title));
// Also returns the library items to save with the steps.
export function stepsFrom(rows: StepRow[], records: Rec[]) {
  const library = new Map(children(records, "library").map((r) => [r.id, r]));
  const changed = new Set<string>();
  const steps = rows.map((given) => {
    const { amount, minutes, category, demo, target, instructions, ...row } =
      given;
    let item = itemOf(row, [...library.values()]);
    if (!item) {
      item = {
        kind: "library",
        id: crypto.randomUUID(),
        parent: null,
        archived: false,
        body: {
          title: row.title.trim(),
          instructions: "",
          link: "",
          amount: "",
          minutes: null,
        },
      };
      changed.add(item.id);
    }
    const answers = {
      ...(category !== undefined && { category }),
      ...(demo !== undefined && { demo }),
    };
    if (
      (category ?? item.body.category) !== item.body.category ||
      (demo ?? item.body.demo) !== item.body.demo
    ) {
      item = { ...item, body: { ...item.body, ...answers } };
      changed.add(item.id);
    }
    library.set(item.id, item);
    return {
      ...{ item: item.id, amount, minutes },
      ...(target && { target }),
      ...(instructions !== undefined && { instructions }),
    };
  });
  return { steps, items: [...changed].map((id) => library.get(id)!) };
}

// Short progress text for each block that has a plan.
export function stepProgress(records: Rec[], showTitle = false) {
  const logs = new Map(
    children(records, "progress")
      .filter(active)
      .map((r) => [r.id, r.body.state]),
  );
  return new Map(
    children(records, "plan")
      .filter(active)
      .map((plan) => {
        const { entry, steps } = plan.body;
        const count = (state: string) =>
          steps.filter((s) => logs.get(plan.id + "-" + s.key) === state).length;
        const partial = count("Partial"),
          skipped = count("Skipped");
        if (!steps.length)
          return [entry, showTitle ? plan.body.title : "No exercises yet"];
        return [
          entry,
          (showTitle ? plan.body.title + " · " : "") +
            `${count("Done")} of ${steps.length} step${steps.length === 1 ? "" : "s"}` +
            (partial ? `, ${partial} partly done` : "") +
            (skipped ? `, ${skipped} skipped` : ""),
        ];
      }),
  );
}
