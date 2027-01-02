import type { Demo } from "../../../src/contracts/exercises.ts";

// A wrist exercise close up. On a whole figure the hand is a few pixels, so
// work for the extensors and for the flexors looks the same there.
export type Wrist = {
  palm: "up" | "down";
  // Where the hand points, in degrees below the forearm.
  from: number;
  to: number;
  // A weight in the hand, or the other hand that pulls.
  weight: boolean;
  cue: string;
};
// Told by the name, and only for the two wrist movements, so nothing saved has
// to change. A name for neither side keeps the whole figure.
export function wristOf(demo: Demo, title = ""): Wrist | undefined {
  if (demo !== "move:wristLowering" && demo !== "move:wristStretch") return;
  const extensor = /\bextensors?\b/i.test(title);
  if (extensor === /\bflexors?\b/i.test(title)) return;
  const weight = demo === "move:wristLowering";
  // The other hand bends the hand down for the back of the forearm, and up for
  // the inside.
  if (!weight)
    return extensor
      ? { palm: "down", from: 0, to: 70, weight, cue: "Fingers down" }
      : { palm: "down", from: 0, to: -70, weight, cue: "Fingers up" };
  // Lowering starts from a raised hand. A stretch starts level.
  const from = /\blower/i.test(title) ? -30 : 0;
  return extensor
    ? { palm: "down", from, to: 45, weight, cue: "Palm down" }
    : { palm: "up", from, to: 45, weight, cue: "Palm up" };
}
