import { useState } from "react";
import { day, monday } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { Invitation } from "../household/People.tsx";
import { Photos } from "./Photos.tsx";
import { SharedWeek } from "../household/SharedWeek.tsx";
import "../../ui/records.css";

const views = ["Week", "Groceries", "Photos"] as const;
// What both people eat and what to buy for it. The one place to plan meals.
export default function Meals(track: Track) {
  const [view, show] = useState<(typeof views)[number]>("Week");
  const [week, goWeek] = useState(monday(day()));
  return (
    <div className="career">
      <Invitation {...track} />
      <div className="views" role="group" aria-label="Meal views">
        {views.map((v) => (
          <button key={v} aria-pressed={v === view} onClick={() => show(v)}>
            {v}
          </button>
        ))}
      </div>
      {view === "Photos" ? (
        <Photos {...track} />
      ) : (
        <SharedWeek {...track} view={view} week={week} go={goWeek} />
      )}
    </div>
  );
}
