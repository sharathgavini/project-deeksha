export const plannerViews = ["Entries", "Plan week", "Templates"] as const;
export type PlannerView = (typeof plannerViews)[number];

// The three things to do in Planner. Templates again goes back to the entries.
export const PlannerViews = ({
  view,
  pick,
}: {
  view: PlannerView;
  pick: (view: PlannerView) => void;
}) => (
  <div className="switcher" role="group" aria-label="Planner views">
    {plannerViews.map((name) => (
      <button
        key={name}
        aria-pressed={view === name}
        onClick={() =>
          pick(view === name && name === "Templates" ? "Entries" : name)
        }
      >
        {name}
      </button>
    ))}
  </div>
);
