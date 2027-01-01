// Synthetic records for tests and `npm run demo -- --sample`. No real people.
import type { Dish, Shared } from "../src/contracts/household.ts";
import { canonicalUrl } from "../src/contracts/career.ts";
import type { BodyArea, Category, Demo } from "../src/contracts/exercises.ts";
import type { FoodItem } from "../src/contracts/nutrition.ts";
import type { Bodies, Kind, Rec } from "../src/contracts/records.ts";
import { portionsOf, scale } from "../web/features/nutrition/portions.ts";

export const sampleJobs = {
  version: 1,
  jobs: [
    {
      provider: "examplejobs",
      externalId: "K-204",
      url: "https://jobs.example/keystone/204",
      role: "Senior Platform Engineer",
      company: "Keystone",
      city: "Bengaluru",
      work: "Hybrid",
      pay: "₹40–48 LPA",
      source: "Weekly import",
    },
    {
      provider: "examplejobs",
      externalId: "O-118",
      url: "https://jobs.example/orbit/118",
      role: "Senior Software Engineer",
      company: "Orbit Studio",
      city: "Pune",
      work: "Remote",
      pay: "₹38–45 LPA",
      source: "Weekly import",
    },
  ],
};

export function sampleChanges(today: string): Rec[] {
  const on = (offset: number) =>
    new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
  const make = <K extends Kind>(
    kind: K,
    id: string,
    parent: string | null,
    body: Bodies[K],
  ) => ({ kind, id, parent, archived: false, body }) as Rec;
  const posting = (
    id: string,
    role: string,
    company: string,
    city: string,
    work: string,
    pay: string,
  ) => {
    const url = "https://careers.example/" + id;
    return make("posting", id, null, {
      role,
      company,
      city,
      work,
      pay,
      source: "Company site",
      provider: "",
      externalId: "",
      url,
      canonical: canonicalUrl(url),
      description: "Own the services behind the product.",
      gaps: "Capacity planning",
      notes: "",
    });
  };
  const application = (
    id: string,
    parent: string,
    patch: Partial<Bodies["application"]>,
  ) =>
    make("application", id, parent, {
      channel: "Direct",
      cv: "Platform v3",
      referral: "",
      contact: "",
      step: "",
      followUp: "",
      offer: null,
      ...patch,
    });
  const stage = (
    parent: string,
    name: Bodies["stage"]["stage"],
    offset: number,
  ) =>
    make("stage", parent + "-" + name.toLowerCase(), parent, {
      stage: name,
      day: on(offset),
      note: "",
    });
  const round = (
    id: string,
    parent: string,
    title: string,
    offset: number,
    time: string,
    patch: Partial<Bodies["round"]>,
  ) =>
    make("round", id, parent, {
      title,
      day: on(offset),
      time,
      zone: "Asia/Kolkata",
      minutes: 45,
      link: "",
      interviewer: "",
      prep: "",
      outcome: "Passed",
      questions: "",
      feedback: "",
      mistakes: "",
      ...patch,
    });
  const topic = (id: string, patch: Partial<Bodies["topic"]>) =>
    make("topic", id, null, {
      subject: "System Design",
      title: "",
      cue: "",
      learned: on(-1),
      minutes: 30,
      confidence: null,
      notebook: "",
      link: "",
      mistakes: "",
      ...patch,
    });
  return [
    posting(
      "northstar",
      "Senior Platform Engineer",
      "Northstar",
      "Bengaluru",
      "Hybrid",
      "₹42–50 LPA",
    ),
    posting(
      "atlas",
      "Engineering Manager",
      "Atlas Works",
      "Hyderabad",
      "Hybrid",
      "₹52–60 LPA",
    ),
    posting(
      "forma",
      "Staff Backend Engineer",
      "Forma Labs",
      "Remote",
      "India",
      "₹48–56 LPA",
    ),
    application("northstar-referral", "northstar", {
      channel: "Referral",
      referral: "Mira Shah",
      contact: "Mira Shah",
      step: "System design",
    }),
    application("northstar-direct", "northstar", {
      cv: "Platform v1",
      contact: "Ira Paul",
      step: "Closed",
    }),
    application("atlas-referral", "atlas", {
      channel: "Referral",
      cv: "Lead v2",
      contact: "Neha Rao",
      step: "Review offer",
      followUp: on(3),
      offer: {
        currency: "INR",
        base: 4800000,
        bonus: 600000,
        equity: null,
        joining: 200000,
        benefits: "Family health cover",
      },
    }),
    application("forma-direct", "forma", {
      cv: "Backend v4",
      contact: "Ravi Sen",
      step: "Review offer",
      followUp: on(1),
      offer: {
        currency: "INR",
        base: 5000000,
        bonus: 0,
        equity: 800000,
        joining: null,
        benefits: "Remote allowance",
      },
    }),
    stage("northstar-referral", "Applied", -13),
    stage("northstar-referral", "Screening", -10),
    stage("northstar-referral", "Interviewing", -6),
    stage("northstar-direct", "Applied", -94),
    stage("northstar-direct", "Withdrawn", -78),
    stage("atlas-referral", "Applied", -22),
    stage("atlas-referral", "Offer", -2),
    stage("forma-direct", "Applied", -11),
    stage("forma-direct", "Offer", -1),
    round(
      "northstar-design",
      "northstar-referral",
      "System design",
      1,
      "14:30",
      {
        minutes: 60,
        interviewer: "Rohan Das",
        link: "https://meet.example/northstar",
        prep: "Prepare a design for a queue that handles duplicate requests.",
        outcome: "Scheduled",
      },
    ),
    round(
      "northstar-technical",
      "northstar-referral",
      "Technical screening",
      -6,
      "11:00",
      {
        interviewer: "Sam Roy",
        questions: "How do you bound retries?",
        feedback: "Clear structure.",
        mistakes: "Discussed failure cases before setting retry limits.",
      },
    ),
    round(
      "northstar-recruiter",
      "northstar-referral",
      "Recruiter call",
      -10,
      "10:00",
      { minutes: 20, interviewer: "Mira Shah" },
    ),
    round(
      "northstar-portfolio",
      "northstar-direct",
      "Portfolio review",
      -80,
      "16:00",
      { interviewer: "Ira Paul", feedback: "Location did not suit." },
    ),
    topic("idempotency", {
      title: "Idempotency key",
      cue: "What lets a server recognise a repeated request?",
      notebook: "System Design / T001",
      confidence: 3,
    }),
    topic("two-pointers", {
      subject: "DSA",
      title: "Two pointers",
      cue: "Which approach finds a pair in a sorted array in linear time?",
      link: "https://problems.example/two-sum-sorted",
      learned: today,
      minutes: 45,
    }),
    make("log", "two-pointers-1", "two-pointers", {
      type: "Attempt",
      day: today,
      passed: true,
      independent: true,
      direction: "",
      minutes: 35,
      note: "Checked the empty input late.",
    }),
  ];
}

// A routine built from library items, ready to attach to a gym block.
export const sampleRoutine: Rec[] = [
  {
    kind: "library",
    id: "warm-up",
    parent: null,
    archived: false,
    body: {
      title: "Warm up",
      instructions: "Easy rowing, then arm circles.",
      link: "",
      amount: "",
      minutes: 10,
      category: "",
      demo: "",
    },
  },
  {
    kind: "library",
    id: "row",
    parent: null,
    archived: false,
    body: {
      title: "Seated row",
      instructions: "Pause for a second with the elbows back.",
      link: "https://exercises.example/seated-row",
      amount: "3 × 10",
      minutes: null,
      category: "Gym",
      demo: "move:row",
    },
  },
  {
    kind: "routine",
    id: "upper-body",
    parent: null,
    archived: false,
    body: {
      title: "Upper body",
      area: "Health",
      objective: "Keep every set controlled.",
      steps: [
        { item: "warm-up", amount: "", minutes: null },
        { item: "row", amount: "3 × 12", minutes: null },
      ],
    },
  },
];

// Synthetic Gym and Rehab routines for reviewing the movement icons. The names
// marked custom are not in the movement list and were given one by hand.
const exercise = (
  id: string,
  title: string,
  category: Category | "",
  demo: Demo,
  amount: string,
  instructions = "",
  equipment = "",
  bodyArea?: BodyArea,
): Rec => ({
  kind: "library",
  id,
  parent: null,
  archived: false,
  body: {
    title,
    instructions,
    link: "",
    amount,
    minutes: null,
    category,
    demo,
    equipment,
    ...(bodyArea && { bodyArea }),
  },
});
const exerciseRoutine = (
  id: string,
  title: string,
  objective: string,
  items: Rec[],
): Rec[] => [
  ...items,
  {
    kind: "routine",
    id,
    parent: null,
    archived: false,
    body: {
      title,
      area: "Health",
      objective,
      steps: items.map((r) => ({ item: r.id, amount: "", minutes: null })),
    },
  },
];
export const sampleGym = exerciseRoutine(
  "sample-gym",
  "Full body strength",
  "Keep every repetition controlled.",
  [
    exercise("gym-setup", "Set up the rack", "", "", "5 min"),
    exercise(
      "gym-squat",
      "Goblet squat",
      "Gym",
      "move:squat",
      "3 × 8",
      "Sit between the hips.",
    ),
    exercise(
      "gym-deadlift",
      "Romanian deadlift",
      "Gym",
      "move:deadlift",
      "3 × 8",
    ),
    exercise(
      "gym-bench",
      "Bench press",
      "Gym",
      "move:benchPress",
      "3 × 8",
      "Feet flat. Lower to the chest with control.",
      "Barbell and bench",
    ),
    exercise(
      "gym-row",
      "Seated row",
      "Gym",
      "move:row",
      "3 × 10",
      "Pause with the elbows back.",
    ),
    exercise(
      "gym-press",
      "Overhead press",
      "Gym",
      "move:overheadPress",
      "3 × 8",
      "",
      "Dumbbells",
    ),
    exercise("gym-pulldown", "Lat pulldown", "Gym", "move:pulldown", "3 × 10"),
    exercise("gym-lunge", "Split squat", "Gym", "move:lunge", "2 × 10"),
    // Custom.
    exercise("gym-custom", "Suitcase laps", "Gym", "move:carry", "4 × 20 m"),
  ],
);
export const sampleRehab = exerciseRoutine(
  "sample-rehab",
  "Rehab as prescribed",
  "Synthetic example. Follow your own prescription.",
  [
    exercise(
      "rehab-bridge",
      "Glute bridge",
      "Rehab",
      "move:bridge",
      "2 × 12",
      "",
      "",
      "Hips and glutes",
    ),
    exercise(
      "rehab-clam",
      "Clamshell",
      "Rehab",
      "move:clamshell",
      "2 × 12",
      "Keep the hips stacked. Slow on the way down.",
      "Light band",
      "Hips and glutes",
    ),
    exercise(
      "rehab-bird",
      "Bird dog",
      "Rehab",
      "move:birdDog",
      "2 × 8",
      "",
      "",
      "Back and core",
    ),
    exercise(
      "rehab-plank",
      "Side plank",
      "Rehab",
      "move:sidePlank",
      "3 × 20 s",
      "",
      "",
      "Back and core",
    ),
    exercise(
      "rehab-raise",
      "Straight leg raise",
      "Rehab",
      "move:straightLegRaise",
      "2 × 10",
      "",
      "",
      "Knees and quads",
    ),
    exercise(
      "rehab-rotation",
      "External rotation",
      "Rehab",
      "move:externalRotation",
      "2 × 12",
      "",
      "",
      "Shoulders",
    ),
    // Custom.
    exercise(
      "rehab-custom",
      "Flamingo drill",
      "Rehab",
      "move:balance",
      "3 × 30 s",
    ),
    exercise("rehab-notes", "Note how it felt", "", "", ""),
  ],
);

// Tiny synthetic uploads. Only the GIF holds a picture that can be shown: one
// pixel that changes colour.
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const box = (type: string, ...parts: (Buffer | string)[]) => {
  const body = Buffer.concat(parts.map((p) => Buffer.from(p as string)));
  return Buffer.concat([u32(body.length + 8), Buffer.from(type), body]);
};
export function sampleGif(frames = 2, seconds = 1) {
  const delay = Math.round((seconds * 100) / frames);
  const frame = (i: number) =>
    Buffer.from([
      ...[0x21, 0xf9, 4, 0, delay & 255, delay >> 8, 0, 0],
      ...[0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, i % 2 ? 0x4c : 0x44, 1, 0],
    ]);
  return Buffer.concat([
    Buffer.from("GIF89a"),
    Buffer.from([1, 0, 1, 0, 0x80, 0, 0, 255, 140, 60, 60, 140, 255]),
    ...Array.from({ length: frames }, (_, i) => frame(i)),
    Buffer.from([0x3b]),
  ]);
}
export const sampleMp4 = (seconds: number, brand = "isom") =>
  Buffer.concat([
    box("ftyp", brand, u32(0)),
    box(
      "moov",
      box("mvhd", u32(0), u32(0), u32(0), u32(1000), u32(seconds * 1000)),
      box("trak", box("mdia", box("hdlr", u32(0), u32(0), "vide"))),
    ),
  ]);
export function sampleWebp(frames: number, seconds: number) {
  const chunk = (type: string, body: Buffer) => {
    const size = Buffer.alloc(4);
    size.writeUInt32LE(body.length);
    return Buffer.concat([Buffer.from(type), size, body]);
  };
  const parts = Array.from({ length: frames }, () => {
    const body = Buffer.alloc(16);
    body.writeUIntLE(Math.round((seconds * 1000) / frames), 12, 3);
    return chunk("ANMF", body);
  });
  return chunk("RIFF", Buffer.concat([Buffer.from("WEBP"), ...parts]));
}
export function sampleWebm(seconds: number, type = "webm") {
  const part = (id: number[], body: Buffer) =>
    Buffer.concat([Buffer.from([...id, 0x80 | body.length]), body]);
  const length = Buffer.alloc(8);
  length.writeDoubleBE(seconds * 1000);
  const track = part([0xae], part([0x83], Buffer.from([1])));
  return Buffer.concat([
    part([0x1a, 0x45, 0xdf, 0xa3], part([0x42, 0x82], Buffer.from(type))),
    part(
      [0x18, 0x53, 0x80, 0x67],
      Buffer.concat([
        part([0x15, 0x49, 0xa9, 0x66], part([0x44, 0x89], length)),
        part([0x16, 0x54, 0xae, 0x6b], track),
      ]),
    ),
  ]);
}

// What was done in earlier gym and rehab plans, oldest first. Loads rise a
// little each time. Some sets fall short and some steps are partial or skipped.
export function sampleLogs(plans: Rec<"plan">[]): Rec<"progress">[] {
  const start: Record<string, number | null> = {
    "Goblet squat": 16,
    "Romanian deadlift": 40,
    "Bench press": 40,
    "Seated row": 35,
    "Overhead press": 10,
    "Lat pulldown": 35,
    "Split squat": 8,
    "Suitcase laps": 20,
  };
  const seen: Record<string, number> = {};
  return plans.flatMap((plan) => {
    const n = (seen[plan.body.title] = (seen[plan.body.title] ?? -1) + 1);
    return plan.body.steps.flatMap((step, i): Rec<"progress">[] => {
      // Now and then a step is not logged at all.
      if ((n * 3 + i) % 11 === 10) return [];
      const rehab = step.category === "Rehab";
      const skipped = rehab && (n + i) % 9 === 8;
      const short = (n + i) % 5 === 4;
      const [, sets, count, unit] =
        step.amount.match(/^(\d+) × (\d+)( s)?$/) ?? [];
      const load = start[step.title];
      const performed = Array.from({ length: Number(sets ?? 0) }, (_, k) => ({
        reps: unit ? null : Number(count) - (short && k === 2 ? 2 : 0),
        load:
          load == null
            ? null
            : load + Math.floor(n / 2) * (load > 20 ? 2.5 : 2),
        unit: "kg" as const,
        seconds: unit ? Number(count) - (short ? 5 : 0) : null,
      }));
      return [
        {
          kind: "progress",
          id: plan.id + "-" + step.key,
          parent: plan.id,
          archived: false,
          body: {
            step: step.key,
            state: skipped ? "Skipped" : rehab && short ? "Partial" : "Done",
            actual: "",
            note: "",
            day: plan.body.day,
            ...(step.category &&
              !skipped && {
                sets: performed,
                discomfort: rehab ? Math.max(0, 4 - Math.floor(n / 3)) : null,
              }),
          },
        },
      ];
    });
  });
}

// Four weeks of rides and sleep with ordinary gaps, FTP tests, goals and
// symptoms. Gym and rehab logs belong to plans, so sampleLogs adds those.
export function sampleTraining(today: string): Rec[] {
  const on = (offset: number) =>
    new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
  const make = <K extends Kind>(kind: K, id: string, body: Bodies[K]) =>
    ({ kind, id, parent: null, archived: false, body }) as Rec;
  const rides: [number, number | null, number | null, number | null, string][] =
    [
      [-27, 18.4, 50, 128, ""],
      [-25, 22.1, 58, 134, ""],
      [-22, 48.6, 132, 121, "Long ride with two climbs."],
      [-20, 20.3, 54, 131, ""],
      [-18, null, 45, 118, "Indoor trainer, no distance."],
      [-15, 52.2, 138, 125, ""],
      [-13, 21.7, 55, 137, ""],
      [-11, 24.0, 61, 140, ""],
      [-8, 55.8, 144, 129, "Steady, ate every 40 minutes."],
      [-6, 22.9, 57, 139, ""],
      [-4, 25.3, 62, 145, ""],
      [-3, 0, 12, null, "Puncture at the gate."],
      [-1, 24.8, 60, 147, ""],
    ];
  const nights: (number | null)[] = [
    445,
    430,
    null,
    415,
    460,
    480,
    425,
    440,
    435,
    395,
    null,
    450,
    470,
    430,
    445,
    420,
    410,
    455,
    465,
    null,
    440,
  ];
  const symptom = (
    id: string,
    offset: number,
    patch: Partial<Bodies["symptom"]>,
  ) =>
    make("symptom", id, {
      day: on(offset),
      time: "",
      area: "Left knee",
      type: "Stiffness",
      severity: null,
      when: "",
      entry: "",
      note: "",
      ...patch,
    });
  return [
    ...rides.map(([offset, km, minutes, power, note], i) =>
      make("ride", "sample-ride-" + i, {
        day: on(offset),
        time: "05:35",
        km,
        minutes,
        power,
        entry: "",
        note,
      }),
    ),
    ...nights.flatMap((minutes, i) =>
      minutes === null
        ? []
        : [
            make("sleep", "sleep-" + on(i - 20), {
              day: on(i - 20),
              minutes,
              bed: "22:35",
              wake: "06:15",
              quality: i % 3 ? 3 + (i % 2) : null,
              note: "",
            }),
          ],
    ),
    make("ftp", "sample-ftp-1", { day: on(-27), watts: 188, note: "20 min" }),
    make("ftp", "sample-ftp-2", { day: on(-5), watts: 196, note: "20 min" }),
    ...(
      [
        ["Ride distance", 100],
        ["Gym sessions", 3],
        ["Sleep", 450],
        ["FTP", 210],
      ] as const
    ).map(([metric, value], i) =>
      make("goal", "sample-goal-" + i, {
        metric,
        value,
        from: on(-27),
        due: metric === "FTP" ? on(60) : "",
        note: "",
      }),
    ),
    symptom("sample-symptom-1", -16, { severity: 4, when: "After exercise" }),
    symptom("sample-symptom-2", -9, { severity: 3, when: "Next day" }),
    symptom("sample-symptom-3", -2, {
      type: "Pain",
      severity: 2,
      when: "During exercise",
      note: "Eased after the first set.",
    }),
  ];
}

// Two weeks of food. Some ingredients have no nutrition on purpose, and some
// days have nothing logged.
export function sampleFood(today: string): Rec[] {
  const on = (offset: number) =>
    new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
  const make = <K extends Kind>(
    kind: K,
    id: string,
    body: Bodies[K],
    parent: string | null = null,
  ) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
  type Values = [
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  const item = (
    name: string,
    quantity: number | null,
    unit: FoodItem["unit"],
    [kcal, protein, carbs, fat, fibre]: Values = [null, null, null, null, null],
  ): FoodItem => ({
    name,
    quantity,
    unit,
    kcal,
    protein,
    carbs,
    fat,
    fibre,
  });
  const recipe = (
    id: string,
    title: string,
    servings: number,
    items: FoodItem[],
    patch: Partial<Bodies["recipe"]> = {},
  ) =>
    make("recipe", id, {
      title,
      servings,
      prep: 10,
      cook: null,
      items,
      steps: "",
      diet: "Vegetarian",
      storage: "",
      link: "",
      clip: "",
      ...patch,
    });
  const oats = recipe(
    "sample-oats",
    "Overnight oats",
    1,
    [
      item("Rolled oats", 50, "g", [190, 6.5, 33, 3.5, 5]),
      item("Milk", 200, "ml", [124, 6.4, 9.6, 6.2, 0]),
      item("Chia seeds", 10, "g", [49, 1.7, 4.2, 3.1, 3.4]),
      item("Banana", 1, "piece", [105, 1.3, 27, 0.4, 3.1]),
    ],
    {
      steps:
        "Stir the oats, milk and chia seeds together.\nChill overnight.\nSlice the banana on top.",
      storage: "Keeps for two days in the fridge without the banana.",
    },
  );
  const curry = recipe(
    "sample-curry",
    "Chickpea curry with rice",
    4,
    [
      item("Cooked chickpeas", 480, "g", [787, 42.7, 131, 12.4, 36.5]),
      item("Tomatoes", 400, "g", [72, 3.5, 15.6, 0.8, 4.8]),
      item("Onion", 2, "piece", [88, 2.4, 20.6, 0.2, 3.7]),
      item("Oil", 2, "tbsp", [239, 0, 0, 27, 0]),
      item("Cooked rice", 600, "g", [780, 16.2, 169, 1.7, 2.4]),
    ],
    {
      cook: 30,
      steps:
        "Fry the onion in the oil.\nAdd the tomatoes and cook them down.\nAdd the chickpeas and simmer for 15 minutes.\nServe with the rice.",
      diet: "Vegan",
      storage: "Three days in the fridge, or freeze without the rice.",
    },
  );
  const wrap = recipe(
    "sample-wrap",
    "Paneer wrap",
    2,
    [
      item("Paneer", 200, "g", [588, 37, 5, 47, 0]),
      item("Whole wheat roti", 4, "piece", [420, 12, 72, 9, null]),
      item("Mixed salad", 1, "cup"),
      item("Mint chutney", null, "tbsp"),
    ],
    {
      cook: 12,
      steps: "Grill the paneer.\nWarm the rotis.\nFill and roll.",
      diet: "Vegetarian, no egg",
    },
  );
  const soup = recipe(
    "sample-soup",
    "Lentil soup",
    3,
    [
      item("Red lentils", 200, "g"),
      item("Carrot", 2, "piece"),
      item("Water", 1, "L"),
      item("Salt", null, "tsp"),
    ],
    { cook: 25, steps: "Simmer everything until soft.", diet: "Vegan" },
  );
  const portion = (r: Rec<"recipe">, portions: number) =>
    portionsOf(r.body, portions).map((i) => ({
      ...i,
      portioned: true as const,
    }));
  const days = Array.from({ length: 14 }, (_, i) => i - 13);
  // From this Monday on, dinner is planned together in sampleHome.
  const monday = (new Date(today).getUTCDay() + 6) % 7;
  const together = (m: Rec<"meal">) =>
    m.body.slot === "Dinner" && m.body.day >= on(-monday);
  const planned = days.flatMap((offset) =>
    (
      [
        [oats, "Breakfast", "07:45"],
        [offset % 3 ? curry : soup, "Lunch", "13:00"],
        [offset % 2 ? wrap : curry, "Dinner", "20:00"],
      ] as const
    ).map(([r, slot, time]) =>
      make(
        "meal",
        `sample-meal${offset}-${slot}`,
        {
          day: on(offset),
          time,
          slot,
          title: r.body.title,
          portions: 1,
          items: portion(r, 1),
          steps: r.body.steps,
          note: "",
          origin: "recipe",
        },
        r.id,
      ),
    ),
  );
  const soy = {
    ...item("Soy milk", 200, "ml", [80, 7, 4, 3.6, 1.2]),
    instead: "Milk",
  };
  const toast = item("Toast", 50, "g", [135, 4.5, 25, 1.6, null]);
  const eaten = planned.flatMap((m, i) => {
    const offset = days[Math.floor(i / 3)];
    const { steps, ...body } = m.body;
    // Nothing on two days, a missed dinner, and later meals today still open.
    if ([-9, -4].includes(offset) || (offset === -6 && i % 3 === 2)) return [];
    if (offset === 0 && i % 3) return [];
    const portions = offset === -2 && i % 3 === 1 ? 1.5 : 1;
    const dish = together(m) && { dish: "sample-dish-" + m.body.day };
    return [
      make(
        "food",
        m.id.replace("meal", "food"),
        {
          ...body,
          portions,
          items: [
            ...scale(body.items, portions).map((x) =>
              x.name === "Milk" && offset % 4 === 0 ? soy : x,
            ),
            // Added by hand to the soup.
            ...(offset === -3 && i % 3 === 1 ? [toast] : []),
          ],
          note: "",
          origin: "plan",
          ...dish,
        },
        dish ? null : m.id,
      ),
    ];
  });
  const snacks = days
    .filter((offset) => offset % 2 && offset !== -9)
    .map((offset) =>
      make("food", "sample-snack" + offset, {
        day: on(offset),
        time: "17:10",
        slot: "Snack",
        title: offset % 3 ? "Roasted peanuts" : "Office samosa",
        portions: 1,
        items: [
          offset % 3
            ? item("Roasted peanuts", 30, "g", [176, 7.7, 4.8, 14.9, 2.4])
            : item("Office samosa", 1, "piece"),
        ],
        note: "",
        origin: "typed",
      }),
    );
  const drink = (
    id: string,
    offset: number,
    time: string,
    patch: Partial<Bodies["drink"]>,
  ) =>
    make("drink", id + offset, {
      day: on(offset),
      time,
      title: "Water",
      ml: null,
      sodium: null,
      potassium: null,
      magnesium: null,
      note: "",
      ...patch,
    });
  const drinks = days
    .filter((offset) => offset !== -9)
    .flatMap((offset) => [
      drink("sample-water-a", offset, "06:50", {
        title: "Electrolyte drink",
        ml: 750,
        sodium: 500,
        potassium: 200,
      }),
      drink("sample-water-b", offset, "08:15", { ml: 500 }),
      ...(offset < 0
        ? [
            drink("sample-water-c", offset, "14:30", { ml: 750 }),
            drink("sample-water-d", offset, "18:30", {
              ml: offset % 3 ? 500 : 250,
            }),
          ]
        : []),
    ]);
  const doses = days
    .filter((offset) => offset % 5)
    .flatMap((offset) => [
      make("supplement", "sample-d3" + offset, {
        day: on(offset),
        time: "08:00",
        title: "Vitamin D3",
        quantity: 1,
        unit: "tablet",
        note: "",
      }),
      make("supplement", "sample-creatine" + offset, {
        day: on(offset),
        time: "08:00",
        title: "Creatine",
        quantity: 5,
        unit: "g",
        note: "",
      }),
    ]);
  const targets = (
    [
      [-13, 2100, 110],
      [-5, 2200, 120],
    ] as const
  ).map(([offset, kcal, protein]) =>
    make("intake", "intake-" + on(offset), {
      from: on(offset),
      kcal,
      protein,
      carbs: 270,
      fat: null,
      fibre: 30,
      water: 2500,
      note: "",
    }),
  );
  return [
    oats,
    curry,
    wrap,
    soup,
    ...targets,
    ...planned.filter((m) => !together(m)),
    ...eaten,
    ...snacks,
    ...drinks,
    ...doses,
  ];
}

// Dinners for this week and most of the next one, shared by two people. The
// dinners match the food logged in sampleFood.
export function sampleHome(
  today: string,
  me: number,
  partner: number,
): { shared: Shared<"dish" | "template">[]; log: Rec<"food"> } {
  const on = (offset: number) =>
    new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
  const recipes = new Map(
    sampleFood(today)
      .filter((r) => r.kind === "recipe")
      .map((r) => [r.id, r.body]),
  );
  const dish = (
    recipe: string,
    portions: [number, number],
    slot: Dish["slot"] = "Dinner",
    note = "",
  ) => {
    const { title, servings, items, steps, link } = recipes.get(recipe)!;
    return {
      time: { Dinner: "20:00", Lunch: "13:00", Breakfast: "08:30", Snack: "" }[
        slot
      ],
      slot,
      title,
      servings,
      items,
      steps,
      link,
      note,
      portions: { [me]: portions[0], [partner]: portions[1] },
    };
  };
  const start = -((new Date(today).getUTCDay() + 6) % 7);
  const shared = Array.from({ length: 13 }, (_, i) => start + i).flatMap(
    (offset): Shared<"dish">[] => {
      const place = (id: string, body: ReturnType<typeof dish>) =>
        ({
          kind: "dish",
          id,
          archived: false,
          body: { day: on(offset), ...body },
        }) as const;
      const weekend = offset - start === 6;
      return [
        place(
          "sample-dish-" + on(offset),
          dish(
            offset % 2 ? "sample-wrap" : "sample-curry",
            // Now and then only one of them eats at home.
            offset === start + 8 ? [0, 1] : [1, offset % 3 ? 1 : 1.5],
          ),
        ),
        ...(weekend
          ? [
              place(
                "sample-brunch-" + on(offset),
                dish(
                  "sample-oats",
                  [1, 1],
                  "Breakfast",
                  "Soak the night before.",
                ),
              ),
            ]
          : []),
      ];
    },
  );
  const oats = dish("sample-oats", [1.5, 1], "Breakfast");
  const curry = shared.find((d) => d.body.title.startsWith("Chickpea"))!.body;
  return {
    shared: [
      ...shared,
      {
        kind: "template",
        id: "sample-ride-day",
        archived: false,
        body: {
          title: "Long ride day",
          days: 1,
          dishes: [
            { offset: 0, ...oats },
            { offset: 0, ...dish("sample-curry", [1.5, 1], "Lunch") },
          ],
        },
      },
    ],
    // The partner's own log, which only the partner can see.
    log: {
      kind: "food",
      id: "partner-log",
      parent: null,
      archived: false,
      body: {
        day: on(-1),
        time: "20:15",
        slot: "Dinner",
        title: curry.title,
        portions: 1,
        items: portionsOf(curry, 1),
        note: "Partner only",
        origin: "plan",
        dish: "sample-dish-" + on(-1),
      },
    },
  };
}
