import type { Rec } from "../../../src/contracts/records.ts";

export type Open =
  | { name: "recipes" }
  | { name: "recipe"; id: string; portions?: number }
  | { name: "meal" | "shared"; id: string }
  | { name: "recipeForm"; record?: Rec<"recipe"> }
  | {
      name: "plan";
      record?: Rec<"meal">;
      source?: Rec<"recipe">;
      portions?: number;
    }
  | {
      name: "food";
      record?: Rec<"food">;
      source?: Rec<"recipe"> | Rec<"meal">;
      portions?: number;
      dish?: string;
    }
  | { name: "drink"; record?: Rec<"drink"> }
  | { name: "supplement"; record?: Rec<"supplement"> }
  | { name: "intake" };
