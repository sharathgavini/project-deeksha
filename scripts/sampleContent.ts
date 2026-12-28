// Invented content for a synthetic account, in every state that Create has.
import type { Bodies, Rec } from "../src/contracts/records.ts";

type Body = Bodies["content"];
type Work = Bodies["session"]["type"];
type Row = {
  title: string;
  stage: Body["stage"];
  more?: Partial<Body>;
  // Days from today, a time, and minutes.
  work?: [Work, number, string, number | null, boolean][];
  // The platform, the planned day, a time, and the day it was published.
  posts?: [string, number | null, string, number | null][];
  archived?: boolean;
};
const shots = (done: number, ...list: string[]) =>
  list.map((text, i) => ({ text, done: i < done }));
const rows: Row[] = [
  { title: "Sample: rain on the balcony", stage: "Idea" },
  {
    title: "Sample: three mugs, three moods",
    stage: "Idea",
    more: { concept: "Same tea, three cups, three kinds of light." },
  },
  {
    title: "Sample: a map of quiet streets",
    stage: "Idea",
    more: { channel: "Sample City Notes", format: "Carousel" },
    work: [["Ideation", 1, "18:00", 30, false]],
  },
  {
    title: "Sample: bread in one bowl",
    stage: "Script",
    more: {
      ...{ channel: "Sample Kitchen", format: "Reel" },
      concept: "No kneading, one bowl, one night.",
      script:
        "Hook: this dough takes two minutes.\nMix, cover, sleep.\nMorning: fold, bake, listen to the crust.",
      references: "Notes from an invented cookbook, page 12",
    },
    work: [
      ["Scripting", 0, "16:00", 45, false],
      ["Shoot", 5, "", 90, false],
    ],
    posts: [["Instagram", 9, "18:30", null]],
  },
  {
    title: "Sample: sunrise by the lake",
    stage: "Shot list",
    more: {
      ...{ channel: "Sample City Notes", format: "Short film" },
      location: "The invented lake, east gate",
      gear: "Camera, 35 mm lens, tripod, spare battery",
      script: "No words. Wind, birds, one bicycle bell.",
      shots: shots(
        1,
        "Wide of the water before light",
        "Hands on a warm cup",
        "Bicycle passing left to right",
        "First light on the reeds",
      ),
    },
    work: [
      ["Scripting", -2, "17:00", 30, true],
      ["Shoot", 2, "05:45", 120, false],
      ["Shoot", 8, "05:45", 120, false],
      ["Edit", 12, "", 90, false],
    ],
    posts: [
      ["YouTube", 16, "10:00", null],
      ["Instagram", 17, "18:00", null],
    ],
  },
  {
    title: "Sample: desk reset in a minute",
    stage: "Filming",
    more: {
      ...{ channel: "Sample Studio", format: "Reel" },
      shots: shots(
        2,
        "The mess",
        "Everything off",
        "Wipe",
        "Three things back",
      ),
    },
    work: [["Shoot", 0, "11:00", 40, false]],
    posts: [["Instagram", 6, "", null]],
  },
  {
    title: "Sample: how the chair was mended",
    stage: "Editing",
    more: {
      ...{ channel: "Sample Studio", format: "Long video" },
      script: "Start with the broken joint. End with someone sitting down.",
    },
    work: [
      ["Shoot", -6, "10:00", 150, true],
      ["Edit", 1, "14:00", 120, false],
      ["Edit", 3, "14:00", 60, false],
    ],
    posts: [["YouTube", 10, "09:00", null]],
  },
  {
    title: "Sample: five plants that forgive",
    stage: "Scheduled",
    more: {
      ...{ channel: "Sample City Notes", format: "Carousel" },
      caption: "Forgets to water. Plants do not mind. #sample",
    },
    work: [["Edit", -3, "15:00", 60, true]],
    posts: [
      ["Instagram", 4, "19:00", null],
      ["LinkedIn", 22, "09:30", null],
    ],
  },
  {
    title: "Sample: soup for a grey day",
    stage: "Scheduled",
    more: {
      ...{ channel: "Sample Kitchen", format: "Reel" },
      caption: "Grey outside, orange inside. #sample",
    },
    work: [["Edit", -5, "", 45, true]],
    // Its day passed and nobody said that it went out.
    posts: [["Instagram", -2, "18:00", null]],
  },
  {
    title: "Sample: ten minutes of stretching",
    stage: "Published",
    more: { channel: "Sample Studio", format: "Long video" },
    work: [["Edit", -9, "", 60, true]],
    posts: [
      ["YouTube", -5, "08:00", -4],
      ["Instagram", -1, "08:00", null],
    ],
  },
  {
    title: "Sample: the oldest shop in town",
    stage: "Review",
    more: { channel: "Sample City Notes", format: "Short film" },
    work: [["Shoot", -14, "16:00", 90, true]],
    posts: [["YouTube", -8, "10:00", -8]],
  },
  {
    title: "Sample: an idea put aside",
    stage: "Idea",
    more: { concept: "Too much like the one about mugs." },
    archived: true,
  },
];

export function sampleContent(on: (days: number) => string): Rec[] {
  return rows.flatMap((row, n): Rec[] => {
    const id = "fill-content-" + (n + 1);
    const own = { parent: id, archived: false };
    return [
      {
        ...{ kind: "content", id, parent: null, archived: !!row.archived },
        body: {
          ...{ title: row.title, stage: row.stage, concept: "", channel: "" },
          ...{ format: "", references: "", script: "", shots: [], gear: "" },
          ...{ location: "", caption: "", ...row.more },
        },
      },
      ...(row.work ?? []).map(([type, day, time, minutes, done], i): Rec => ({
        ...{ kind: "session", id: `${id}-work-${i + 1}`, ...own },
        body: { type, day: on(day), time, minutes, done, note: "" },
      })),
      ...(row.posts ?? []).map(([platform, day, time, went], i): Rec => ({
        ...{ kind: "post", id: `${id}-post-${i + 1}`, ...own },
        body: {
          ...{ platform, time, note: "" },
          day: day === null ? "" : on(day),
          published: went === null ? "" : on(went),
          link: went === null ? "" : "https://video.example/sample-" + (n + 1),
        },
      })),
    ];
  });
}
