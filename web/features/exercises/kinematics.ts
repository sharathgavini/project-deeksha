// Types, dimensions and kinematics math for the 32x24 jointed exercise figure.
// Units are the 32 wide drawing with the floor at 24 and its top edge at -3. Angles are in degrees,
// clockwise from pointing right, so -90 is up. The figure faces right.
export type Point = [x: number, y: number];
// A limb reaches for a point, bending its elbow or knee to one side, or holds
// the given upper and lower angles.
export type Limb = { to: Point; bend: 1 | -1 } | { at: Point };
export type Pose = {
  hip: Point;
  torso: number;
  arm: Limb;
  leg: Limb;
  // The far arm and leg, only where they do something different.
  arm2?: Limb;
  leg2?: Limb;
  toe?: number;
  toe2?: number;
  // Where the head points, when the neck bends.
  head?: number;
  // Where the near hand points, when the wrist bends, and where the face does.
  hand?: number;
  nose?: number;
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
  // Where a band or cable is fixed. It runs from there to the hand.
  band?: Point;
  // Balls, or a roller, seen from the side. They move in time with the hip.
  round?: { r: number; from: Point; to: Point; roller?: true }[];
  // A band between two parts of the body, which both move.
  loop?: "ankles" | "knees" | "foot-hand" | "hands";
};

export const size = {
  head: 1.35,
  neck: 2.7,
  load: 1.3,
  torso: 6.5,
  arm: 4,
  leg: 5,
  foot: 2.4,
  hand: 1.6,
  nose: 1.9,
  // Thickness of the solid parts.
  torsoWidth: 1.8,
  armWidth: 0.95,
  legWidth: 1.15,
  prop: 0.55,
  floor: 24.2,
  // How far behind the near leg an unmoving far leg stands.
  behind: 0.9,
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
export const mixPoint = (a: Point, b: Point): Point => [
  mix(a[0], b[0]),
  mix(a[1], b[1]),
];
// Halfway along, hands and feet stay on a straight path between their targets.
function halfLimb(a?: Limb, b?: Limb): Limb | undefined {
  if (!a || !b) return;
  if ("to" in a && "to" in b) return { to: mixPoint(a.to, b.to), bend: a.bend };
  return;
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
    nose: p.nose === undefined ? p.nose : p.nose - (p.head ?? p.torso),
    armUpper: arm.upper,
    armLower: arm.lower,
    hand: p.hand === undefined ? p.hand : p.hand - arm.end,
    arm2Upper: arm2?.upper,
    arm2Lower: arm2?.lower,
    legUpper: leg.upper,
    legLower: leg.lower,
    foot: toe - leg.end,
    leg2Upper: leg2?.upper,
    leg2Lower: leg2?.lower,
    foot2: leg2 && (p.toe2 ?? 0) - leg2.end,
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
    toe2: mix(from.toe2 ?? 0, to.toe2 ?? 0),
    hand: mix(from.hand ?? 0, to.hand ?? 0),
  });
  // A limb given by angles at either end turns evenly between them.
  const solved = (l?: Limb, m?: Limb) => !!halfLimb(l, m);
  const exact: Partial<Record<Joint, boolean>> = {
    armUpper: solved(from.arm, to.arm),
    arm2Upper: solved(from.arm2, to.arm2),
    legUpper: solved(from.leg, to.leg),
    leg2Upper: solved(from.leg2, to.leg2),
  };
  exact.armLower = exact.hand = exact.armUpper;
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

// How far a joint has turned at each quarter of either half, following the CSS
// ease-in to the middle and ease-out after it.
const eased = [0, 0.0935, 0.3154, 0.6219, 1];
// Where the end of a chain of joints is at nine even moments of the loop.
function moments(
  { hip, turns }: ReturnType<typeof frames>,
  chain: readonly (readonly [Joint, number])[],
) {
  const ends: Point[] = [];
  for (let i = 0; i < 9; i++) {
    const [part, moved] =
      i < 4 ? [0, eased[i]] : [1, i === 4 ? 0 : 1 - eased[8 - i]];
    const now = (v: readonly number[]) =>
      v[part] + (v[part + 1] - v[part]) * moved;
    let point: Point = [now(hip.map((p) => p[0])), now(hip.map((p) => p[1]))];
    let angle = 0;
    for (const [joint, length] of chain) {
      angle += now(turns[joint]!);
      point = along(point, angle, length);
    }
    ends.push(point);
  }
  return ends;
}
// The angle and length from each start to its end, without a sudden turn.
function spans(starts: Point[], ends: Point[]) {
  let last = 0;
  return ends.map(([x, y], i) => {
    const [dx, dy] = [x - starts[i][0], y - starts[i][1]];
    last = near(Math.atan2(dy, dx) / rad, last);
    return { angle: last, length: Math.hypot(dx, dy) };
  });
}
// The band or cable at those moments, from where it is fixed to the hand.
export function bandFrames(movement: Movement) {
  const { band } = movement;
  if (!band) return [];
  const ends = moments(frames(movement), parts[1].slice(0, 3));
  return spans(
    ends.map(() => band),
    ends,
  );
}
// A band between two parts of the body at those moments, with where it starts.
export function loopFrames(movement: Movement) {
  const { loop } = movement;
  if (!loop) return [];
  const all = frames(movement);
  const [, arm, arm2, leg, leg2] = parts;
  if (loop === "hands") {
    const starts = moments(all, arm2);
    return spans(starts, moments(all, arm.slice(0, 3))).map((span, i) => ({
      at: starts[i],
      ...span,
    }));
  }
  const joints = loop === "knees" ? 1 : 2;
  const starts = moments(
    all,
    loop === "foot-hand"
      ? [...leg.slice(0, 2), ["foot", size.foot / 2]]
      : leg.slice(0, joints),
  );
  const ends =
    loop === "foot-hand"
      ? moments(all, arm.slice(0, 3))
      : all.turns.leg2Upper
        ? moments(all, leg2.slice(0, joints))
        : starts.map(([x, y]): Point => [x - size.behind, y]);
  return spans(starts, ends).map((span, i) => ({ at: starts[i], ...span }));
}

// Every part from the hip outwards, as joint and length.
const parts: (readonly [Joint, number])[][] = [
  [
    ["torso", size.torso],
    ["head", size.neck],
    ["nose", size.nose],
  ],
  [
    ["torso", size.torso],
    ["armUpper", size.arm],
    ["armLower", size.arm],
    ["hand", size.hand],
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
  const points: Point[] = [];
  const around = ([x, y]: Point, r: number) =>
    points.push([x - r, y - r], [x + r, y + r]);
  for (const point of movement.prop?.flat() ?? []) around(point, size.prop / 2);
  if (movement.band) around(movement.band, size.prop / 2);
  // A band between two parts of the body never leaves the box around them.
  for (const { r, from, to } of movement.round ?? []) {
    around(from, r);
    around(to, r);
  }
  const loaded = turns.hand ? "hand" : "armLower";
  for (const i of [0, 1, 2]) {
    around(hip[i], size.torsoWidth / 2);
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
            : joint === "torso"
              ? size.torsoWidth / 2
              : movement.load &&
                  (movement.load === "foot"
                    ? /^leg.*Lower$/.test(joint)
                    : joint === loaded || joint === "arm2Lower")
                ? size.load
                : size.legWidth / 2,
        );
      }
    }
  }
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  // Reaches down to the floor unless the figure hangs above it.
  const low = Math.max(...ys);
  const bottom = low > 22 ? Math.max(low, size.floor) : low;
  // Leaves room for the far leg behind the near one.
  const left = movement.front ? x : x - size.behind;
  return { x: left, y, width: Math.max(...xs) - left, height: bottom - y };
}
