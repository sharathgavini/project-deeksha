import type { Rec } from "../../../src/contracts/records.ts";

export type Form =
  | { name: "ride"; record?: Rec<"ride"> }
  | { name: "target"; record?: Rec<"rideTarget"> }
  | { name: "symptom" }
  | { name: "session" }
  | { name: "workout" };

// Opened from Today or Planner for a block, an interview or today's recalls.
export type Opened =
  // `run` starts its routine straight away.
  | { kind: "block"; id: string; run?: boolean }
  | { kind: "round"; id: string }
  | { kind: "session" | "post"; id: string }
  | { kind: "recalls" };
