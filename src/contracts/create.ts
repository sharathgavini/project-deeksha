// Content from the first idea to its posts. Working on it, and posting it on
// each platform, are planned apart from the stage it is in.
import {
  whole,
  withOptional,
  type Check,
  type Checks,
  clock,
  day,
  line,
  long,
  minutes,
  named,
  oneOf,
  orBlank,
  orNull,
  shape,
  web,
} from "./checks.ts";

export const contentStages = [
  "Idea",
  "Script",
  "Shot list",
  "Filming",
  "Editing",
  "Scheduled",
  "Published",
  "Review",
] as const;
export const sessionTypes = ["Ideation", "Scripting", "Shoot", "Edit"] as const;

export type Shot = { text: string; done: boolean };
export type CreateBodies = {
  content: {
    title: string;
    // Only ever set by hand.
    stage: (typeof contentStages)[number];
    concept: string;
    channel: string;
    format: string;
    references: string;
    script: string;
    shots: Shot[];
    location: string;
    gear: string;
    caption: string;
  };
  session: {
    type: (typeof sessionTypes)[number];
    day: string;
    time: string;
    minutes: number | null;
    done: boolean;
    note: string;
  };
  // One for each platform. `day` and `time` are the plan and stay when it is
  // published. A blank `published` means that it is not.
  post: {
    platform: string;
    day: string;
    time: string;
    published: string;
    views?: number | null;
    likes?: number | null;
    comments?: number | null;
    lessons?: string;
    link: string;
    note: string;
  };
};
export const maxShots = 200;
const shot = shape<Shot>({ text: named, done: oneOf([true, false]) });
const shots: Check = (v) =>
  Array.isArray(v) && v.length <= maxShots && v.every(shot);

export const createChecks: Checks<CreateBodies> = {
  content: shape<CreateBodies["content"]>({
    title: named,
    stage: oneOf(contentStages),
    concept: long,
    channel: line,
    format: line,
    references: long,
    script: long,
    shots,
    location: line,
    gear: long,
    caption: long,
  }),
  session: shape<CreateBodies["session"]>({
    type: oneOf(sessionTypes),
    day,
    time: orBlank(clock),
    minutes: orNull(minutes),
    done: oneOf([true, false]),
    note: long,
  }),
  post: withOptional<CreateBodies["post"]>(
    {
      platform: named,
      day: orBlank(day),
      time: orBlank(clock),
      published: orBlank(day),
      link: orBlank(web),
      note: long,
    },
    {
      views: orNull(whole(0, 1e10)),
      likes: orNull(whole(0, 1e10)),
      comments: orNull(whole(0, 1e10)),
      lessons: long,
    },
  ),
};
