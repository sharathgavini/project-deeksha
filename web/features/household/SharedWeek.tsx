import { useEffect, useRef } from "react";
import { day, monday, shift, shortDate } from "../../shared/dates.ts";
import {
  period,
  together,
  useHistory,
  useSharedWeek,
} from "../../shared/history.ts";
import type { Track } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { Groceries } from "./Groceries.tsx";
import { JoinForm, People } from "./People.tsx";
import { Week } from "./WeekMeals.tsx";
import "./household.css";

// Looks for the other person's changes while a shared screen is open and
// visible. An open form keeps what it started from, so a clash still shows.
function useRefresh(refresh: () => void) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(() => {
    const look = () => {
      if (
        document.visibilityState === "visible" &&
        !document.querySelector(".drawer[open]")
      )
        latest.current();
    };
    look();
    const timer = setInterval(look, 5000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
}

export function SharedWeek({
  view,
  week,
  go,
  ...track
}: Track & {
  view: "Week" | "Groceries";
  week: string;
  go: (week: string) => void;
}) {
  const { home, household, busy } = track;
  useRefresh(track.refresh);
  const shown = together(
    useSharedWeek(week),
    useHistory(view === "Week" ? period(["food"], week, shift(week, 6)) : null),
  );
  if (!home)
    return (
      <section className="people" aria-label="Household">
        <h3>Plan meals together</h3>
        <p>
          A household shares planned meals, both portions, one grocery list and
          shared Life lists between two accounts. Your targets, logs and recipes
          stay private.
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={() => household("start")}
        >
          Start a household
        </button>
        <JoinForm {...track} alone={false} />
      </section>
    );
  const now = monday(day());
  return (
    <>
      <div className="dayBar">
        <button aria-label="Week before" onClick={() => go(shift(week, -7))}>
          ‹
        </button>
        <h3>
          {shortDate(week)} to {shortDate(shift(week, 6))}
        </h3>
        <button aria-label="Week after" onClick={() => go(shift(week, 7))}>
          ›
        </button>
        {week !== now && <button onClick={() => go(now)}>This week</button>}
      </div>
      {view === "Week" ? (
        <>
          <Loaded {...shown}>
            <Week key={week} {...track} home={home} week={week} />
          </Loaded>
          <People {...track} home={home} />
        </>
      ) : (
        <Loaded {...shown}>
          <Groceries {...track} home={home} week={week} />
        </Loaded>
      )}
    </>
  );
}
