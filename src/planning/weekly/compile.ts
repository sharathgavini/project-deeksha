import { randomUUID } from "node:crypto";
import {
  validChanges,
  type Rec,
  type Kind,
  type Bodies,
} from "../../contracts/records.ts";
import { validMutation, type Item } from "../../contracts/plan.ts";
import { checkBlock, type Block } from "./blocks.ts";
import type { PlanStep } from "../../contracts/routines.ts";
import { nutrients } from "../../contracts/nutrition.ts";
import { named } from "../../contracts/checks.ts";

export { blockSchema, type Block } from "./blocks.ts";

// Purely additive. Only active records supplied by the owner's scoped query
// can be referenced. Every ID for a new row is chosen here, never by a model.
export function compile(blocks: Block[], source: Rec[]) {
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > 200)
    throw Error("Invalid weekly block count");
  const records: Rec[] = [],
    items: Item[] = [],
    sessions: string[] = [];
  const existing = new Map(
    source.filter((r) => !r.archived).map((r) => [r.kind + "/" + r.id, r]),
  );
  const library = new Map<string, Rec<"library">>();
  for (const r of existing.values())
    if (r.kind === "library" && r.body.category === "Gym")
      library.set(r.body.title.trim().toLowerCase(), r);
  function owned<K extends Kind>(kind: K, id: string) {
    const found = existing.get(kind + "/" + id);
    if (!found) throw Error("Unavailable " + kind);
    return found as Rec<K>;
  }
  function add<K extends Kind>(
    kind: K,
    body: Bodies[K],
    parent: string | null = null,
  ) {
    const record = {
      kind,
      id: randomUUID(),
      body,
      parent,
      archived: false,
    } as Rec<K>;
    records.push(record as Rec);
    return record;
  }
  const ingredients = new Map<
    string,
    { name: string; unit: string; quantity: number | null }
  >();
  const recipes = new Map<string, Rec<"recipe">>();
  const newContent = new Map<string, Rec<"content">>();
  for (const b of blocks) {
    checkBlock(b);
    const { day, title, area, minutes = null, time = "", note = "" } = b;
    // Meals and content already appear in their own dated agenda projections.
    if (b.meal) {
      const { dish, portions, slot } = b.meal;
      let row: Rec<"recipe">;
      if (dish) {
        const key = JSON.stringify([title, dish]);
        row =
          recipes.get(key) ??
          add("recipe", {
            title,
            steps: dish.steps,
            servings: dish.servings,
            prep: null,
            cook: null,
            storage: "",
            diet: "",
            link: "",
            clip: "",
            items: dish.items.map((i) => ({
              kcal: null,
              protein: null,
              carbs: null,
              fat: null,
              fibre: null,
              ...i,
            })),
          });
        recipes.set(key, row);
      } else row = owned("recipe", b.meal.recipe!);
      const { id: recipe, body: saved } = row;
      const scale = (v: number | null) =>
        v === null ? null : (v * portions) / saved.servings;
      const foods = saved.items.map((food) => {
        const copy = {
          ...food,
          quantity: scale(food.quantity),
          portioned: true as const,
        };
        for (const n of nutrients) copy[n] = scale(food[n]);
        const key = copy.name.trim().toLowerCase() + "/" + copy.unit;
        const previous = ingredients.get(key);
        ingredients.set(key, {
          name: copy.name,
          unit: copy.unit,
          quantity:
            copy.quantity === null || previous?.quantity === null
              ? null
              : copy.quantity + (previous?.quantity ?? 0),
        });
        return copy;
      });
      add(
        "meal",
        {
          title,
          day,
          time,
          note,
          origin: "recipe",
          slot,
          portions,
          steps: saved.steps,
          items: foods,
          ...(saved.veg === undefined ? {} : { veg: saved.veg }),
        },
        recipe,
      );
      continue;
    }
    if (b.create) {
      const {
        content,
        type,
        platform = "",
        script = "",
        concept = "",
      } = b.create;
      const saved =
        content !== undefined
          ? owned("content", content)
          : newContent.get(title);
      if (
        saved &&
        ((script && saved.body.script !== script) ||
          (concept && saved.body.concept !== concept))
      )
        throw Error("Conflicting content drafts");
      const parent =
        saved ??
        add("content", {
          title,
          stage: "Idea",
          script,
          concept,
          channel: "",
          format: "",
          references: "",
          shots: [],
          location: "",
          gear: "",
          caption: "",
        });
      if (!saved) newContent.set(title, parent);
      if (type === "Post")
        add(
          "post",
          { platform, day, time, note, link: "", published: "" },
          parent.id,
        );
      else
        add(
          "session",
          { day, time, type, minutes, note, done: false },
          parent.id,
        );
      continue;
    }
    const entry = randomUUID();
    items.push({
      id: entry,
      area,
      title,
      date: day,
      time,
      note,
      status: "Pending",
      kind: time && minutes ? "block" : "custom",
      ...(minutes ? { timing: { minutes } } : {}),
    });
    if (b.life)
      add("project", {
        type: b.life,
        title,
        day,
        tag: "",
        details: note,
        done: false,
      });
    if (b.interview !== undefined)
      add("prep", { entry }, owned("round", b.interview).id);
    if (b.study) {
      const {
        topic,
        subject = "",
        cue = "",
        answer = "",
        exercise = "",
        material = "",
        link = "",
      } = b.study;
      const parent =
        topic !== undefined
          ? owned("topic", topic)
          : add("topic", {
              title,
              subject,
              cue,
              answer,
              exercise,
              link,
              learned: "",
              minutes,
              confidence: null,
              notebook: "",
              mistakes: "",
            });
      add("study", { entry, material }, parent.id);
      sessions.push(entry);
    }
    if (b.ride)
      add("rideTarget", {
        entry,
        day,
        minutes,
        note,
        km: b.ride.km ?? null,
        power: b.ride.power ?? null,
      });
    if (b.rehab !== undefined) {
      const routine = owned("routine", b.rehab);
      if (routine.body.area !== "Health")
        throw Error("Expected a Rehab routine");
      const steps = routine.body.steps.map((step, i) => {
        const r = owned("library", step.item).body;
        if (r.category !== "Rehab")
          throw Error("Only prescribed Rehab exercises are allowed");
        return {
          ...r,
          ...step,
          key: String(i + 1),
          amount: step.amount || (step.target ? "" : r.amount),
          minutes: step.minutes ?? r.minutes,
        };
      });
      add(
        "plan",
        {
          entry,
          day,
          title: routine.body.title,
          objective: routine.body.objective,
          category: "Rehab",
          steps,
        },
        routine.id,
      );
    }
    if (b.gym) {
      const steps = b.gym.map((g, i): PlanStep => {
        if (!named(g.name)) throw Error("Missing exercise name");
        const key = g.name.trim().toLowerCase();
        const source =
          library.get(key) ??
          add("library", {
            title: g.name,
            amount: "",
            minutes: null,
            category: "Gym",
            instructions: g.instructions ?? "",
            link: "",
          });
        library.set(key, source);
        const {
          sets = null,
          reps = null,
          rest = null,
          load = null,
          seconds = null,
          unit = "kg",
        } = g;
        return {
          ...source.body,
          key: String(i + 1),
          item: source.id,
          instructions: g.instructions ?? source.body.instructions,
          amount: "",
          target: { sets, reps, rest, load, seconds, unit },
        };
      });
      add("plan", {
        entry,
        day,
        title,
        objective: note,
        category: "Gym",
        steps,
      });
    }
  }
  if (sessions.length)
    add("studyPlan", { title: "Study · " + blocks[0].day, sessions, away: [] });
  if (
    !validMutation({ rev: 0, data: { items, modes: {} } }) ||
    (records.length && !validChanges(records))
  )
    throw Error("Invalid weekly plan details");
  const groceries = [...ingredients.values()].map(
    ({ name, quantity, unit }) =>
      name +
      " · " +
      (quantity === null
        ? "quantity unknown"
        : Number(quantity.toFixed(3)) + " " + unit),
  );
  return { items, records, groceries };
}
