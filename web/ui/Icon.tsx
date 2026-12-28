const paths: Record<string, string> = {
  Moon: "M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z",
  Today:
    "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  Inbox: "M3 14l3-10h12l3 10v6H3zM3 14h5l2 3h4l2-3h5",
  Planner: "M4 5h16v16H4zM4 10h16M8 3v4m8-4v4",
  Learn: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  Career: "M3 7h18v13H3zM9 7V4h6v3M3 12q9 4 18 0M12 13v3",
  Health: "M12 21 4 13C-2 5 7 1 12 7c5-6 14-2 8 6z",
  Create: "M4 16 17 3l4 4-13 13-5 1zM14 6l4 4",
  Life: "M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7",
  Cycling:
    "M5 13a4 4 0 1 0 .01 0M19 13a4 4 0 1 0 .01 0M5 17l4-8h7l-5 8H5m6 0L7 7H5m14 10L15 5h-3",
  Strength:
    "M3 9v6m3-9v12m12-12v12m3-9v6M1 12h2m3 0h12m3 0h2M3 9h3m-3 6h3M18 9h3m-3 6h3",
  Rehab: "M2 12h5l3-8 4 16 3-8h5",
  Nutrition: "M4 3v5a4 4 0 0 0 8 0V3M8 3v18M19 3q-4 3-4 11h4m0-11v18",
  "Body weight":
    "M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M7 9q5-4 10 0m-5 2 2-4",
  Focus:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12h.1",
  Progress: "M4 20V10m8 10V4m8 16v-6",
  Capture: "M12 4v16M4 12h16",
  More: "M4 12h1m6 0h1m6 0h1",
  Photo:
    "M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3M10 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M3 17l6-5 4 4 3-3 5 5",
  Search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
};
paths.Meals = paths.Nutrition;
export function Icon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
