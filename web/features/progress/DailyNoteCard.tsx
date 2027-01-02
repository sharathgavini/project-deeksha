import { useEffect, useState } from "react";
import type { DailyNote } from "../../../src/contracts/dailyNote.ts";
import { shortDate } from "../../shared/dates.ts";

export type NoteSource = {
  readNote: (from: string, to: string) => Promise<DailyNote | null>;
  removeNote: (day: string) => Promise<unknown>;
};

/** The latest note that an assistant wrote in this week, if there is one. */
export function DailyNoteCard({
  from,
  to,
  readNote,
  removeNote,
}: NoteSource & { from: string; to: string }) {
  const [note, show] = useState<DailyNote | null>(null);
  const [problem, tell] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    let here = true;
    readNote(from, to)
      .then((found) => here && show(found))
      // Progress works without it.
      .catch(() => {});
    return () => {
      here = false;
    };
  }, [readNote, from, to]);
  if (!note) return null;
  async function remove({ day }: DailyNote) {
    if (!window.confirm("Delete this note?")) return;
    wait(true);
    tell("");
    try {
      await removeNote(day);
      show(null);
    } catch {
      tell("Not deleted. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel dailyNote" aria-label="Daily note">
      <h2>Daily note</h2>
      <p>{note.text}</p>
      {problem && <p role="alert">{problem}</p>}
      <div className="noteFoot">
        <small>
          {note.source} · {shortDate(note.day)}
        </small>
        <button disabled={busy} onClick={() => remove(note)}>
          Delete
        </button>
      </div>
    </section>
  );
}
