import { activities } from "../../contracts/life.ts";
import { sessionTypes } from "../../contracts/create.ts";
import { loadUnits, type Target } from "../../contracts/exercises.ts";
import { areas, modes } from "../../contracts/plan.ts";
import {
  foodUnits,
  type FoodItem,
  type Nutrient,
} from "../../contracts/nutrition.ts";
import { slots } from "../../contracts/meals.ts";
import { plain, day, named, clock, minutes } from "../../contracts/checks.ts";

export type Block = {
  day: string;
  area: string;
  title: string;
  time?: string;
  minutes?: number;
  note?: string;
  shared?: boolean;
  mode?: (typeof modes)[number];
  gym?: ({ name: string; instructions?: string } & Partial<Target>)[];
  rehab?: string;
  ride?: { km?: number; power?: number };
  study?: {
    topic?: string;
    subject?: string;
    cue?: string;
    answer?: string;
    exercise?: string;
    material?: string;
    link?: string;
  };
  meal?: {
    recipe?: string;
    dish?: {
      servings: number;
      steps: string;
      items: (Pick<FoodItem, "name" | "quantity" | "unit"> &
        Partial<Record<Nutrient, number>>)[];
    };
    portions: number;
    slot: (typeof slots)[number];
  };
  create?: {
    content?: string;
    type: (typeof sessionTypes)[number] | "Post";
    platform?: string;
    script?: string;
    concept?: string;
  };
  life?: (typeof activities)[number];
  interview?: string;
};

// Use the same closed property lists for discovery and validation. The native
// contracts check values and ranges on the resulting dated records.
const text = { type: "string" },
  num = { type: "number" },
  int = { type: "integer" };
const ref = (description: string) => ({ ...text, description });
const choice = (options: readonly string[]) => ({ ...text, enum: options });
const object = <P extends Record<string, unknown>>(
  properties: P,
  ...required: (keyof P)[]
) => ({ type: "object", properties, required, additionalProperties: false });
const exercise = object(
  {
    name: text,
    sets: int,
    reps: int,
    load: num,
    unit: choice(loadUnits),
    seconds: int,
    rest: int,
    instructions: text,
  },
  "name",
);
export const blockSchema = {
  ...object(
    {
      day: ref("YYYY-MM-DD"),
      title: text,
      area: choice(areas),
      time: ref("HH:mm local time"),
      minutes: int,
      note: text,
      shared: { type: "boolean" },
      mode: choice(modes),
      gym: { type: "array", minItems: 1, maxItems: 50, items: exercise },
      rehab: ref("Existing prescribed Rehab routine ID only"),
      ride: object({ km: num, power: int }),
      study: object({
        topic: ref(
          "Existing topic ID or omit and give subject for a new topic",
        ),
        subject: text,
        cue: text,
        answer: text,
        exercise: text,
        material: text,
        link: text,
      }),
      meal: object(
        {
          recipe: ref(
            "Existing private recipe ID. Alternatively supply dish to create a private recipe named after the block.",
          ),
          dish: object(
            {
              servings: num,
              steps: text,
              items: {
                type: "array",
                minItems: 1,
                maxItems: 50,
                items: object(
                  {
                    name: text,
                    unit: choice(foodUnits),
                    quantity: num,
                    kcal: num,
                    protein: num,
                    carbs: num,
                    fat: num,
                    fibre: num,
                  },
                  "name",
                  "unit",
                  "quantity",
                ),
              },
            },
            "servings",
            "steps",
            "items",
          ),
          portions: num,
          slot: choice(slots),
        },
        "portions",
        "slot",
      ),
      create: object(
        {
          content: ref("Existing content ID or omit to group by title"),
          type: choice([...sessionTypes, "Post"]),
          platform: ref("Required for Post"),
          script: text,
          concept: text,
        },
        "type",
      ),
      interview: ref("Interview round ID for preparation"),
      life: choice(activities),
    },
    "day",
    "title",
    "area",
  ),
  description:
    "One attachment at most. Health: gym, rehab, ride or meal. Learn: study. Career: interview. Life: life. Create: create. Omit attachments for regular tasks or rest blocks.",
};
function matches(value: unknown, schema: unknown): boolean {
  if (!plain(schema)) return false;
  if (schema.type === "object") {
    const { properties, required } = schema;
    return (
      plain(value) &&
      plain(properties) &&
      Array.isArray(required) &&
      required.every((k) => Object.hasOwn(value, k)) &&
      Object.entries(value).every(
        ([key, v]) =>
          Object.hasOwn(properties, key) && matches(v, properties[key]),
      )
    );
  }
  if (schema.type === "array")
    return (
      Array.isArray(value) &&
      value.length >= 1 &&
      value.length <= 50 &&
      value.every((v) => matches(v, schema.items))
    );
  if (schema.type === "boolean") return typeof value === "boolean";
  if (schema.type === "integer") return Number.isSafeInteger(value);
  if (schema.type === "number") return Number.isFinite(value);
  return (
    typeof value === "string" &&
    value.length <= 20000 &&
    !value.includes("\0") &&
    (!Array.isArray(schema.enum) || schema.enum.includes(value))
  );
}
const expected = {
  gym: "Health",
  rehab: "Health",
  meal: "Health",
  ride: "Health",
  study: "Learn",
  interview: "Career",
  life: "Life",
  create: "Create",
};
export const isSharedBlock = (b: {
  shared?: unknown;
  meal?: unknown;
  title?: unknown;
}) =>
  b.shared === true ||
  Boolean(b.meal) ||
  (typeof b.title === "string" &&
    b.title.trim().toLowerCase().includes("gym with wife"));

export function checkBlock(b: Block) {
  if (
    !matches(b, blockSchema) ||
    !day(b.day) ||
    !named(b.title) ||
    (b.time !== undefined && !clock(b.time)) ||
    (b.minutes !== undefined && !minutes(b.minutes))
  )
    throw Error("Invalid weekly block");
  const parts = Object.entries(expected).filter(([key]) =>
    Object.hasOwn(b, key),
  );
  if (parts.length > 1 || parts.some(([, area]) => area !== b.area))
    throw Error("Wrong attachment for this area");
  if (b.meal && (b.meal.recipe !== undefined) === (b.meal.dish !== undefined))
    throw Error("Choose one recipe or dish");
  if (b.time) {
    const [h, m] = b.time.split(":").map(Number);
    if (h * 60 + m + (b.minutes ?? 0) > 1440)
      throw Error("Split overnight blocks at midnight");
  }
  if (
    b.study?.topic &&
    Object.keys(b.study).some((k) => k !== "topic" && k !== "material")
  )
    throw Error("Use material for an existing topic");
  if (
    b.create &&
    ((b.create.type === "Post") !== (b.create.platform !== undefined) ||
      (b.create.content !== undefined &&
        (b.create.concept !== undefined || b.create.script !== undefined)))
  )
    throw Error(
      "Use a platform only on Post, and a concept or script only on new content",
    );
}
