export const areas = [
  "Inbox",
  "Planner",
  "Learn",
  "Career",
  "Health",
  "Create",
  "Life",
];
export type Item = {
  id: string;
  title: string;
  area: string;
  date: string;
  time: string;
  status: string;
  note: string;
  kind?: string;
};
export type Data = { items: Item[]; modes: Record<string, string> };
export const day = (offset = 0) =>
  new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export function routine(date: string, mode: string): Item[] {
  const rows = [
    ["05:30", "Cycling", "Health"],
    ["09:00", "Gym with wife", "Health"],
    ["10:30", "Office · private time block", "Planner"],
    ["17:30", "Study", "Learn"],
    ["19:00", "Family time", "Life"],
    ["20:30", "Rehab as prescribed", "Health"],
    ["21:00", "Revision", "Learn"],
    ["21:30", "Sleep", "Life"],
  ];
  return rows
    .map(([time, title, area], i) => ({
      id: date + "-" + i,
      area,
      date,
      time,
      title,
      kind: "routine",
      status: "Pending",
      note: "",
    }))
    .map((i) => adjust(i, mode));
}
export function adjust(i: Item, mode: string) {
  if (i.kind !== "routine" || i.status !== "Pending") return i;
  const title = i.title.split(" · ")[0];
  if (["Revision", "Study"].includes(title))
    return {
      ...i,
      title:
        title +
        " · " +
        (mode === "Recovery"
          ? "optional"
          : (title === "Study"
              ? mode === "Minimum"
                ? 20
                : 90
              : mode === "Minimum"
                ? 5
                : 15) + " min"),
    };
  return i;
}
