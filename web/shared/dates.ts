export const day = (offset = 0) =>
  new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);

export const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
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
