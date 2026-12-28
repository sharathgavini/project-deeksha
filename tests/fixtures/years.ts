// Years of made-up heavy use, about 30 rows a day as in AQ-01, for tests and for
// scripts/benchmark.ts. The same options always give the same account, and each
// day depends only on its date, so a longer history ends in the same weeks.
import { canonicalUrl } from "../../src/contracts/career.ts";
import type { Category, SetLog } from "../../src/contracts/exercises.ts";
import type { Dish, Shared } from "../../src/contracts/household.ts";
import type { FoodItem } from "../../src/contracts/nutrition.ts";
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Bodies, Kind, Rec } from "../../src/contracts/records.ts";
import type { PlanStep } from "../../src/contracts/routines.ts";
import { monday, shift } from "../../web/shared/dates.ts";

export type YearsOptions = {
  // Zero gives the last day, the weeks ahead and nothing before them.
  years: number;
  // The last day with logs. Three weeks of plans follow it.
  end: string;
  seed?: number;
  // The account IDs that share the dishes.
  members?: [number, number];
};
const ahead = 21;
const dayNumber = (day: string) => Date.parse(day) / 86400000;

// A small generator (mulberry32), so nothing depends on Math.random.
export function randomOf(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  return {
    chance: (share: number) => next() < share,
    whole: (from: number, to: number) =>
      from + Math.floor(next() * (to - from + 1)),
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)],
  };
}
type Random = ReturnType<typeof randomOf>;

const exercises: Record<Category, string[]> = {
  Gym: [
    "Goblet squat",
    "Romanian deadlift",
    "Bench press",
    "Seated row",
    "Overhead press",
    "Lat pulldown",
    "Split squat",
    "Calf raise",
  ],
  Rehab: [
    "Glute bridge",
    "Clamshell",
    "Bird dog",
    "Side plank",
    "Straight leg raise",
  ],
};
const idOf = (title: string) => title.toLowerCase().replaceAll(" ", "-");

// Per 100 g or ml, or for one piece. The last one has no known nutrition.
const foods: [string, FoodItem["unit"], number, (number | null)[]][] = [
  ["Rolled oats", "g", 60, [380, 13, 66, 7, 10]],
  ["Milk", "ml", 200, [62, 3.2, 4.8, 3.1, 0]],
  ["Cooked chickpeas", "g", 160, [164, 8.9, 27.4, 2.6, 7.6]],
  ["Cooked rice", "g", 180, [130, 2.7, 28.2, 0.3, 0.4]],
  ["Paneer", "g", 100, [294, 18.5, 2.5, 23.5, 0]],
  ["Whole wheat roti", "piece", 2, [105, 3, 18, 2.3, null]],
  ["Red lentils", "g", 70, [352, 24.6, 63.4, 1.1, 10.7]],
  ["Greek yoghurt", "g", 150, [73, 10, 3.9, 2, 0]],
  ["Banana", "piece", 1, [105, 1.3, 27, 0.4, 3.1]],
  ["Mixed vegetables", "g", 150, [65, 2.6, 13, 0.5, 4.4]],
  ["Garden herbs", "cup", 1, [null, null, null, null, null]],
];
// The herbs are in every other day only, so half of the days can be summed up.
const dishes: [title: string, slot: Dish["slot"], items: number[]][] = [
  ["Overnight oats", "Breakfast", [0, 1, 8, 7]],
  ["Yoghurt bowl", "Breakfast", [7, 8, 0]],
  ["Chickpea curry with rice", "Lunch", [2, 3, 9, 10]],
  ["Lentils with roti", "Lunch", [6, 5, 9, 7]],
  ["Paneer wrap", "Dinner", [4, 5, 9, 10]],
  ["Vegetable rice", "Dinner", [3, 9, 4, 7]],
];
const times = { Breakfast: "08:00", Lunch: "13:00", Dinner: "20:00" } as const;
const mealSlots = ["Breakfast", "Lunch", "Dinner"] as const;
function itemsOf(picked: number[], portions: number): FoodItem[] {
  return picked.map((i) => {
    const [name, unit, amount, per] = foods[i];
    const quantity = amount * portions;
    const share = unit === "g" || unit === "ml" ? quantity / 100 : quantity;
    const [kcal, protein, carbs, fat, fibre] = per.map((n) =>
      n === null ? null : Math.round(n * share * 10) / 10,
    );
    return { name, quantity, unit, kcal, protein, carbs, fat, fibre };
  });
}
const cookingSteps =
  "Prepare everything first.\nCook on a medium flame until done.\nRest for five minutes and serve.";

export function yearsOf({
  years,
  end,
  seed = 1,
  members = [1, 2],
}: YearsOptions): {
  items: Item[];
  modes: Data["modes"];
  records: Rec[];
  shared: Shared[];
} {
  const start = shift(end, -365 * years);
  const items: Item[] = [];
  const modes: Data["modes"] = {};
  const records: Rec[] = [];
  const shared: Shared[] = [];
  // Parents are added before their children.
  const add = <K extends Kind>(
    kind: K,
    id: string,
    body: Bodies[K],
    parent: string | null = null,
    archived = false,
  ) => {
    const record = { kind, id, parent, archived, body } as Rec<K>;
    records.push(record as Rec);
    return record;
  };
  const block = (
    id: string,
    title: string,
    area: string,
    date: string,
    time: string,
    minutes: number,
    more: Partial<Item> = {},
  ) => {
    const item: Item = {
      id,
      title,
      area,
      date,
      time,
      status: "Pending",
      note: "",
      kind: "block",
      timing: { minutes },
      ...more,
    };
    items.push(item);
    return item;
  };

  // What the account has from its first day.
  for (const [category, titles] of Object.entries(exercises))
    for (const title of titles)
      add("library", idOf(title), {
        title,
        instructions: "Slow and controlled. Stop when the form changes.",
        link: "",
        amount: category === "Gym" ? "3 × 8" : "2 × 12",
        minutes: null,
        category: category as Category,
        demo: "",
        equipment: category === "Gym" ? "Dumbbells" : "",
      });
  for (const [category, titles] of Object.entries(exercises))
    add("routine", idOf(category), {
      title: category + " session",
      area: "Health",
      objective: "Keep every repetition controlled.",
      steps: titles.map((title) => ({
        item: idOf(title),
        amount: "",
        minutes: null,
      })),
    });
  for (const [title, , picked] of dishes)
    add("recipe", idOf(title), {
      title,
      servings: 2,
      prep: 10,
      cook: 20,
      items: itemsOf(picked, 2),
      steps: cookingSteps,
      diet: "Vegetarian",
      storage: "Two days in the fridge.",
      link: "",
      clip: "",
    });
  for (const [metric, value] of [
    ["Ride distance", 100],
    ["Gym sessions", 3],
    ["Sleep", 450],
    ["FTP", 260],
  ] as const)
    add("goal", "goal-" + idOf(metric), {
      metric,
      value,
      from: start,
      due: metric === "FTP" ? shift(end, 60) : "",
      note: "",
    });
  for (const [metric, from, to] of [
    ["weight", 80, 72],
    ["protein", 50, 90],
  ] as const)
    add("milestone", "milestone-" + metric, {
      metric,
      start: from,
      target: to,
      from: start,
      due: shift(end, 90),
      exercise: "",
    });
  block("goal-ride", "Ride 200 km in a day", "Health", "", "", 60, {
    kind: "goal",
    timing: undefined,
  });

  for (let date = start; date <= shift(end, ahead); date = shift(date, 1)) {
    const n = dayNumber(date);
    const random = randomOf(seed * 1000003 + n);
    addDay({ date, n, weekday: (n + 3) % 7, past: date <= end, random });
  }
  return { items, modes, records, shared };

  // Weekday 0 is Monday. Future days hold plans and no logs.
  function addDay(day: Day) {
    const { date, n, past, random } = day;
    if (past && random.chance(0.1))
      modes[date] = random.pick(["Minimum", "Recovery"] as const);
    addAgenda(day);
    addMeals(day);
    if (day.weekday === 0) addWeek(day);
    if (n % 14 === 0 && past) addApplication(day);
    addLearning(day);
    if (day.weekday % 2 === 0) addSession(day, "Gym");
    else addSession(day, "Rehab");
    if ([1, 3, 5, 6].includes(day.weekday)) addRide(day);
    if (past) addBodyLogs(day);
  }

  function statusOf({ past, random }: Day): Pick<Item, "status"> {
    if (!past) return { status: "Pending" };
    if (random.chance(0.7)) return { status: "Done" };
    // Some are never closed.
    return { status: random.pick(["Skipped", "Pending"] as const) };
  }

  function addAgenda(day: Day) {
    const { date, n, weekday, past, random } = day;
    const routine: [string, string, string, string, number][] = [
      ["1", "Wake up and stretch", "Life", "06:15", 20],
      ["2", "Focused work", "Planner", "09:30", 180],
      ["6", "Creative practice", "Create", "19:00", 15],
      ["7", "Wind down", "Life", "22:15", 30],
    ];
    for (const [key, title, area, time, minutes] of routine)
      block(`${date}-${key}`, title, area, date, time, minutes, {
        ...statusOf(day),
        kind: "routine",
        timing: {
          minutes,
          ...(past && key === "2" && { actual: minutes - 15, focused: true }),
        },
      });
    if (weekday === 5)
      // An errand that often stays open for good.
      block("errand-" + date, "Household errand", "Life", date, "", 30, {
        kind: "custom",
        timing: undefined,
        status: past && random.chance(0.6) ? "Done" : "Pending",
        note: "Ask for the receipt and file it with the others.",
      });
    if (past && n % 10 === 0)
      block("inbox-" + date, "Idea to look at later", "Inbox", "", "", 1, {
        kind: undefined,
        timing: undefined,
      });
  }

  // A planned block with a dated copy of the routine and what was performed.
  function addSession(day: Day, category: Category) {
    const { date, n, past, random } = day;
    const id = `${idOf(category)}-${date}`;
    // Some are moved after planning. The plan keeps the day it was made for.
    const moved = n % 17 === 0;
    const held = moved ? shift(date, 1) : date;
    const status = past && held <= end ? statusOf(day).status : "Pending";
    block(id, category + " session", "Health", held, "18:00", 45, { status });
    const titles = exercises[category];
    const count = random.whole(5, titles.length);
    const steps = titles.slice(0, count).map((title, i): PlanStep => ({
      key: String(i + 1),
      item: idOf(title),
      title,
      amount: category === "Gym" ? "3 × 8" : "2 × 12",
      minutes: null,
      instructions: "Slow and controlled. Stop when the form changes.",
      link: "",
      demo: "",
      category,
      equipment: category === "Gym" ? "Dumbbells" : "",
    }));
    const plan = (name: string, archived: boolean, used: PlanStep[]) =>
      add(
        "plan",
        name,
        {
          entry: id,
          day: date,
          title: category + " session",
          objective: "Keep every repetition controlled.",
          steps: used,
        },
        idOf(category),
        archived,
      );
    // Some are replaced after the first exercise was logged.
    if (n % 13 === 0) {
      plan("old-plan-" + id, true, steps.slice(0, 5));
      if (status === "Done")
        logStep("old-plan-" + id, steps[0], held, category, day);
    }
    plan("plan-" + id, false, steps);
    if (status !== "Done") return;
    // Some are logged the morning after.
    const late = n % 11 === 0 && held < end;
    for (const step of steps)
      if (random.chance(0.94))
        logStep(
          "plan-" + id,
          step,
          late ? shift(held, 1) : held,
          category,
          day,
        );
  }
  function logStep(
    plan: string,
    { key }: PlanStep,
    date: string,
    category: Category,
    { n, random }: Day,
  ) {
    const gym = category === "Gym";
    const state = random.chance(0.75)
      ? "Done"
      : random.pick(["Partial", "Skipped"] as const);
    // Loads climb over a season and start again.
    const load = 20 + 2.5 * (Math.floor((n % 180) / 15) + Number(key));
    const sets = Array.from(
      { length: state === "Partial" ? 1 : gym ? 3 : 2 },
      (): SetLog => ({
        reps: gym ? random.whole(6, 8) : 12,
        load: gym ? load : null,
        unit: "kg",
        seconds: null,
      }),
    );
    add(
      "progress",
      plan + "-" + key,
      {
        step: key,
        state,
        actual: "",
        note: random.chance(0.1) ? "Felt easier than last week." : "",
        day: date,
        ...(state !== "Skipped" && {
          sets,
          discomfort: gym ? null : random.whole(0, 4),
        }),
      },
      plan,
    );
  }

  function addRide(day: Day) {
    const { date, n, weekday, past, random } = day;
    const entry = "ride-block-" + date;
    const km = weekday === 6 ? 60 : 24;
    const minutes = weekday === 6 ? 150 : 60;
    // One in four rides was never planned.
    const planned = !past || n % 4 !== 0;
    const { status } = statusOf(day);
    if (planned)
      block(entry, "Ride", "Health", date, "05:45", minutes, { status });
    if (planned && n % 3 !== 0)
      add("rideTarget", "target-" + date, {
        entry,
        day: date,
        km,
        minutes,
        power: null,
        note: "",
      });
    if (past && (!planned || status === "Done"))
      add("ride", "ride-" + date, {
        day: date,
        time: "05:50",
        km: random.chance(0.1) ? null : km + random.whole(-5, 5),
        minutes: minutes + random.whole(-10, 10),
        power: random.chance(0.7) ? random.whole(120, 190) : null,
        entry: planned ? entry : "",
        note: "",
      });
  }

  function addBodyLogs({ date, n, weekday, random }: Day) {
    if (random.chance(0.92))
      add("sleep", "sleep-" + date, {
        day: date,
        minutes: random.whole(330, 520),
        bed: "22:45",
        wake: "06:15",
        quality: random.chance(0.6) ? random.whole(2, 5) : null,
        note: "",
      });
    if (random.chance(0.7))
      add("checkin", "checkin-" + date, {
        day: date,
        kg: random.chance(0.6) ? 72 + random.whole(0, 40) / 10 : null,
        life: random.whole(40, 90),
        foodComplete: random.chance(0.5),
        dayType: random.pick(["", "Work", "Rest"]),
      });
    if (random.chance(0.2))
      add("symptom", "symptom-" + date, {
        day: date,
        time: "",
        area: random.pick(["Left knee", "Lower back"]),
        type: random.pick(["Pain", "Stiffness"] as const),
        severity: random.whole(1, 5),
        when: random.pick(["During exercise", "Next day", ""] as const),
        entry: "",
        note: "",
      });
    if (weekday === 6)
      add("reflection", "reflection-" + date, {
        day: date,
        note: "A steady week. The evenings were short, so practice moved to the morning. Next week keeps one evening free.",
      });
    if (n % 60 === 0)
      add("ftp", "ftp-" + date, {
        day: date,
        watts: random.whole(190, 250),
        note: "20 min test",
      });
  }

  function addMeals(day: Day) {
    const { date, n, past, random } = day;
    mealSlots.forEach((slot, i) => {
      // Two dishes for each part of the day, in turn.
      const [title, , picked] = dishes[i * 2 + (Math.floor(n / 2) % 2)];
      const base = { day: date, time: times[slot], slot, title };
      shared.push({
        kind: "dish",
        id: `dish-${date}-${i}`,
        archived: random.chance(0.02),
        body: {
          ...base,
          servings: 2,
          items: itemsOf(picked, 2),
          steps: cookingSteps,
          link: "",
          note: "",
          portions: { [members[0]]: 1, [members[1]]: random.pick([1, 1.5, 0]) },
        },
      });
      // Dinner is planned together. The rest is also planned alone.
      const alone = slot !== "Dinner";
      const meal = `meal-${date}-${i}`;
      const portioned = itemsOf(picked, 1).map((item) => ({
        ...item,
        portioned: true as const,
      }));
      if (alone)
        add(
          "meal",
          meal,
          {
            ...base,
            portions: 1,
            items: portioned,
            steps: cookingSteps,
            note: "",
            origin: "recipe",
          },
          idOf(title),
          random.chance(0.02),
        );
      if (!past || random.chance(0.1)) return;
      // Now and then lunch is eaten a day after it was planned for.
      const next = slot === "Lunch" && n % 9 === 0 && date < end;
      add(
        "food",
        `food-${date}-${i}`,
        {
          ...base,
          day: next ? shift(date, 1) : date,
          portions: 1,
          items: portioned,
          note: "",
          origin: "plan",
          ...(!alone && { dish: `dish-${date}-${i}` }),
        },
        alone ? meal : null,
        random.chance(0.02),
      );
    });
    if (!past) return;
    if (random.chance(0.5))
      add("food", "snack-" + date, {
        day: date,
        time: "17:00",
        slot: "Snack",
        title: "Fruit",
        portions: 1,
        items: itemsOf([8], 1),
        note: "",
        origin: "typed",
      });
    for (let i = random.whole(2, 5); i > 0; i--)
      add("drink", `drink-${date}-${i}`, {
        day: date,
        time: `${String(6 + 3 * i).padStart(2, "0")}:30`,
        title: i === 1 ? "Electrolyte drink" : "Water",
        ml: 500,
        sodium: i === 1 ? 400 : null,
        potassium: null,
        magnesium: null,
        note: "",
      });
    for (const title of ["Vitamin D3", "Creatine"])
      if (random.chance(0.8))
        add("supplement", `${idOf(title)}-${date}`, {
          day: date,
          time: "08:00",
          title,
          quantity: title === "Creatine" ? 5 : 1,
          unit: title === "Creatine" ? "g" : "tablet",
          note: "",
        });
    if (n % 45 === 0 || date === start)
      add("intake", "intake-" + date, {
        from: date,
        kcal: random.whole(20, 24) * 100,
        protein: random.whole(80, 120),
        carbs: 270,
        fat: null,
        fibre: 30,
        water: 2500,
        note: "",
      });
  }

  // Groceries for the week and, twice a year, a template to plan from.
  function addWeek({ date, n, past }: Day) {
    if (past)
      foods.forEach(([name, unit], i) =>
        shared.push({
          kind: "tick",
          id: `${date}|${unit}|${name.toLowerCase()}`,
          archived: false,
          body: { week: date, done: i % 6 !== 5, quantity: 500, unknown: 0 },
        }),
      );
    if (n % 182 < 7)
      shared.push({
        kind: "template",
        id: "template-" + date,
        archived: false,
        body: {
          title: "Usual week from " + monday(date),
          days: 7,
          dishes: Array.from({ length: 14 }, (_, i) => {
            const [title, slot, picked] = dishes[2 + (i % 4)];
            return {
              offset: Math.floor(i / 2),
              time: times[slot as keyof typeof times],
              slot,
              title,
              servings: 2,
              items: itemsOf(picked, 2),
              steps: cookingSteps,
              link: "",
              note: "",
              portions: { [members[0]]: 1, [members[1]]: 1 },
            };
          }),
        },
      });
  }

  // Topics are recalled at growing distances, so a new recall can belong to an
  // old topic.
  function addLearning(day: Day) {
    const { date, n, weekday, past, random } = day;
    const learnedOn = (offset: number) => (offset + 3) % 7 < 6;
    if (past && learnedOn(n))
      add(
        "topic",
        "topic-" + date,
        {
          subject: random.pick(["System Design", "DSA", "Databases"]),
          title: "Topic " + n,
          cue: "What does it solve, and when does it stop working?",
          answer: "It bounds the work, and fails when the keys are skewed.",
          learned: date,
          minutes: 45,
          confidence: random.pick([1, 2, 3, 4, 5, null]),
          notebook: "Notebook 3",
          link: "",
          mistakes: "",
        },
        null,
        random.chance(0.03),
      );
    if (past)
      for (const distance of [0, 3, 14, 60, 200]) {
        const topic = shift(date, -distance);
        if (topic < start || !learnedOn(n - distance) || random.chance(0.15))
          continue;
        const attempt = distance === 0;
        add(
          "log",
          `log-${date}-${distance}`,
          {
            time: "07:30",
            type: attempt ? "Attempt" : "Recall",
            day: date,
            passed: random.chance(0.8),
            independent: random.chance(0.7),
            direction: attempt ? "" : "Cue to term",
            minutes: 10,
            note: "",
          },
          "topic-" + topic,
        );
      }
    // Study blocks go back to a topic from the days before.
    const topic = shift(date > end ? end : date, -(weekday === 6 ? 2 : 1));
    if (weekday === 5) return;
    const id = date + "-3";
    block(id, "Study", "Learn", date, "07:15", 90, {
      ...statusOf(day),
      kind: "routine",
    });
    if (topic >= start && learnedOn(dayNumber(topic)))
      add("study", "study-" + date, { entry: id }, "topic-" + topic);
  }

  // Two postings and one application, which runs for about a month. The last
  // ones still have rounds to come, and a few old rounds were never closed.
  function addApplication({ date, n, random }: Day) {
    const company = random.pick(["Northstar", "Atlas Works", "Forma Labs"]);
    for (const id of ["posting-" + date, "unused-" + date]) {
      const url = "https://careers.example/" + id;
      add(
        "posting",
        id,
        {
          role: "Senior Platform Engineer",
          company,
          city: "Bengaluru",
          work: "Hybrid",
          pay: "₹42–50 LPA",
          source: "Company site",
          provider: "",
          externalId: "",
          url,
          canonical: canonicalUrl(url),
          description:
            "Own the services behind the product. " +
            "Work with three teams on reliability, cost and delivery. ".repeat(
              8,
            ),
          gaps: "Capacity planning",
          notes: "",
        },
        null,
        id.startsWith("unused") && random.chance(0.3),
      );
    }
    const application = "application-" + date;
    add(
      "application",
      application,
      {
        channel: random.pick(["Direct", "Referral"] as const),
        cv: "Platform v3",
        referral: "",
        contact: "Mira Shah",
        step: "",
        followUp: shift(date, 7),
        offer: null,
      },
      "posting-" + date,
    );
    const last = random.pick(["Rejected", "Withdrawn", "Offer"] as const);
    for (const [stage, offset] of [
      ["Applied", 0],
      ["Screening", 6],
      ["Interviewing", 12],
      [last, 30],
    ] as const)
      if (shift(date, offset) <= end)
        add(
          "stage",
          `stage-${date}-${offset}`,
          { stage, day: shift(date, offset), note: "" },
          application,
        );
    [8, 15, 22].forEach((offset, i) => {
      const day = shift(date, offset);
      const open = day > end || n % 182 === 0;
      const id = `round-${date}-${i}`;
      add(
        "round",
        id,
        {
          title: ["Recruiter call", "Technical", "System design"][i],
          day,
          time: "14:30",
          zone: "Asia/Kolkata",
          minutes: 45,
          link: "",
          interviewer: "Rohan Das",
          prep: "Prepare one example for each point of the role.",
          outcome: open ? "Scheduled" : random.pick(["Passed", "Failed"]),
          questions: open ? "" : "How do you bound retries?",
          feedback: open ? "" : "Clear structure.",
          mistakes: "",
        },
        application,
      );
      const entry = `prep-block-${date}-${i}`;
      block(entry, "Interview prep", "Career", shift(day, -1), "20:45", 45, {
        status: open ? "Pending" : "Done",
      });
      add("prep", `prep-${date}-${i}`, { entry }, id);
      // What an interview showed was missing.
      if (!open && i === 1)
        add(
          "topic",
          "gap-" + date,
          {
            subject: "System Design",
            title: "Gap " + n,
            cue: "What was missing in the answer?",
            learned: "",
            minutes: null,
            confidence: null,
            notebook: "",
            link: "",
            mistakes: "Discussed failure cases too late.",
          },
          id,
        );
    });
  }
}
type Day = {
  date: string;
  n: number;
  weekday: number;
  past: boolean;
  random: Random;
};

// Three scripts a week, each with a shoot and a published post. Kept separate
// from yearsOf so callers can measure the marginal cost of Create alone.
export function createYears(years: number, end: string): Rec[] {
  const rows: Rec[] = [];
  for (let i = 0; i < years * 52 * 3; i++) {
    const day = shift(end, -Math.floor((i * 7) / 3)),
      id = "script-" + i;
    const own = { parent: id, archived: false };
    rows.push(
      {
        kind: "content",
        id,
        parent: null,
        archived: i % 5 === 4,
        body: {
          title: "Episode " + i,
          stage: "Published",
          concept: "",
          channel: "",
          format: "",
          references: "",
          script: "Film the sunrise. ".repeat(110),
          shots: [],
          location: "",
          gear: "",
          caption: "",
        },
      },
      {
        kind: "session",
        id: "shoot-" + i,
        ...own,
        body: {
          day,
          time: "06:00",
          type: "Shoot",
          minutes: 30,
          done: true,
          note: "",
        },
      },
      {
        kind: "post",
        id: "post-" + i,
        ...own,
        body: {
          day,
          time: "",
          platform: "Sample",
          published: day,
          link: "",
          note: "",
        },
      },
    );
  }
  return rows;
}
