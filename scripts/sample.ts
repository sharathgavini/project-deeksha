// Synthetic records for tests and `npm run demo -- --sample`. No real people.
import {
  canonicalUrl,
  type Bodies,
  type Rec,
  type Kind,
  type Category,
  type Demo,
} from "../src/trackTypes.ts";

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
    exercise("gym-bench", "Bench press", "Gym", "move:benchPress", "3 × 8"),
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
    exercise("rehab-bridge", "Glute bridge", "Rehab", "move:bridge", "2 × 12"),
    exercise("rehab-clam", "Clamshell", "Rehab", "move:clamshell", "2 × 12"),
    exercise("rehab-bird", "Bird dog", "Rehab", "move:birdDog", "2 × 8"),
    exercise(
      "rehab-plank",
      "Side plank",
      "Rehab",
      "move:sidePlank",
      "3 × 20 s",
    ),
    exercise(
      "rehab-raise",
      "Straight leg raise",
      "Rehab",
      "move:straightLegRaise",
      "2 × 10",
    ),
    exercise(
      "rehab-rotation",
      "External rotation",
      "Rehab",
      "move:externalRotation",
      "2 × 12",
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
