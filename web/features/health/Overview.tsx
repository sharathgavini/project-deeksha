import type { Rec } from "../../../src/contracts/records.ts";
import { day, shift } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { active, children } from "../../shared/records.ts";
import { FoodToday } from "../food/FoodToday.tsx";
import { completedTraining } from "./completedTraining.ts";
import { Goals } from "./Goals.tsx";
import { trend } from "./averages.ts";
import { goalProgress } from "./goalProgress.ts";
import type { Props } from "./healthView.ts";
import { hours } from "./rideFigures.ts";
import { adherence } from "./sessions.ts";

function DistanceTrend({
  records,
  completed,
}: {
  records: Rec[];
  completed: Set<string>;
}) {
  const days = trend(records, day());
  const known = days.filter((d) => d.km !== null);
  const maximum = Math.max(1, ...known.map((d) => d.km!));
  const sum = Math.round(known.reduce((n, d) => n + d.km!, 0) * 100) / 100;
  return (
    <section
      aria-label="Cycling distance"
      className={known.length || completed.size ? undefined : "void"}
    >
      <h2>Cycling distance</h2>
      <p className="distance">
        {known.length ? (
          <>
            {sum} <span>km</span>
          </>
        ) : (
          "No data"
        )}
      </p>
      <small>
        Last 7 days ·{" "}
        {known.length
          ? plural(known.length, "day") + " recorded"
          : completed.size
            ? "distance missing"
            : "nothing recorded"}
      </small>
      {(known.length > 0 || completed.size > 0) && (
        <ol className="trend">
          {days.map(({ day: date, km, rides }) => (
            <li key={date}>
              <time dateTime={date}>
                {date === day()
                  ? "Today"
                  : new Date(date).toLocaleDateString("en-IN", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
              </time>
              <span>
                {km !== null
                  ? km + " km"
                  : rides
                    ? "No distance"
                    : completed.has(date)
                      ? "Done"
                      : "Not logged"}
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 100"
                preserveAspectRatio="none"
              >
                {km === null ? (
                  <path
                    d="M12 0V100"
                    stroke="currentColor"
                    strokeDasharray="3 5"
                  />
                ) : (
                  <rect
                    x="0"
                    y={100 - (km / maximum) * 100}
                    width="24"
                    height={(km / maximum) * 100}
                    rx="5"
                    fill="currentColor"
                  />
                )}
              </svg>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function Overview(props: Props & { food: () => void }) {
  const { records, items, food } = props;
  const now = (metric: Rec<"goal">["body"]["metric"]) =>
    goalProgress(
      {
        kind: "goal",
        id: "",
        parent: null,
        archived: false,
        body: { metric, value: 1, from: "", due: "", note: "" },
      },
      records,
      items,
      day(),
    ).actual;
  const night = children(records, "sleep").find(
    (r) => active(r) && r.body.day === day(),
  );
  const [km, time, rides, gym, ftp] = (
    ["Ride distance", "Ride time", "Rides", "Gym sessions", "FTP"] as const
  ).map(now);
  const completed = completedTraining(items, records, day());
  const summary = (count: number, logs: string) =>
    count
      ? [plural(count, "block") + " done", logs].filter(Boolean).join(" · ")
      : logs || "Not logged";
  const rehab = adherence(records, items, shift(day(), -6), day());
  const rows: [string, string][] = [
    [
      "Cycling this week",
      summary(
        completed.rides.length,
        rides === null
          ? ""
          : [
              km !== null && km + " km",
              time !== null && hours(time),
              plural(rides, "ride"),
            ]
              .filter(Boolean)
              .join(" · "),
      ),
    ],
    ["Sleep last night", night ? hours(night.body.minutes) : "Not logged"],
    [
      "Gym this week",
      summary(
        completed.gym.length,
        gym === null ? "" : plural(gym, "session") + " logged",
      ),
    ],
    [
      "Rehab, last 7 days",
      rehab.prescribed
        ? `${rehab.done} of ${rehab.prescribed} done` +
          (rehab.partial ? `, ${rehab.partial} partly` : "")
        : "Nothing prescribed",
    ],
    ["FTP", ftp === null ? "Not logged" : ftp + " W"],
  ];
  return (
    <div className="health">
      <div className="overview">
        <section
          aria-label="Summary"
          // Five times "not logged" says nothing.
          className={
            rows.every(([, v]) => /^(Not|Nothing) /.test(v))
              ? "void"
              : undefined
          }
        >
          <h2>Summary</h2>
          <dl>
            {rows.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <DistanceTrend records={records} completed={completed.rideDays} />
      </div>
      <Goals {...props} />
      <FoodToday records={records} home={props.home} open={food} />
    </div>
  );
}
