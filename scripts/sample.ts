// Synthetic records for tests and `npm run demo -- --sample`. No real people.
import {
  canonicalUrl,
  type Bodies,
  type Rec,
  type Kind,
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
