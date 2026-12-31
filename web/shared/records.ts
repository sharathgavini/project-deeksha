import type {
  Home,
  PlannedKind,
  Shared,
  SharedBodies,
} from "../../src/contracts/household.ts";
import type { Media } from "../../src/contracts/media.ts";
import type { Bodies, Rec } from "../../src/contracts/records.ts";

export type Track = {
  records: Rec[];
  // Uploaded demonstrations by name and type. The files load when shown.
  media: Media[];
  upload: (file: File) => Promise<Media>;
  // Both sizes of a photo of food. The log that names it is saved after it.
  sendPhoto: (photo: { id: string; small: Blob; large: Blob }) => Promise<void>;
  busy: boolean;
  error: string;
  // Tells whether it was saved, or nothing when another save was running.
  save: (changes: Rec[], after?: () => void) => Promise<boolean | undefined>;
  // The household, or null when the account is not in one.
  home: Home | null;
  // A form passes what it was opened with, since a refresh can land under it.
  // On a conflict that moves on to the latest version, for saving again.
  share: (
    changes: Shared<PlannedKind>[],
    after?: () => void,
    opened?: { current: Shared[] },
  ) => void;
  tick: (id: string, body: SharedBodies["tick"]) => void;
  // Starts, joins or leaves one. An invitation hands back its code.
  household: (
    action: "start" | "invite" | "join" | "leave",
    code?: string,
    after?: (code: string) => void,
  ) => void;
  // Takes in what the other person changed.
  refresh: () => void;
  importJobs: (
    jobs: Bodies["posting"][],
    after: (added: number) => void,
  ) => void;
};

export function children<K extends Rec["kind"]>(
  records: Rec[],
  kind: K,
  parent?: string,
) {
  return records.filter(
    (r) => r.kind === kind && (parent === undefined || r.parent === parent),
  ) as Rec<K>[];
}
export const active = (r: Rec) => !r.archived;
