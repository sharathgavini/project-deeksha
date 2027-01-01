// Movements, sets and what shows how to do an exercise.
import { type Check, shape, orNull, whole, upTo, oneOf } from "./checks.ts";

// The movements an exercise can demonstrate, drawn in web/moves.ts.
export const moves = [
  "squat",
  "deadlift",
  "lunge",
  "stepUp",
  "legPress",
  "legExtension",
  "legCurl",
  "hipThrust",
  "benchPress",
  "pushUp",
  "overheadPress",
  "pulldown",
  "pullUp",
  "dip",
  "row",
  "bentRow",
  "facePull",
  "lateralRaise",
  "bicepsCurl",
  "tricepsExtension",
  "calfRaise",
  "carry",
  "cycle",
  "march",
  "plank",
  "sidePlank",
  "curlUp",
  "deadBug",
  "birdDog",
  "bridge",
  "clamshell",
  "sideLegRaise",
  "straightLegRaise",
  "heelSlide",
  "anklePump",
  "balance",
  "wallSit",
  "externalRotation",
  "shoulderFlexion",
  "hamstringStretch",
  "calfStretch",
  "hipFlexorStretch",
  "sitToStand",
  "kettlebellSwing",
  "mountainClimber",
  "jumpingJack",
  "run",
  "hangingLegRaise",
  "wallPushUp",
  "hipExtension",
  "donkeyKick",
  "kneeToChest",
  "superman",
  "pendulum",
  "quadStretch",
  "sideLyingLegRaise",
  "sideStep",
  "hipAdduction",
  "hipAbduction",
  "pecDeckFly",
  "reversePecDeck",
  "cableLateralRaise",
  "wristCurl",
  "reverseWristCurl",
  "wristLowering",
  "wristStretch",
  "sideBend",
  "slantBoardCalf",
  "heelDrop",
  "rampCalfLean",
  "scapularRetraction",
  "serratusWallSlide",
  "wallYRaise",
  "bandedKneeExtension",
  "seatedHamstringReach",
  "upperTrapStretch",
  "levatorStretch",
  "thoracicExtension",
  "chinTuck",
  "kneePush",
  "singleKneeToChest",
  "doubleKneeToChest",
  "figureFour",
  "sciaticGlide",
  "kneePressBall",
  "heelPressBall",
  "shortArcQuad",
  "strapHamstringBent",
  "strapHamstringStraight",
  "ballSqueeze",
  "bridgeBall",
  "bandedLegRaise",
  "bandedKneesApart",
  "bandedClamshell",
  "kneeSidePlank",
  "cobra",
  "bandedExternalRotation",
  "armsUpCurl",
] as const;
export type Move = (typeof moves)[number];
export const categories = ["Gym", "Rehab"] as const;
export type Category = (typeof categories)[number];
// What an exercise is for, so that a short day can take only some of them.
export const bodyAreas = [
  "Neck",
  "Shoulders",
  "Wrists",
  "Back and core",
  "Hips and glutes",
  "Knees and quads",
  "Hamstrings",
  "Calves",
] as const;
export type BodyArea = (typeof bodyAreas)[number];
// A confirmed demonstration: a built-in movement or an upload, by ID. Blank
// means the choice was to have none.
export type Demo = `move:${Move}` | `file:${string}` | "";
export const demo: Check = (v) =>
  typeof v === "string" &&
  (v === "" ||
    moves.some((m) => v === "move:" + m) ||
    /^file:[a-f0-9-]{36}$/.test(v));
export const loadUnits = ["kg", "lb"] as const;
// What is prescribed, apart from what is performed. Null means not set.
export type Target = {
  sets: number | null;
  reps: number | null;
  // How long to hold, and how long to rest between sets.
  seconds: number | null;
  rest: number | null;
  load: number | null;
  unit: (typeof loadUnits)[number];
};
export const target = shape<Target>({
  sets: orNull(whole(1, 30)),
  reps: orNull(whole(1, 1000)),
  seconds: orNull(whole(1, 86400)),
  rest: orNull(whole(1, 3600)),
  load: orNull(upTo(2000)),
  unit: oneOf(loadUnits),
});
// One performed set. Null means it was not recorded, which is not zero.
export type SetLog = {
  reps: number | null;
  load: number | null;
  unit: (typeof loadUnits)[number];
  // How long a hold lasted.
  seconds: number | null;
};
const performed = shape<SetLog>({
  reps: orNull(whole(0, 1000)),
  load: orNull(upTo(2000)),
  unit: oneOf(loadUnits),
  seconds: orNull(whole(0, 86400)),
});
export const setLog: Check = (v) =>
  performed(v) && [v.reps, v.load, v.seconds].some((part) => part !== null);
export const rating = orNull(whole(0, 10));
