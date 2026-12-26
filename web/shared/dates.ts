const msPerDay = 86400000;
// Every date is a day in India, written YYYY-MM-DD, whatever the clock of the
// device says. India is always 5:30 ahead of UTC.
const indiaOffset = 19800000;
// The clock in India at a moment, in ISO form.
export const indiaIso = (at: number) =>
  new Date(at + indiaOffset).toISOString();

export const day = (offset = 0) =>
  new Date(Date.now() + indiaOffset + offset * msPerDay)
    .toISOString()
    .slice(0, 10);

export const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * msPerDay).toISOString().slice(0, 10);
export const monday = (date: string) =>
  shift(date, -((new Date(date).getUTCDay() + 6) % 7));
export const weekOf = (start: string) =>
  Array.from({ length: 7 }, (_, i) => shift(start, i));

export const shortDate = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(date.slice(0, 4) !== day().slice(0, 4) && { year: "numeric" }),
  });

export const weekday = (date: string, style: "long" | "short" = "long") =>
  new Date(date).toLocaleDateString("en-IN", {
    weekday: style,
    timeZone: "UTC",
  });

// Whole days from one date to another.
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / msPerDay);
