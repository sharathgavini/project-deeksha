import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { useQuickSave } from "../../shared/quickSave.ts";
import type { Track } from "../../shared/records.ts";
import { ateId, ateIt } from "./ateIt.ts";
import { logsOf } from "./intake.ts";
import { PhotoView } from "./PhotoView.tsx";
import { shrinkPhoto } from "./shrinkPhoto.ts";
import "./mealLog.css";

// Logs all dishes of one meal as planned, takes that back, and adds a photo.
// The photo stands for the whole meal and belongs to its first log.
export function MealLog({
  meals,
  name,
  picture = false,
  records,
  sendPhoto,
  ...track
}: Pick<Track, "records" | "busy" | "save" | "sendPhoto"> & {
  // This person's portions of the dishes.
  meals: Rec<"meal">[];
  name: string;
  // Whether to show the photo here.
  picture?: boolean;
}) {
  const { asked, quick } = useQuickSave(track);
  const [working, work] = useState(false);
  const [problem, setProblem] = useState("");
  const logged = meals.map((m) => logsOf(records, m.id, m.body.day));
  const logs = logged.flat();
  const left = meals.filter((_, i) => !logged[i].length);
  const photo = logs.find((l) => l.body.photo);
  const taps = new Set(meals.map(ateId));
  const mine = logs.filter((l) => taps.has(l.id));
  return (
    <div className="mealLog">
      {!left.length && !asked && <span>Logged</span>}
      {(left.length > 0 || asked === "log") && (
        <button
          aria-label={
            (left.length < meals.length ? "Log rest: " : "Log food: ") + name
          }
          aria-busy={asked === "log"}
          aria-disabled={!!asked}
          onClick={() =>
            quick(
              "log",
              left.map((m) => ateIt(m, records)),
            )
          }
        >
          {asked === "log"
            ? "Logging…"
            : left.length < meals.length
              ? "Log rest"
              : "Log food"}
        </button>
      )}
      {logs.length > 0 && !photo && asked !== "log" && (
        <label className="addPhoto" aria-busy={working || asked === "photo"}>
          {working || asked === "photo" ? "Adding photo…" : "Add photo"}
          <input
            type="file"
            accept="image/*"
            aria-label={"Add photo: " + name}
            disabled={working || !!asked}
            onChange={async (e) => {
              const [file] = e.target.files ?? [];
              if (!file) return;
              setProblem("");
              work(true);
              try {
                const taken = await shrinkPhoto(file);
                await sendPhoto(taken);
                const [log] = logs;
                quick("photo", [
                  { ...log, body: { ...log.body, photo: taken.id } },
                ]);
              } catch (reason: any) {
                setProblem(reason.message);
              } finally {
                work(false);
              }
            }}
          />
        </label>
      )}
      {mine.length > 0 && !photo && asked !== "log" && !working && (
        <button
          aria-label={"Undo log: " + name}
          aria-busy={asked === "undo"}
          aria-disabled={!!asked}
          onClick={() =>
            quick(
              "undo",
              mine.map((l) => ({ ...l, archived: true })),
            )
          }
        >
          {asked === "undo" ? "Undoing…" : "Undo"}
        </button>
      )}
      {picture && photo && (
        <PhotoView id={photo.body.photo!} title={name} small />
      )}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
