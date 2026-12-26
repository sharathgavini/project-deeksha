// Clock times in a time zone, including the hours that daylight saving skips or
// repeats.

// Which of two moments a repeated clock time means.
export const folds = ["First", "Second"] as const;
export type Fold = (typeof folds)[number];
function offset(at: number, zone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, Number(p.value)]),
  );
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    ) - at
  );
}
// Every moment a wall clock shows this time, earliest first. Usually one, but
// none when a daylight saving change skips it and two when the hour repeats.
export function instants(day: string, time: string, zone: string) {
  const wall = Date.parse(day + "T" + time + ":00Z");
  const offsets = [-86400000, 86400000].map((ms) => offset(wall + ms, zone));
  return [...new Set(offsets)]
    .map((ms) => wall - ms)
    .filter((at) => at + offset(at, zone) === wall)
    .sort((a, b) => a - b);
}
export function instant(day: string, time: string, zone: string, fold?: Fold) {
  const [first, second] = instants(day, time, zone);
  return fold === "Second" ? second : first;
}
