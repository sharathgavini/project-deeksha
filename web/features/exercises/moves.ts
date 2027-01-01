import type { Demo, Move } from "../../../src/contracts/exercises.ts";
import type { Limb, Movement, Point, Pose } from "./kinematics.ts";
export {
  bandFrames,
  extent,
  frames,
  loopFrames,
  mixPoint,
  size,
  type Joint,
  type Point,
} from "./kinematics.ts";

// Demonstrations are poses, not pictures. Each movement gives the start and end
// of one repetition for a small jointed figure, and StepIcon moves the joints.
// To add one, name it in `moves` (src/contracts/exercises.ts) and describe it here.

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
  hip: [18.2, 20],
  torso: -174,
  arm: at(90, 180),
  leg: at(6, 6),
  toe: 85,
};
const allFours: Pose = {
  hip: [18, 17.9],
  torso: -165,
  arm: reach(11.7, 23.3, -1),
  arm2: reach(11.7, 23.3, -1),
  leg: at(90, 0),
  leg2: at(90, 0),
  toe: 5,
};

const bridgeUp: Pose = {
  hip: [14, 18],
  torso: 141,
  head: 180,
  arm: at(5, 0),
  leg: step(20, 23),
};
const clam: Pose = {
  hip: [14, 21.8],
  torso: 179,
  arm: at(15, 5),
  arm2: at(180, 180),
  leg: step(22, 22.4),
  leg2: step(22, 23),
};
const clamOpen: Pose = { ...clam, leg: at(-58, 62) };
// On the back with both legs along the floor.
const flat: Pose = {
  ...supine,
  leg: at(2, 2),
  leg2: at(2, 2),
  toe: -80,
  toe2: -80,
};
// The same with the far foot down.
const footDown: Pose = { ...supine, leg2: step(20, 23) };
// Sitting tall, from the side and from the front.
const sitting: Pose = {
  hip: [11, 18],
  torso: -90,
  arm: at(75, 20),
  leg: at(0, 90),
};
const facing: Pose = {
  ...front,
  hip: [16, 15],
  arm2: at(125, 55),
  leg: at(40, 92),
  leg2: at(140, 88),
  toe2: 180,
};
const bed: Point[][] = [
  [
    [3, 19.5],
    [13.5, 19.5],
    [13.5, 21.5],
    [3, 21.5],
    [3, 19.5],
  ],
  [
    [4, 21.5],
    [4, 24],
  ],
  [
    [12.5, 21.5],
    [12.5, 24],
  ],
];
const chair: Point[][] = [
  [
    [7.3, 13.5],
    [7.3, 24],
  ],
  [
    [7.3, 19.5],
    [13.5, 19.5],
    [13.5, 24],
  ],
];

const stool: Point[][] = [
  [
    [12.5, 16.4],
    [19.5, 16.4],
  ],
  [
    [16, 16.4],
    [16, 24],
  ],
];
const crossed: Pose = {
  ...front,
  hip: [16, 13.6],
  leg: step(14.8, 22.9),
  leg2: step(17.2, 22.9, 1),
  toe: 180,
};

export const movements: Record<Move, Movement> = {
  squat: {
    label: "Squat",
    group: "Gym",
    names: /(?<!split |wall )squats?$/,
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
    names: /(?<!side |lateral )lunge|split squat/,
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
    names: /(?<!band(ed)? )(leg|knee) extension/,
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
    names: /(leg|hamstring) curl/,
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
    names: /(bench|chest|floor|incline|flat|dumbbell|db) press/,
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
    names: /(?<!wall |cobra )(push|press)[ -]?ups?$/,
    from: {
      hip: [17.6, 17.6],
      torso: -160,
      arm: reach(11.5, 23.3, -1),
      leg: at(20, 20),
      toe: 85,
    },
    to: {
      hip: [17.4, 20.8],
      torso: -178,
      arm: reach(11.5, 23.3, -1),
      leg: at(2, 2),
      toe: 85,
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
    band: [14.5, 1],
  },
  pullUp: {
    label: "Pull-up or chin-up",
    group: "Gym",
    names: /(pull|chin)[ -]?ups?$/,
    from: {
      hip: [14, 15],
      torso: -90,
      arm: reach(14.5, 0.6),
      leg: at(80, 165),
      toe: 100,
    },
    to: {
      hip: [13, 9.4],
      torso: -95,
      arm: reach(14.5, 0.6),
      leg: at(80, 165),
      toe: 100,
    },
    prop: [
      [
        [8, 0],
        [21, 0],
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
      toe: 120,
    },
    to: {
      hip: [12, 15.8],
      torso: -65,
      arm: reach(14, 13.6),
      leg: at(65, 165),
      toe: 120,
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
    names: /(seated|cable|machine|chest[ -]supported) rows?$|^rows?$/,
    from: {
      hip: [9, 18.5],
      torso: -78,
      arm: at(28, -4),
      leg: step(16.6, 23),
    },
    to: {
      hip: [9, 18.5],
      torso: -96,
      arm: at(125, 0),
      leg: step(16.6, 23),
    },
    prop: [
      [
        [5, 19.9],
        [13, 19.9],
      ],
      [
        [9, 19.9],
        [9, 24],
      ],
      [
        [20.5, 12],
        [20.5, 24],
      ],
    ],
    band: [20.5, 14.5],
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
    names: /face pulls?$|pull[ -]?aparts?$/,
    from: { ...stand, arm: at(0, -5) },
    to: { ...stand, torso: -95, arm: at(160, -15) },
    prop: [
      [
        [27, 3],
        [27, 24],
      ],
    ],
    band: [27, 6.5],
  },
  lateralRaise: {
    label: "Lateral raise",
    group: "Gym",
    names: /(lateral|side) raises?$|shoulder abduction/,
    front: true,
    from: front,
    to: { ...front, arm: at(-5, 0), arm2: at(185, 180) },
    load: "hand",
  },
  bicepsCurl: {
    label: "Biceps curl",
    group: "Gym",
    names: /(bicep|biceps|hammer|preacher|dumbbell|barbell|cable|arm) curls?$/,
    from: { ...stand, arm: at(92, 75) },
    to: { ...stand, arm: at(85, -60) },
    load: "hand",
  },
  tricepsExtension: {
    label: "Triceps pushdown or extension",
    group: "Gym",
    names: /triceps? (push|ext|press)|push ?downs?$/,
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
    band: [18.5, 2],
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
    names:
      /(?<!glute |supine |bridge )\bmarch|(?<!band |side |lateral |monster )\bwalk(ing)?$|high knees/,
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
    to: { ...plank, hip: [18.2, 19.6], torso: -177.4, leg: at(8, 8) },
  },
  sidePlank: {
    label: "Side plank hold",
    group: "Rehab",
    names: /(?<!(knee|modified) )side planks?/,
    from: {
      ...plank,
      hip: [18, 20.8],
      torso: -166,
      arm2: at(-85, -90),
      leg: at(14, 14),
      toe: 0,
    },
    to: {
      ...plank,
      hip: [18, 20.2],
      torso: -172,
      arm2: at(-85, -90),
      leg: at(17.5, 17.5),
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
    from: allFours,
    to: { ...allFours, arm: at(192, 188), leg: at(-8, -8), toe: 60 },
  },
  bridge: {
    label: "Glute bridge",
    group: "Rehab",
    names: /bridges?$/,
    from: supine,
    to: bridgeUp,
  },
  clamshell: {
    label: "Clamshell",
    group: "Rehab",
    names: /(?<!band(ed)? )clam ?shells?$|^clams?$/,
    from: clam,
    to: clamOpen,
  },
  sideLegRaise: {
    label: "Standing side leg raise",
    group: "Rehab",
    names:
      /(?<!lying )(side|lateral) leg (raise|lift)s?$|standing (hip|leg) abduction/,
    front: true,
    from: front,
    to: { ...front, leg: at(38, 38), arm: at(60, 110), arm2: at(120, 70) },
  },
  straightLegRaise: {
    label: "Straight leg raise",
    group: "Rehab",
    names:
      /(?<!band(ed)? )(straight leg|(?<!hanging |side |lying |lateral |straight )leg) raises?$/,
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
    names: /ankle (pump|flex|dorsi|plantar)|foot flex/,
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
    names: /wall (sit|squat)s?( hold)?$/,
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
    names:
      /^(?!.*band(ed)? (shoulder )?external).*(?<!hip )(external|internal|shoulder) rotations?$/,
    front: true,
    from: { ...front, arm: at(80, 165), arm2: at(105, 95) },
    to: { ...front, arm: at(80, -5), arm2: at(105, 95) },
    band: [27, 11],
  },
  shoulderFlexion: {
    label: "Front or overhead arm raise",
    group: "Rehab",
    names: /(front|arm) raises?$|shoulder flexion$/,
    from: { ...stand, arm: at(88, 86) },
    to: { ...stand, arm: at(-66, -72) },
  },
  hamstringStretch: {
    label: "Hamstring stretch",
    group: "Rehab",
    names: /(?<!strap )hamstring stretch|forward (fold|reach)|toe touch/,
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
    names: /(?<!(board|drop|ramp) )calf stretch/,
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
    names: /hip flexor stretch|couch stretch|kneeling stretch/,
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
  sitToStand: {
    label: "Sit to stand",
    group: "Rehab",
    names: /(sit|chair)[ -]to[ -]stand|box sit|chair (squat|stand|rise)/,
    from: { hip: [10, 17.6], torso: -72, arm: at(35, 5), leg: step(15, 23) },
    to: { hip: [14.6, 13], torso: -90, arm: at(80, 40), leg: step(15, 23) },
    prop: [
      [
        [7, 11],
        [7, 24],
      ],
      [
        [7, 19.2],
        [12, 19.2],
        [12, 24],
      ],
    ],
  },
  kettlebellSwing: {
    label: "Kettlebell swing",
    group: "Gym",
    names: /(kettlebell|kb) swings?$/,
    from: { hip: [9.5, 15], torso: -28, arm: at(118, 118), leg: step(14, 23) },
    to: { ...stand, torso: -93, arm: at(5, 0) },
    load: "hand",
  },
  mountainClimber: {
    label: "Mountain climber",
    group: "Gym",
    names: /mountain climbers?$/,
    from: {
      hip: [17.6, 17.6],
      torso: -160,
      arm: reach(11.5, 23.3, -1),
      leg: at(150, -30),
      leg2: at(20, 20),
      toe: 15,
      toe2: 85,
    },
    to: {
      hip: [17.6, 17.6],
      torso: -160,
      arm: reach(11.5, 23.3, -1),
      leg: at(20, 20),
      leg2: at(150, -30),
      toe: 85,
      toe2: 15,
    },
  },
  jumpingJack: {
    label: "Jumping jack",
    group: "Gym",
    names: /(jumping|star) jacks?$/,
    front: true,
    from: front,
    to: {
      ...front,
      hip: [16, 13.8],
      arm: at(-50, -75),
      arm2: at(-130, -105),
      leg: step(20.5, 23),
      leg2: step(11.5, 23, 1),
    },
  },
  run: {
    label: "Running",
    group: "Gym",
    names: /\brun(ning)?$|\bjog(ging)?$|\bsprints?$/,
    from: {
      ...stand,
      torso: -80,
      arm: at(35, -50),
      arm2: at(140, 60),
      leg: at(110, 170),
      leg2: at(35, 100),
    },
    to: {
      ...stand,
      torso: -80,
      arm: at(140, 60),
      arm2: at(35, -50),
      leg: at(35, 100),
      leg2: at(110, 170),
    },
  },
  hangingLegRaise: {
    label: "Hanging leg raise",
    group: "Gym",
    names: /hanging (leg|knee) raises?$/,
    from: {
      hip: [14, 11.7],
      torso: -90,
      arm: reach(14.5, -2.6),
      leg: at(88, 92),
      toe: 60,
    },
    to: {
      hip: [13.6, 11.6],
      torso: -92,
      arm: reach(14.5, -2.6),
      leg: at(2, 6),
      toe: -50,
    },
    prop: [
      [
        [8, -3],
        [21, -3],
      ],
    ],
  },
  wallPushUp: {
    label: "Wall push-up",
    group: "Rehab",
    names: /wall (push|press)[ -]?ups?$/,
    from: {
      hip: [12.6, 13.4],
      torso: -72,
      arm: reach(22.3, 8),
      leg: step(9.5, 23),
    },
    to: {
      hip: [14.4, 14.2],
      torso: -62,
      arm: reach(22.3, 8),
      leg: step(9.5, 23),
    },
    prop: [
      [
        [23, 2],
        [23, 24],
      ],
    ],
  },
  hipExtension: {
    label: "Standing hip extension",
    group: "Rehab",
    names: /(?<!prone )hip extensions?$|(glute|standing) kick ?backs?$/,
    from: {
      hip: [13, 13],
      torso: -84,
      arm: reach(20, 11.5),
      leg: at(88, 92),
      leg2: step(13.4, 23),
    },
    to: {
      hip: [13, 13],
      torso: -78,
      arm: reach(20, 11.5),
      leg: at(122, 128),
      leg2: step(13.4, 23),
      toe: 40,
    },
    prop: [
      [
        [20, 12.5],
        [20, 24],
      ],
    ],
  },
  donkeyKick: {
    label: "Donkey kick",
    group: "Rehab",
    names: /donkey kicks?$|quadruped hip extensions?$/,
    from: allFours,
    to: { ...allFours, leg: at(-8, -90), toe: 0 },
  },
  kneeToChest: {
    label: "Knee to chest",
    group: "Rehab",
    names: /(?<!(both|double) )knees?[ -]to[ -]chest/,
    from: {
      ...supine,
      arm: at(-20, 0),
      leg: at(-60, 60),
      leg2: at(2, 2),
      toe: 0,
    },
    to: {
      ...supine,
      arm: at(-50, 10),
      leg: at(-125, 25),
      leg2: at(2, 2),
      toe: 0,
    },
  },
  superman: {
    label: "Superman or prone back extension",
    group: "Rehab",
    names: /supermans?$|prone (back )?extensions?$/,
    from: {
      hip: [15, 22.6],
      torso: 180,
      arm: at(178, 178),
      leg: at(0, 0),
      toe: 5,
    },
    to: {
      hip: [15, 22.6],
      torso: 194,
      arm: at(202, 202),
      leg: at(-13, -13),
      toe: -10,
    },
  },
  pendulum: {
    label: "Shoulder pendulum",
    group: "Rehab",
    names: /pendulums?|codman/,
    from: {
      hip: [10, 14],
      torso: -28,
      arm: at(108, 110),
      arm2: reach(21.5, 14.8),
      leg: step(12, 23),
    },
    to: {
      hip: [10, 14],
      torso: -28,
      arm: at(72, 70),
      arm2: reach(21.5, 14.8),
      leg: step(12, 23),
    },
    prop: [
      [
        [19.5, 15.8],
        [26, 15.8],
      ],
      [
        [24.5, 15.8],
        [24.5, 24],
      ],
    ],
  },
  quadStretch: {
    label: "Standing quad stretch",
    group: "Rehab",
    names: /quad(riceps?)? stretch/,
    from: {
      ...stand,
      arm: reach(9.6, 13.6),
      leg: at(88, 206),
      leg2: step(14.4, 23),
      toe: 250,
    },
    to: {
      ...stand,
      arm: reach(9.8, 12.8),
      leg: at(94, 216),
      leg2: step(14.4, 23),
      toe: 260,
    },
  },
  sideLyingLegRaise: {
    label: "Side-lying leg raise",
    group: "Rehab",
    names: /(side|side[ -]lying) (leg|hip) (raise|lift|abduction)s?$/,
    from: {
      hip: [14, 21.8],
      torso: 179,
      arm: at(15, 5),
      arm2: at(180, 180),
      leg: at(2, 2),
      leg2: at(7, 7),
      toe: -20,
    },
    to: {
      hip: [14, 21.8],
      torso: 179,
      arm: at(15, 5),
      arm2: at(180, 180),
      leg: at(-36, -36),
      leg2: at(7, 7),
      toe: -58,
    },
  },
  sideStep: {
    label: "Side step or band walk",
    group: "Rehab",
    names: /(side|lateral) steps?$|(band|side|lateral|monster) walks?$/,
    front: true,
    from: {
      ...front,
      hip: [14, 14],
      leg: step(15.8, 23),
      leg2: step(12, 23, 1),
    },
    to: {
      ...front,
      hip: [16, 14.4],
      leg: step(20.5, 23),
      leg2: step(12, 23, 1),
    },
  },
  hipAdduction: {
    label: "Seated hip adduction",
    group: "Gym",
    names: /(seated )?hip adductions?$/,
    front: true,
    prop: [
      // Seat cushion, pedestal to floor, and floor base.
      [
        [9.5, 15.6],
        [22.5, 15.6],
      ],
      [
        [16, 15.6],
        [16, 24],
      ],
      [
        [10, 24],
        [22, 24],
      ],
      // Backrest frame.
      [
        [12.5, 15.6],
        [12.5, 7.6],
        [19.5, 7.6],
        [19.5, 15.6],
      ],
      // Left and right side handles.
      [
        [9.5, 15.6],
        [9.5, 12.4],
        [12, 12.4],
      ],
      [
        [22.5, 15.6],
        [22.5, 12.4],
        [20, 12.4],
      ],
    ],
    from: {
      hip: [16, 14.8],
      torso: -90,
      arm: reach(10.5, 12.4, 1),
      arm2: reach(21.5, 12.4, -1),
      leg: at(10, 90),
      leg2: at(170, 90),
      toe: 0,
      toe2: 180,
    },
    to: {
      hip: [16, 14.8],
      torso: -90,
      arm: reach(10.5, 12.4, 1),
      arm2: reach(21.5, 12.4, -1),
      leg: at(48, 92),
      leg2: at(132, 88),
      toe: 0,
      toe2: 180,
    },
  },
  hipAbduction: {
    label: "Seated hip abduction",
    group: "Gym",
    names: /(seated )?hip abductions?$/,
    front: true,
    prop: [
      // Seat cushion, pedestal to floor, and floor base.
      [
        [9.5, 15.6],
        [22.5, 15.6],
      ],
      [
        [16, 15.6],
        [16, 24],
      ],
      [
        [10, 24],
        [22, 24],
      ],
      // Backrest frame.
      [
        [12.5, 15.6],
        [12.5, 7.6],
        [19.5, 7.6],
        [19.5, 15.6],
      ],
      // Left and right side handles.
      [
        [9.5, 15.6],
        [9.5, 12.4],
        [12, 12.4],
      ],
      [
        [22.5, 15.6],
        [22.5, 12.4],
        [20, 12.4],
      ],
    ],
    from: {
      hip: [16, 14.8],
      torso: -90,
      arm: reach(10.5, 12.4, 1),
      arm2: reach(21.5, 12.4, -1),
      leg: at(48, 92),
      leg2: at(132, 88),
      toe: 0,
      toe2: 180,
    },
    to: {
      hip: [16, 14.8],
      torso: -90,
      arm: reach(10.5, 12.4, 1),
      arm2: reach(21.5, 12.4, -1),
      leg: at(10, 90),
      leg2: at(170, 90),
      toe: 0,
      toe2: 180,
    },
  },
  pecDeckFly: {
    label: "Pec deck fly",
    group: "Gym",
    names: /pec deck( fly)?$/,
    front: true,
    load: "hand",
    prop: [
      // Seat cushion, pedestal to floor, and base.
      [
        [10.5, 16],
        [21.5, 16],
      ],
      [
        [16, 16],
        [16, 24],
      ],
      [
        [10, 24],
        [22, 24],
      ],
      // Tall backrest and overhead machine beam.
      [
        [13, 16],
        [13, 4],
        [19, 4],
        [19, 16],
      ],
      [
        [7, 4],
        [25, 4],
      ],
    ],
    from: {
      hip: [16, 15.2],
      torso: -90,
      arm: at(-8, -72),
      arm2: at(-172, -108),
      leg: at(48, 92),
      leg2: at(132, 88),
      toe: 0,
      toe2: 180,
    },
    to: {
      hip: [16, 15.2],
      torso: -90,
      arm: at(45, -18),
      arm2: at(135, -162),
      leg: at(48, 92),
      leg2: at(132, 88),
      toe: 0,
      toe2: 180,
    },
  },
  reversePecDeck: {
    label: "Reverse pec deck fly",
    group: "Gym",
    names: /reverse pec deck( fly)?$/,
    front: true,
    load: "hand",
    prop: [
      // Seat cushion, pedestal to floor, and base.
      [
        [10.5, 16],
        [21.5, 16],
      ],
      [
        [16, 16],
        [16, 24],
      ],
      [
        [10, 24],
        [22, 24],
      ],
      // Chest pad post and overhead machine beam.
      [
        [13.5, 16],
        [13.5, 4],
        [18.5, 4],
        [18.5, 16],
      ],
      [
        [7, 4],
        [25, 4],
      ],
    ],
    from: {
      hip: [16, 15.2],
      torso: -90,
      arm: at(45, -12),
      arm2: at(135, -168),
      leg: at(48, 92),
      leg2: at(132, 88),
      toe: 0,
      toe2: 180,
    },
    to: {
      hip: [16, 15.2],
      torso: -90,
      arm: at(-6, -12),
      arm2: at(-174, -168),
      leg: at(48, 92),
      leg2: at(132, 88),
      toe: 0,
      toe2: 180,
    },
  },
  cableLateralRaise: {
    label: "Cable lateral raise",
    group: "Gym",
    names: /cable lateral raises?$/,
    front: true,
    band: [8, 22],
    load: "hand",
    from: {
      ...front,
      arm: at(100, 90),
      arm2: at(105, 95),
    },
    to: {
      ...front,
      arm: at(-2, 0),
      arm2: at(105, 95),
    },
  },
  wristCurl: {
    label: "Dumbbell wrist curl",
    group: "Gym",
    names: /(dumbbell )?wrist curls?$/,
    load: "hand",
    prop: [
      // Bench top and legs down to floor.
      [
        [7, 17],
        [17, 17],
      ],
      [
        [8.5, 17],
        [8.5, 24],
      ],
      [
        [15.5, 17],
        [15.5, 24],
      ],
    ],
    from: {
      hip: [11, 16],
      torso: -85,
      arm: at(75, 18),
      leg: step(20, 23),
    },
    to: {
      hip: [11, 16],
      torso: -85,
      arm: at(75, -32),
      leg: step(20, 23),
    },
  },
  reverseWristCurl: {
    label: "Dumbbell reverse wrist curl",
    group: "Gym",
    names: /(dumbbell )?reverse wrist curls?$/,
    load: "hand",
    prop: [
      // Bench top and legs down to floor.
      [
        [7, 17],
        [17, 17],
      ],
      [
        [8.5, 17],
        [8.5, 24],
      ],
      [
        [15.5, 17],
        [15.5, 24],
      ],
    ],
    from: {
      hip: [11, 16],
      torso: -85,
      arm: at(75, 28),
      leg: step(20, 23),
    },
    to: {
      hip: [11, 16],
      torso: -85,
      arm: at(75, -24),
      leg: step(20, 23),
    },
  },
  wristLowering: {
    label: "Weighted wrist lowering",
    group: "Rehab",
    names: /weighted wrist (?!curl)|wrist (\w+ )?lowering/,
    from: { ...stand, arm: at(0, 0), hand: 0, arm2: reach(18.2, 7.4) },
    to: { ...stand, arm: at(0, 0), hand: 75, arm2: reach(18.2, 7.4) },
    load: "hand",
  },
  wristStretch: {
    label: "Wrist stretch",
    group: "Rehab",
    names: /(?<!weighted )wrist (\w+ )?stretch/,
    from: { ...stand, arm: at(0, 0), hand: 0, arm2: reach(21.8, 7.6) },
    to: { ...stand, arm: at(0, 0), hand: 110, arm2: reach(21.2, 8.3) },
  },
  sideBend: {
    label: "Crossed leg side bend",
    group: "Rehab",
    names: /cross(ed)?[ -]legs? .*side bend/,
    front: true,
    from: { ...crossed, torso: -90, arm: at(-80, -95) },
    to: { ...crossed, torso: -116, arm: at(-112, -140), arm2: at(112, 100) },
  },
  slantBoardCalf: {
    label: "Slant board calf stretch",
    group: "Rehab",
    names: /(slant|incline) ?board/,
    from: {
      hip: [13.6, 12.1],
      torso: -90,
      arm: reach(21, 7.4),
      leg: at(91, 91),
      toe: -23,
    },
    to: {
      hip: [15.65, 12.4],
      torso: -77,
      arm: reach(21, 7.4),
      leg: at(103, 103),
      toe: -23,
    },
    prop: [
      [
        [10.5, 24],
        [19.5, 24],
        [19.5, 20.2],
        [10.5, 24],
      ],
      [
        [21.8, 4],
        [21.8, 24],
      ],
    ],
  },
  heelDrop: {
    label: "Heel drop calf stretch",
    group: "Rehab",
    names: /heel drops?/,
    from: { hip: [13, 9.3], torso: -88, arm: reach(18.8, 8), leg: at(90, 90) },
    to: {
      hip: [13.4, 10.8],
      torso: -88,
      arm: reach(18.8, 8),
      leg: at(90, 90),
      toe: -38,
    },
    prop: [
      [
        [14.6, 24],
        [14.6, 20.2],
        [25, 20.2],
        [25, 24],
      ],
      [
        [17.5, 8.9],
        [25, 8.9],
      ],
      [
        [21, 8.9],
        [21, 20.2],
      ],
    ],
  },
  rampCalfLean: {
    label: "Ramp calf stretch",
    group: "Rehab",
    names: /ramp .*stretch|ramp calf/,
    from: {
      hip: [11.5, 11.4],
      torso: -87,
      arm: reach(19.6, 7),
      leg: at(93, 93),
      toe: -14,
    },
    to: {
      hip: [14.1, 11.9],
      torso: -72,
      arm: reach(19.6, 7),
      leg: at(108, 108),
      toe: -14,
    },
    prop: [
      [
        [4, 24],
        [26, 24],
        [26, 18.5],
        [4, 24],
      ],
      [
        [18.3, 7.9],
        [26, 7.9],
      ],
      [
        [22, 7.9],
        [22, 19.5],
      ],
    ],
  },
  scapularRetraction: {
    label: "Scapular retraction",
    group: "Rehab",
    names: /scapula(r|s)? (retraction|squeeze)|shoulder blade squeeze/,
    from: { ...stand, arm: at(55, -12), head: -88 },
    to: { ...stand, torso: -95, arm: at(126, 4), head: -88 },
  },
  serratusWallSlide: {
    label: "Serratus wall slide",
    group: "Rehab",
    names: /serratus .*slides?/,
    from: { ...stand, hip: [14.6, 13], arm: at(15, -88) },
    to: { ...stand, hip: [15.1, 13.1], arm: at(-36, -87) },
    prop: [
      [
        [19.4, -3],
        [19.4, 24],
      ],
    ],
  },
  wallYRaise: {
    label: "Wall Y raise",
    group: "Rehab",
    names: /\by[ -]raises?$/,
    front: true,
    from: front,
    to: { ...front, arm: at(-52, -56), arm2: at(-128, -124) },
  },
  bandedKneeExtension: {
    label: "Banded knee extension",
    group: "Rehab",
    names: /band(ed)? (knee|leg) extension/,
    from: { ...sitting, leg2: at(0, 95) },
    to: { ...sitting, leg: at(-2, -2), leg2: at(0, 100), toe: -80 },
    prop: bed,
    loop: "ankles",
  },
  seatedHamstringReach: {
    label: "Seated hamstring reach",
    group: "Rehab",
    names: /seated hamstring (reach|stretch)/,
    from: {
      ...sitting,
      arm: reach(13.5, 18),
      arm2: reach(15.6, 18),
      leg: at(29, 29),
      leg2: at(0, 95),
      toe: -61,
    },
    to: {
      ...sitting,
      torso: -36,
      arm: reach(16.5, 20),
      arm2: reach(20.6, 20.4),
      leg: at(29, 29),
      leg2: at(0, 95),
      toe: -61,
    },
    prop: bed,
  },
  upperTrapStretch: {
    label: "Upper trapezius stretch",
    group: "Rehab",
    names: /upper trap|trapezius stretch/,
    front: true,
    from: { ...facing, arm: reach(16.8, 4.6) },
    to: { ...facing, head: -50, arm: reach(18.2, 5.3) },
    prop: stool,
  },
  levatorStretch: {
    label: "Levator scapulae stretch",
    group: "Rehab",
    names: /levator/,
    from: { ...sitting, arm: at(75, 40), arm2: reach(10, 7.8), nose: 0 },
    to: {
      ...sitting,
      head: -38,
      arm: at(75, 40),
      arm2: reach(12.6, 8.4),
      nose: 62,
    },
    prop: chair,
  },
  thoracicExtension: {
    label: "Thoracic extension",
    group: "Rehab",
    names: /thoracic ext/,
    from: { ...sitting, head: -85, arm: reach(9.9, 8.2) },
    to: { ...sitting, torso: -117, head: -138, arm: reach(5, 11.2) },
    prop: chair,
  },
  chinTuck: {
    label: "Chin tuck",
    group: "Rehab",
    names: /chin (tuck|retraction)s?/,
    from: { ...supine, head: 188, nose: -102 },
    to: { ...supine, head: 176, nose: -66 },
  },
  kneePush: {
    label: "Opposite hand to knee push",
    group: "Rehab",
    names: /hand to knee (push|press)/,
    from: { ...footDown, arm2: reach(14.3, 17.8, -1), leg: at(-88, 0) },
    to: { ...footDown, arm2: reach(13.7, 17.9, -1), leg: at(-95, 0) },
  },
  singleKneeToChest: {
    label: "Single knee hug",
    group: "Rehab",
    names: /(single|one) knee hugs?/,
    from: { ...footDown, arm: reach(14.4, 18), leg: at(-92, 20) },
    to: { ...footDown, arm: reach(11.4, 18.8), leg: at(-140, 0) },
  },
  doubleKneeToChest: {
    label: "Double knee hug",
    group: "Rehab",
    names: /(double|both) knees? (hug|to chest)/,
    from: { ...supine, arm: reach(14.4, 18), leg: at(-92, 10) },
    to: { ...supine, arm: reach(11, 19), leg: at(-143, -15) },
  },
  figureFour: {
    label: "Figure 4 stretch",
    group: "Rehab",
    names: /figure[ -]?(4|four)/,
    from: {
      ...supine,
      arm: reach(15.8, 19.7, -1),
      leg: reach(15.3, 18.9, 1),
      leg2: at(-85, 10),
      toe: -120,
    },
    to: {
      ...supine,
      arm: reach(14.3, 20, -1),
      leg: reach(13.2, 19.4, 1),
      leg2: at(-120, -25),
      toe: -155,
    },
  },
  sciaticGlide: {
    label: "Sciatic nerve glide",
    group: "Rehab",
    names: /(sciatic|nerve) .*(glide|floss)/,
    from: { ...footDown, arm: reach(15.3, 19), leg: at(-90, 10), toe: -80 },
    to: { ...footDown, arm: reach(15.3, 19), leg: at(-90, -72), toe: -162 },
  },
  kneePressBall: {
    label: "Knee press into ball",
    group: "Rehab",
    names: /knee press(es)? .*ball/,
    from: { ...flat, arm: at(-70, 60), leg: at(-24, 30) },
    to: { ...flat, arm: at(-70, 60), leg: at(-15, 21) },
    round: [{ r: 1.5, from: [19.6, 22.5], to: [19.8, 22.65] }],
  },
  heelPressBall: {
    label: "Heel press into ball",
    group: "Rehab",
    names: /heel press(es)? .*ball/,
    from: { ...flat, leg: at(-11, -11), toe: -100 },
    to: { ...flat, leg: at(-7.5, -7.5), toe: -97 },
    round: [{ r: 1.5, from: [24.7, 22.5], to: [24.7, 22.65] }],
  },
  shortArcQuad: {
    label: "Short arc quad",
    group: "Rehab",
    names: /short arc|straighten.* over roller/,
    from: { ...flat, leg: at(-29, 35), leg2: at(-29, 35), toe: -50, toe2: -50 },
    to: { ...flat, leg: at(-29, -27), leg2: at(-29, 35), toe: -112, toe2: -50 },
    round: [{ r: 1.7, from: [19.2, 22.4], to: [19.2, 22.4], roller: true }],
  },
  strapHamstringBent: {
    label: "Strap hamstring stretch, knee bent",
    group: "Rehab",
    names: /strap hamstring(?!.*(flat|straight))/,
    from: { ...footDown, arm: reach(12.5, 18.6), leg: at(-50, -50), toe: -140 },
    to: { ...footDown, arm: reach(11.5, 19), leg: at(-66, -66), toe: -156 },
    loop: "foot-hand",
  },
  strapHamstringStraight: {
    label: "Strap hamstring stretch, leg flat",
    group: "Rehab",
    names: /strap hamstring.*(flat|straight)/,
    from: { ...flat, arm: reach(12.5, 18.6), leg: at(-50, -50), toe: -140 },
    to: { ...flat, arm: reach(11.5, 19), leg: at(-66, -66), toe: -156 },
    loop: "foot-hand",
  },
  ballSqueeze: {
    label: "Ball squeeze",
    group: "Rehab",
    names: /^(?!.*bridge).*ball squeeze/,
    from: { ...supine, leg: at(-49, 64), leg2: at(-66, 68) },
    to: { ...supine, leg: at(-55, 62), leg2: at(-58, 65) },
    round: [{ r: 1.9, from: [17.9, 18.9], to: [17.9, 18.9] }],
  },
  bridgeBall: {
    label: "Bridge with ball squeeze",
    group: "Rehab",
    names: /bridges? .*ball/,
    from: supine,
    to: bridgeUp,
    round: [{ r: 1.9, from: [18, 18.9], to: [18.9, 18.5] }],
  },
  bandedLegRaise: {
    label: "Banded straight leg raise",
    group: "Rehab",
    names: /band(ed)? straight leg (raise|lift)/,
    from: { ...flat, leg: at(-2, -2), leg2: at(4, 4) },
    to: { ...flat, leg: at(-32, -32), leg2: at(4, 4), toe: -112 },
    loop: "ankles",
  },
  bandedKneesApart: {
    label: "Banded knees apart",
    group: "Rehab",
    names: /knees apart/,
    from: { ...supine, leg: at(-54, 64), leg2: at(-58, 66) },
    to: { ...supine, leg: at(-47, 58), leg2: at(-66, 70) },
    loop: "knees",
  },
  bandedClamshell: {
    label: "Banded clamshell",
    group: "Rehab",
    names: /band(ed)? clam/,
    from: clam,
    to: clamOpen,
    loop: "knees",
  },
  kneeSidePlank: {
    label: "Knee side plank",
    group: "Rehab",
    names: /(knee|modified) side planks?/,
    front: true,
    from: {
      hip: [17.04, 22.9],
      torso: -145.3,
      head: -150,
      arm: at(12, 44),
      arm2: at(90, 180),
      leg: at(3, 1),
      leg2: at(3, 1),
    },
    to: {
      hip: [17.8, 21.4],
      torso: -160.2,
      head: -160,
      arm: at(-3, 34),
      arm2: at(90, 180),
      leg: at(20, 1),
      leg2: at(20, 1),
    },
  },
  cobra: {
    label: "Cobra press-up",
    group: "Rehab",
    names: /\bcobra/,
    from: {
      hip: [17, 22.6],
      torso: 180,
      arm: reach(11, 23.3, -1),
      leg: at(1, 1),
      toe: 5,
    },
    to: {
      hip: [17, 22.6],
      torso: 238,
      head: 256,
      arm: reach(9.2, 23.3, -1),
      leg: at(1, 1),
      toe: 5,
    },
  },
  bandedExternalRotation: {
    label: "Banded shoulder external rotation",
    group: "Rehab",
    names: /band(ed)? (shoulder )?external rotations?$/,
    front: true,
    from: { ...front, arm: at(60, 118), arm2: at(120, 62) },
    to: { ...front, arm: at(60, 0), arm2: at(120, 180) },
    loop: "hands",
  },
  armsUpCurl: {
    label: "Curl-up with raised arms",
    group: "Rehab",
    names: /curl[ -]?ups? .*arms/,
    from: { ...supine, arm: at(-105, -105) },
    to: { ...supine, torso: 212, arm: at(-55, -55) },
  },
};

const lower = (text: string) => text.trim().toLowerCase();
// Only a movement on one leg may stand for a single-leg exercise.
const oneSided: Move[] = ["balance"];
// Movements whose name or alias fits, best first. Only ever a suggestion.
export const suggest = (title: string) =>
  (Object.keys(movements) as Move[]).filter(
    (m) =>
      movements[m].names.test(lower(title)) &&
      (oneSided.includes(m) || !/\b(single|one)[ -]leg/.test(lower(title))),
  );
// The plain names of a movement, which need no confirmation in a workout. A
// variation, or a name that could mean something else, stays a suggestion.
export const exactNames: Partial<Record<Move, string>> = {
  squat: "squat|bodyweight squat",
  deadlift: "deadlift|romanian deadlift|rdl|hip hinge",
  lunge: "lunge|forward lunge|split squat",
  stepUp: "step up",
  legPress: "leg press",
  legExtension: "leg extension|knee extension|seated leg extension",
  legCurl: "leg curl|hamstring curl|seated hamstring curl",
  hipThrust: "hip thrust|barbell hip thrust",
  benchPress:
    "bench press|barbell bench press|dumbbell bench press|floor press|incline dumbbell bench press|flat dumbbell bench press",
  pushUp: "push up|pushup",
  overheadPress: "overhead press|shoulder press|military press",
  pulldown: "pulldown|lat pulldown|lat pull down|neutral grip lat pulldown",
  pullUp: "pull up|pullup|chin up|chinup",
  dip: "dip",
  row: "row|seated row|cable row|seated cable row|chest supported row",
  bentRow: "bent over row|barbell row|bent over barbell row",
  facePull: "face pull|cable face pull|band pull apart",
  lateralRaise: "lateral raise|dumbbell lateral raise",
  bicepsCurl:
    "biceps curl|bicep curl|cable biceps curl|dumbbell curl|dumbbell hammer curl|hammer curl|barbell curl",
  tricepsExtension:
    "triceps pushdown|tricep pushdown|triceps extension|tricep extension|rope triceps pressdown|straight bar triceps pressdown",
  calfRaise:
    "calf raise|heel raise|standing calf raise|squat machine calf raise",
  carry: "loaded carry|farmer carry|farmers carry|farmer walk|farmers walk",
  cycle: "cycling|stationary bike|exercise bike",
  march: "march",
  plank: "plank|plank hold|front plank|forearm plank",
  sidePlank: "side plank|side plank hold",
  curlUp: "crunch|curl up",
  deadBug: "dead bug|deadbug",
  birdDog: "bird dog|birddog",
  bridge: "bridge|glute bridge|dumbbell glute bridge",
  clamshell: "clamshell|clam shell|clam",
  sideLegRaise: "standing side leg raise|standing hip abduction",
  hipAbduction: "hip abduction|seated hip abduction",
  hipAdduction: "hip adduction|seated hip adduction",
  pecDeckFly: "pec deck fly|pec deck",
  reversePecDeck: "reverse pec deck fly|reverse pec deck",
  cableLateralRaise: "cable lateral raise",
  wristCurl: "wrist curl|dumbbell wrist curl",
  reverseWristCurl: "reverse wrist curl|dumbbell reverse wrist curl",
  straightLegRaise: "straight leg raise",
  heelSlide: "heel slide",
  anklePump: "ankle pump",
  balance: "single leg balance|single leg balance hold|single leg stand",
  wallSit: "wall sit|wall sit hold",
  externalRotation: "shoulder external rotation",
  shoulderFlexion: "shoulder flexion|front raise",
  hamstringStretch: "hamstring stretch",
  calfStretch: "calf stretch",
  hipFlexorStretch: "hip flexor stretch",
  sitToStand: "sit to stand",
  kettlebellSwing: "kettlebell swing",
  mountainClimber: "mountain climber",
  jumpingJack: "jumping jack",
  run: "run|running|jog|jogging",
  hangingLegRaise: "hanging leg raise",
  wallPushUp: "wall push up|wall pushup",
  hipExtension: "standing hip extension",
  donkeyKick: "donkey kick",
  kneeToChest: "knee to chest",
  superman: "superman|prone back extension",
  pendulum: "pendulum|shoulder pendulum",
  quadStretch: "quad stretch|standing quad stretch",
  sideLyingLegRaise: "side lying leg raise",
  sideStep: "side step|band walk",
};
// The others go by their label, unless it can mean more than one thing.
const unsure: Move[] = ["wristStretch", "ballSqueeze", "thoracicExtension"];
const plain = (title: string) =>
  lower(title)
    .replace(/[’']/g, "")
    .replace(/[\s-]+/g, " ")
    .replace(/(?<!s)s$/, "");
// The demonstration of a plain name, or blank.
export function exactDemo(title: string): Demo {
  const name = plain(title);
  const move = suggest(title).find((m) =>
    exactNames[m]
      ? exactNames[m].split("|").includes(name)
      : !unsure.includes(m) && plain(movements[m].label) === name,
  );
  return move ? `move:${move}` : "";
}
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
