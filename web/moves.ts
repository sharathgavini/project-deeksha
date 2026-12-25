import type { Move } from "../src/trackTypes.ts";

// Demonstrations are poses, not pictures. Each movement gives the start and end
// of one repetition for a small jointed figure, and StepIcon moves the joints.
// To add one, name it in `moves` (src/trackTypes.ts) and describe it here.
//
// Units are the 32 wide drawing with the floor at 24 and its top edge at -3. Angles are in degrees,
// clockwise from pointing right, so -90 is up. The figure faces right.
type Point = [x: number, y: number];
// A limb reaches for a point, bending its elbow or knee to one side, or holds
// the given upper and lower angles.
type Limb = { to: Point; bend: 1 | -1 } | { at: Point };
type Pose = {
  hip: Point;
  torso: number;
  arm: Limb;
  leg: Limb;
  // The far arm and leg, only where they do something different.
  arm2?: Limb;
  leg2?: Limb;
  toe?: number;
  // Where the head points, when the neck bends.
  head?: number;
};
export type Movement = {
  label: string;
  group: "Gym" | "Rehab";
  // Names and aliases that suggest this movement.
  names: RegExp;
  from: Pose;
  to: Pose;
  // Fixed equipment.
  prop?: Point[][];
  // Seen from the front, so neither arm nor leg is the far one.
  front?: true;
  // What carries the weight.
  load?: "hand" | "foot";
};

const reach = (x: number, y: number, bend: 1 | -1 = 1): Limb => ({
  to: [x, y],
  bend,
});
// Knees bend forward unless told otherwise.
const step = (x: number, y: number, bend: 1 | -1 = -1): Limb => ({
  to: [x, y],
  bend,
});
const at = (upper: number, lower: number): Limb => ({ at: [upper, lower] });
const stand: Pose = {
  hip: [14, 13],
  torso: -90,
  arm: at(95, 80),
  leg: step(14, 23),
};
const supine: Pose = {
  hip: [15, 22.5],
  torso: 180,
  arm: at(8, 0),
  leg: step(20, 23),
};
const front: Pose = {
  hip: [16, 13],
  torso: -90,
  arm: at(75, 85),
  arm2: at(105, 95),
  leg: step(18, 23),
  leg2: step(14, 23, 1),
};
const plank: Pose = {
  hip: [18.2, 20.6],
  torso: -170,
  arm: at(90, 180),
  leg: at(14, 14),
  toe: 80,
};

export const movements: Record<Move, Movement> = {
  squat: {
    label: "Squat",
    group: "Gym",
    names: /(?<!split |wall )squats?$|sit to stand|box sit/,
    from: { ...stand, arm: reach(18, 9.5) },
    to: {
      hip: [10.5, 19],
      torso: -62,
      arm: reach(18.2, 15.5),
      leg: step(14, 23),
    },
    load: "hand",
  },
  deadlift: {
    label: "Deadlift or hip hinge",
    group: "Gym",
    names: /deadlift|rdl|hip hinge|good morning/,
    from: { ...stand, arm: reach(15.5, 13.4) },
    to: {
      hip: [9.5, 14.5],
      torso: -22,
      arm: at(88, 90),
      leg: step(14, 23),
    },
    load: "hand",
  },
  lunge: {
    label: "Lunge or split squat",
    group: "Gym",
    names: /lunge|split squat/,
    from: {
      hip: [15, 14],
      torso: -90,
      arm: at(92, 88),
      leg: step(19, 23),
      leg2: step(10.5, 22.5),
    },
    to: {
      hip: [14.5, 18],
      torso: -88,
      arm: at(92, 88),
      leg: step(19, 23),
      leg2: step(8, 22.5),
    },
    load: "hand",
  },
  stepUp: {
    label: "Step-up",
    group: "Gym",
    names: /step[ -]?(up|down)s?$/,
    from: {
      hip: [12, 13.5],
      torso: -80,
      arm: at(70, 50),
      leg: step(18, 19.5),
      leg2: step(10.5, 23),
    },
    to: {
      hip: [18, 11.2],
      torso: -90,
      arm: at(110, 80),
      leg: step(18, 19.5),
      leg2: step(19, 19),
    },
    prop: [
      [
        [14.5, 24],
        [14.5, 20.5],
        [27.5, 20.5],
        [27.5, 24],
      ],
    ],
  },
  legPress: {
    label: "Leg press",
    group: "Gym",
    names: /leg press/,
    from: {
      hip: [11, 21],
      torso: -130,
      arm: at(60, 20),
      leg: step(15.5, 17.2),
      toe: -110,
    },
    to: {
      hip: [11, 21],
      torso: -130,
      arm: at(60, 20),
      leg: step(19.4, 15.8),
      toe: -110,
    },
    prop: [
      [
        [4, 13.5],
        [11.5, 24],
      ],
    ],
    load: "foot",
  },
  legExtension: {
    label: "Leg extension",
    group: "Gym",
    names: /(leg|knee) extension/,
    from: {
      hip: [11, 16],
      torso: -98,
      arm: at(90, 60),
      leg: at(0, 100),
      toe: 10,
    },
    to: {
      hip: [11, 16],
      torso: -98,
      arm: at(90, 60),
      leg: at(0, 5),
      toe: -75,
    },
    prop: [
      [
        [8.5, 7.5],
        [9, 18],
        [15.5, 18],
      ],
      [
        [12, 18],
        [12, 24],
      ],
    ],
    load: "foot",
  },
  legCurl: {
    label: "Leg curl",
    group: "Gym",
    names: /(leg|hamstring|nordic) curl/,
    from: {
      hip: [16, 16.5],
      torso: 180,
      arm: at(90, 60),
      leg: at(0, 5),
      toe: 60,
    },
    to: {
      hip: [16, 16.5],
      torso: 180,
      arm: at(90, 60),
      leg: at(0, -110),
      toe: -60,
    },
    prop: [
      [
        [8, 18.5],
        [20, 18.5],
      ],
      [
        [10, 18.5],
        [10, 24],
      ],
      [
        [18, 18.5],
        [18, 24],
      ],
    ],
    load: "foot",
  },
  hipThrust: {
    label: "Hip thrust",
    group: "Gym",
    names: /hip thrust/,
    from: {
      hip: [14.5, 21.5],
      torso: -145,
      arm: at(40, 10),
      leg: step(21, 23),
    },
    to: {
      hip: [15.5, 17],
      torso: -178,
      arm: at(20, 0),
      leg: step(21, 23),
    },
    prop: [
      [
        [4, 24],
        [4, 19],
        [9, 19],
        [9, 24],
      ],
    ],
    load: "hand",
  },
  benchPress: {
    label: "Bench or floor press",
    group: "Gym",
    names: /(bench|chest|floor|incline|dumbbell|db) press/,
    from: {
      hip: [18, 16.5],
      torso: 180,
      arm: reach(12, 13.2),
      leg: step(23, 23),
    },
    to: {
      hip: [18, 16.5],
      torso: 180,
      arm: reach(11.5, 9.6),
      leg: step(23, 23),
    },
    prop: [
      [
        [7, 18.5],
        [19, 18.5],
      ],
      [
        [9, 18.5],
        [9, 24],
      ],
      [
        [17, 18.5],
        [17, 24],
      ],
    ],
    load: "hand",
  },
  pushUp: {
    label: "Push-up",
    group: "Gym",
    names: /(push|press)[ -]?ups?$/,
    from: {
      hip: [17.6, 18.8],
      torso: -158,
      arm: reach(11.5, 23.3),
      leg: at(24, 24),
      toe: 80,
    },
    to: {
      hip: [17.2, 21.4],
      torso: -175,
      arm: reach(11.5, 23.3),
      leg: at(9, 9),
      toe: 80,
    },
  },
  overheadPress: {
    label: "Overhead press",
    group: "Gym",
    names: /(overhead|shoulder|military|arnold) press/,
    from: { ...stand, arm: reach(17.3, 6.5) },
    to: { ...stand, arm: at(-68, -86) },
    load: "hand",
  },
  pulldown: {
    label: "Lat pulldown",
    group: "Gym",
    names: /pull ?-?downs?$/,
    from: {
      hip: [12, 17.5],
      torso: -90,
      arm: at(-70, -75),
      leg: step(17, 23),
    },
    to: { hip: [12, 17.5], torso: -100, arm: at(80, -55), leg: step(17, 23) },
    prop: [
      [
        [9, 19.5],
        [15, 19.5],
      ],
      [
        [12, 19.5],
        [12, 24],
      ],
    ],
    load: "hand",
  },
  pullUp: {
    label: "Pull-up or chin-up",
    group: "Gym",
    names: /(pull|chin)[ -]?ups?$/,
    from: {
      hip: [14, 15],
      torso: -90,
      arm: reach(14.5, 1.8),
      leg: at(80, 140),
      toe: 80,
    },
    to: {
      hip: [13, 10.8],
      torso: -95,
      arm: reach(14.5, 1.8),
      leg: at(80, 140),
      toe: 80,
    },
    prop: [
      [
        [8, 1.2],
        [21, 1.2],
      ],
    ],
  },
  dip: {
    label: "Dip",
    group: "Gym",
    names: /\bdips?$/,
    from: {
      hip: [13, 13.4],
      torso: -85,
      arm: reach(14, 13.6),
      leg: at(65, 165),
      toe: 90,
    },
    to: {
      hip: [12, 16.6],
      torso: -65,
      arm: reach(14, 13.6),
      leg: at(65, 165),
      toe: 90,
    },
    prop: [
      [
        [10, 14.4],
        [19, 14.4],
      ],
      [
        [18, 14.4],
        [18, 24],
      ],
    ],
  },
  row: {
    label: "Seated or cable row",
    group: "Gym",
    names: /(seated|cable|machine) rows?$|^rows?$/,
    from: {
      hip: [9, 18.5],
      torso: -78,
      arm: at(12, 8),
      leg: step(18.5, 20.5),
      toe: -70,
    },
    to: {
      hip: [9, 18.5],
      torso: -96,
      arm: at(125, 0),
      leg: step(18.5, 20.5),
      toe: -70,
    },
    prop: [
      [
        [5, 20.5],
        [13, 20.5],
      ],
      [
        [9, 20.5],
        [9, 24],
      ],
      [
        [20.5, 16.5],
        [20.5, 24],
      ],
    ],
    load: "hand",
  },
  bentRow: {
    label: "Bent-over row",
    group: "Gym",
    names: /(bent[ -]?over|barbell|dumbbell|db|one[ -]?arm|pendlay) rows?$/,
    from: { hip: [9.5, 14.5], torso: -28, arm: at(90, 90), leg: step(13, 23) },
    to: { hip: [9.5, 14.5], torso: -28, arm: at(195, 82), leg: step(13, 23) },
    load: "hand",
  },
  facePull: {
    label: "Face pull or band pull-apart",
    group: "Gym",
    names: /face pulls?$|pull[ -]?aparts?$|rear delt/,
    from: { ...stand, arm: at(0, -5) },
    to: { ...stand, torso: -95, arm: at(160, -15) },
    prop: [
      [
        [27, 3],
        [27, 24],
      ],
    ],
    load: "hand",
  },
  lateralRaise: {
    label: "Lateral raise",
    group: "Gym",
    names: /(lateral|side) raises?$/,
    front: true,
    from: front,
    to: { ...front, arm: at(-5, 0), arm2: at(185, 180) },
    load: "hand",
  },
  bicepsCurl: {
    label: "Biceps curl",
    group: "Gym",
    names: /(bicep|biceps|hammer|preacher|dumbbell|barbell|arm) curls?$/,
    from: { ...stand, arm: at(92, 75) },
    to: { ...stand, arm: at(85, -60) },
    load: "hand",
  },
  tricepsExtension: {
    label: "Triceps pushdown or extension",
    group: "Gym",
    names: /tricep|push ?downs?$/,
    from: { ...stand, torso: -80, arm: at(98, -40) },
    to: { ...stand, torso: -80, arm: at(98, 82) },
    prop: [
      [
        [24, 2],
        [24, 24],
      ],
      [
        [18, 2],
        [24, 2],
      ],
    ],
    load: "hand",
  },
  calfRaise: {
    label: "Calf or heel raise",
    group: "Gym",
    names: /(calf|heel) raises?$/,
    from: stand,
    to: { ...stand, hip: [14.6, 11.2], leg: step(14.6, 21.2), toe: 50 },
  },
  carry: {
    label: "Loaded carry",
    group: "Gym",
    names: /carry|farmer/,
    from: {
      ...stand,
      arm: at(90, 90),
      leg: step(17.5, 22.6),
      leg2: step(10.5, 22.6),
    },
    to: {
      ...stand,
      arm: at(90, 90),
      leg: step(10.5, 22.6),
      leg2: step(17.5, 22.6),
    },
    load: "hand",
  },
  cycle: {
    label: "Cycling",
    group: "Gym",
    names: /cycling|(exercise|stationary|spin) bike/,
    from: {
      hip: [10, 12],
      torso: -45,
      arm: at(45, 25),
      leg: step(15, 17),
      leg2: step(13, 21),
    },
    to: {
      hip: [10, 12],
      torso: -45,
      arm: at(45, 25),
      leg: step(13, 21),
      leg2: step(15, 17),
    },
    prop: [
      [
        [7.5, 13.3],
        [11.5, 13.3],
      ],
      [
        [14, 19],
        [10, 13.5],
      ],
      [
        [14, 19],
        [21.5, 12],
      ],
      [
        [8, 24],
        [20, 24],
      ],
    ],
  },
  march: {
    label: "Walk or march",
    group: "Gym",
    names: /\bmarch|\bwalk(ing)?$|treadmill|high knees/,
    from: {
      ...stand,
      arm: at(55, 0),
      arm2: at(125, 70),
      leg: step(14, 23),
      leg2: at(10, 95),
    },
    to: {
      ...stand,
      arm: at(125, 70),
      arm2: at(55, 0),
      leg: at(10, 95),
      leg2: step(14, 23),
    },
  },
  plank: {
    label: "Plank hold",
    group: "Rehab",
    names: /^(front |forearm )?planks?( hold)?$/,
    from: plank,
    to: { ...plank, hip: [18.2, 20], torso: -167 },
  },
  sidePlank: {
    label: "Side plank hold",
    group: "Rehab",
    names: /side planks?/,
    from: {
      ...plank,
      hip: [18, 19.6],
      torso: -163,
      arm2: at(-85, -90),
      leg: at(19, 19),
      toe: 0,
    },
    to: {
      ...plank,
      hip: [18, 18.8],
      torso: -160,
      arm2: at(-85, -90),
      leg: at(24, 24),
      toe: 0,
    },
  },
  curlUp: {
    label: "Crunch or curl-up",
    group: "Rehab",
    names: /\bcrunch|curl[ -]?ups?$|sit[ -]?ups?$/,
    from: { ...supine, arm: at(-60, 0) },
    to: { ...supine, torso: 212, arm: at(-10, 10) },
  },
  deadBug: {
    label: "Dead bug",
    group: "Rehab",
    names: /dead ?bugs?$/,
    from: {
      ...supine,
      arm: at(-90, -90),
      arm2: at(-90, -90),
      leg: at(-90, 0),
      leg2: at(-90, 0),
    },
    to: {
      ...supine,
      arm: at(-160, -165),
      arm2: at(-90, -90),
      leg: at(-15, -8),
      leg2: at(-90, 0),
    },
  },
  birdDog: {
    label: "Bird dog",
    group: "Rehab",
    names: /bird[ -]?dogs?$/,
    from: {
      hip: [18, 18.3],
      torso: -175,
      arm: at(90, 90),
      arm2: at(90, 90),
      leg: at(90, 5),
      leg2: at(90, 5),
      toe: 20,
    },
    to: {
      hip: [18, 18.3],
      torso: -175,
      arm: at(185, 185),
      arm2: at(90, 90),
      leg: at(-5, -5),
      leg2: at(90, 5),
      toe: 40,
    },
  },
  bridge: {
    label: "Glute bridge",
    group: "Rehab",
    names: /bridges?$/,
    from: supine,
    to: {
      hip: [14, 18],
      torso: 141,
      head: 180,
      arm: at(5, 0),
      leg: step(20, 23),
    },
  },
  clamshell: {
    label: "Clamshell",
    group: "Rehab",
    names: /clam ?shells?$|^clams?$/,
    from: {
      hip: [14, 21.5],
      torso: 178,
      arm: at(100, 180),
      leg: at(-15, 60),
      leg2: at(5, 40),
    },
    to: {
      hip: [14, 21.5],
      torso: 178,
      arm: at(100, 180),
      leg: at(-65, 55),
      leg2: at(5, 40),
    },
  },
  sideLegRaise: {
    label: "Side leg raise",
    group: "Rehab",
    names: /(side|side[ -]lying|lateral) leg (raise|lift)s?$|abduction/,
    front: true,
    from: front,
    to: { ...front, leg: at(38, 38), arm: at(60, 110), arm2: at(120, 70) },
  },
  straightLegRaise: {
    label: "Straight leg raise",
    group: "Rehab",
    names: /(straight leg|leg) raises?$/,
    from: { ...supine, leg: at(2, 2), leg2: step(20, 23), toe: -80 },
    to: { ...supine, leg: at(-48, -48), leg2: step(20, 23), toe: -130 },
  },
  heelSlide: {
    label: "Heel slide",
    group: "Rehab",
    names: /heel slides?$/,
    from: { ...supine, leg: step(24.8, 23), toe: -80 },
    to: { ...supine, leg: step(18.5, 23), toe: -40 },
  },
  anklePump: {
    label: "Ankle pump",
    group: "Rehab",
    names: /ankle|foot flex/,
    from: {
      hip: [9, 22],
      torso: -85,
      arm: at(120, 60),
      leg: at(2, 2),
      toe: -115,
    },
    to: {
      hip: [9, 22],
      torso: -85,
      arm: at(120, 60),
      leg: at(2, 2),
      toe: -10,
    },
  },
  balance: {
    label: "Single-leg balance hold",
    group: "Rehab",
    names: /balance|(single|one)[ -]?leg stand/,
    front: true,
    from: {
      ...front,
      arm: at(15, -5),
      arm2: at(165, 185),
      leg: at(50, 130),
      leg2: step(16, 23),
    },
    to: {
      ...front,
      torso: -87,
      arm: at(5, -15),
      arm2: at(175, 195),
      leg: at(42, 125),
      leg2: step(16, 23),
    },
  },
  wallSit: {
    label: "Wall sit hold",
    group: "Rehab",
    names: /wall (sit|squat|slide)s?( hold)?$/,
    from: { hip: [10, 17.5], torso: -90, arm: at(80, 30), leg: at(2, 90) },
    to: { hip: [10, 18.1], torso: -90, arm: at(80, 30), leg: step(15, 23) },
    prop: [
      [
        [7.5, 3],
        [7.5, 24],
      ],
    ],
  },
  externalRotation: {
    label: "Shoulder rotation",
    group: "Rehab",
    names: /(external|internal|shoulder) rotations?$/,
    front: true,
    from: { ...front, arm: at(80, 165), arm2: at(105, 95) },
    to: { ...front, arm: at(80, -5), arm2: at(105, 95) },
    load: "hand",
  },
  shoulderFlexion: {
    label: "Front or overhead arm raise",
    group: "Rehab",
    names: /(front|arm) raises?$|flexion$/,
    from: { ...stand, arm: at(88, 86) },
    to: { ...stand, arm: at(-66, -72) },
  },
  hamstringStretch: {
    label: "Hamstring stretch",
    group: "Rehab",
    names: /hamstring stretch|forward (fold|reach)|toe touch/,
    from: {
      hip: [9, 22],
      torso: -85,
      arm: at(60, 30),
      leg: at(3, 3),
      toe: -85,
    },
    to: {
      hip: [9, 22],
      torso: -42,
      arm: at(40, 25),
      leg: at(3, 3),
      toe: -85,
    },
  },
  calfStretch: {
    label: "Calf stretch",
    group: "Rehab",
    names: /calf stretch/,
    from: {
      hip: [14, 14.5],
      torso: -72,
      arm: reach(22.3, 8),
      leg: step(17.5, 23),
      leg2: step(8, 23),
    },
    to: {
      hip: [15.4, 15],
      torso: -72,
      arm: reach(22.3, 8),
      leg: step(17.5, 23),
      leg2: step(8, 23),
    },
    prop: [
      [
        [23.5, 2],
        [23.5, 24],
      ],
    ],
  },
  hipFlexorStretch: {
    label: "Hip flexor stretch",
    group: "Rehab",
    names: /hip flexor|couch stretch|kneeling stretch/,
    from: {
      hip: [12.5, 18],
      torso: -90,
      arm: at(75, 20),
      leg: step(18.5, 23),
      leg2: at(100, 178),
    },
    to: {
      hip: [14.8, 19],
      torso: -96,
      arm: at(75, 20),
      leg: step(18.5, 23),
      leg2: at(130, 178),
    },
  },
};

const lower = (text: string) => text.trim().toLowerCase();
// Movements whose name or alias fits, best first. Only ever a suggestion.
export const suggest = (title: string) =>
  (Object.keys(movements) as Move[]).filter((m) =>
    movements[m].names.test(lower(title)),
  );
// Every movement that a search could mean, by label, group or alias.
export function search(query: string) {
  const words = lower(query).split(/\s+/).filter(Boolean);
  const fits = suggest(query);
  return (Object.keys(movements) as Move[])
    .filter((m) => {
      const text = lower(movements[m].label + " " + movements[m].group);
      return fits.includes(m) || words.every((w) => text.includes(w));
    })
    .sort((a, b) => Number(fits.includes(b)) - Number(fits.includes(a)));
}

export const size = {
  head: 1.9,
  neck: 2.8,
  load: 1.7,
  torso: 6.5,
  arm: 3.5,
  leg: 5,
  foot: 2.2,
};
const rad = Math.PI / 180;
const along = ([x, y]: Point, angle: number, length: number): Point => [
  x + Math.cos(angle * rad) * length,
  y + Math.sin(angle * rad) * length,
];
function bent(from: Point, limb: Limb, length: number): Point {
  if ("at" in limb) return limb.at;
  const [dx, dy] = [limb.to[0] - from[0], limb.to[1] - from[1]];
  const far = Math.min(Math.hypot(dx, dy), length * 1.999);
  const upper =
    Math.atan2(dy, dx) / rad +
    (limb.bend * Math.acos(far / (2 * length))) / rad;
  const joint = along(from, upper, length);
  return [
    upper,
    Math.atan2(limb.to[1] - joint[1], limb.to[0] - joint[0]) / rad,
  ];
}
const mix = (a: number, b: number) => (a + b) / 2;
const mixPoint = (a: Point, b: Point): Point => [
  mix(a[0], b[0]),
  mix(a[1], b[1]),
];
// Halfway along, hands and feet stay on a straight path between their targets.
function halfLimb(a?: Limb, b?: Limb): Limb | undefined {
  if (!a || !b) return;
  if ("to" in a && "to" in b) return { to: mixPoint(a.to, b.to), bend: a.bend };
}
// Turns from each parent joint: torso, then upper and lower for every limb.
function joints(p: Pose) {
  const shoulder = along(p.hip, p.torso, size.torso);
  const limb = (from: Point, l: Limb | undefined, length: number, base = 0) => {
    if (!l) return;
    const [upper, lower] = bent(from, l, length);
    return { upper: upper - base, lower: lower - upper, end: lower };
  };
  const arm = limb(shoulder, p.arm, size.arm, p.torso)!;
  const arm2 = limb(shoulder, p.arm2, size.arm, p.torso);
  const leg = limb(p.hip, p.leg, size.leg)!;
  const leg2 = limb(p.hip, p.leg2, size.leg);
  const toe = p.toe ?? 0;
  return {
    torso: p.torso,
    head: (p.head ?? p.torso) - p.torso,
    armUpper: arm.upper,
    armLower: arm.lower,
    arm2Upper: arm2?.upper,
    arm2Lower: arm2?.lower,
    legUpper: leg.upper,
    legLower: leg.lower,
    foot: toe - leg.end,
    leg2Upper: leg2?.upper,
    leg2Lower: leg2?.lower,
    foot2: leg2 && -leg2.end,
  };
}
export type Joint = keyof ReturnType<typeof joints>;
const near = (angle: number, other: number) =>
  angle + 360 * Math.round((other - angle) / 360);

// Start, middle and end of one repetition for the hip and every joint.
export function frames({ from, to }: Movement) {
  const [a, b] = [joints(from), joints(to)];
  const half = joints({
    ...from,
    hip: mixPoint(from.hip, to.hip),
    torso: mix(from.torso, near(to.torso, from.torso)),
    arm: halfLimb(from.arm, to.arm) ?? from.arm,
    arm2: halfLimb(from.arm2, to.arm2) ?? from.arm2,
    leg: halfLimb(from.leg, to.leg) ?? from.leg,
    leg2: halfLimb(from.leg2, to.leg2) ?? from.leg2,
    toe: mix(from.toe ?? 0, to.toe ?? 0),
  });
  // A limb given by angles at either end turns evenly between them.
  const solved = (l?: Limb, m?: Limb) => !!halfLimb(l, m);
  const exact: Partial<Record<Joint, boolean>> = {
    armUpper: solved(from.arm, to.arm),
    arm2Upper: solved(from.arm2, to.arm2),
    legUpper: solved(from.leg, to.leg),
    leg2Upper: solved(from.leg2, to.leg2),
  };
  exact.armLower = exact.armUpper;
  exact.arm2Lower = exact.arm2Upper;
  exact.legLower = exact.foot = exact.legUpper;
  exact.leg2Lower = exact.foot2 = exact.leg2Upper;
  const turns = {} as Record<Joint, [number, number, number] | undefined>;
  for (const joint of Object.keys(a) as Joint[]) {
    const start = a[joint],
      end = b[joint];
    if (start === undefined || end === undefined) continue;
    if (exact[joint]) {
      const middle = near(half[joint]!, start);
      turns[joint] = [start, middle, near(end, middle)];
    } else {
      const last = near(end, start);
      turns[joint] = [start, mix(start, last), last];
    }
  }
  return {
    hip: [from.hip, mixPoint(from.hip, to.hip), to.hip] as const,
    turns,
  };
}

// Every part from the hip outwards, as joint and length.
const parts: (readonly [Joint, number])[][] = [
  [
    ["torso", size.torso],
    ["head", size.neck],
  ],
  [
    ["torso", size.torso],
    ["armUpper", size.arm],
    ["armLower", size.arm],
  ],
  [
    ["torso", size.torso],
    ["arm2Upper", size.arm],
    ["arm2Lower", size.arm],
  ],
  [
    ["legUpper", size.leg],
    ["legLower", size.leg],
    ["foot", size.foot],
  ],
  [
    ["leg2Upper", size.leg],
    ["leg2Lower", size.leg],
    ["foot2", size.foot],
  ],
];
// The box that holds the whole repetition, so lying figures are drawn as large
// as standing ones.
export function extent(movement: Movement) {
  const { hip, turns } = frames(movement);
  const points = movement.prop?.flat() ?? [];
  const around = ([x, y]: Point, r: number) =>
    points.push([x - r, y - r], [x + r, y + r]);
  for (const i of [0, 1, 2])
    for (const chain of parts) {
      let point = hip[i],
        angle = 0;
      for (const [joint, length] of chain) {
        const turn = turns[joint];
        if (!turn) break;
        angle += turn[i];
        point = along(point, angle, length);
        around(
          point,
          joint === "head"
            ? size.head
            : joint.endsWith("Lower") && movement.load
              ? size.load
              : 0,
        );
      }
    }
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
