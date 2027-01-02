// A short text that an assistant wrote about one day. It is only shown, and no
// figure, goal or plan reads it.
export const noteLength = 600;
export type DailyNote = {
  day: string;
  text: string;
  // The name of the connected app.
  source: string;
  written: string;
};
// The latest one from `from` to `to`, or the one of a day to take out.
export type DailyNoteRequest =
  { from: string; to: string } | { remove: string };
