import { modes, type Mode } from "../../src/contracts/plan.ts";
import { day, shift, shortDate } from "../shared/dates.ts";
import { Icon } from "../ui/Icon.tsx";

// What the way back from a screen's entries is called.
const overviewNames: Record<string, string> = {
  Create: "Content calendar",
  Career: "Applications",
  Learn: "Topics",
  Progress: "Progress overview",
  Health: "Health overview",
};

export function WorkspaceHeader({
  view,
  date,
  mode,
  progress,
  busy,
  today,
  planner,
  weekOpen,
  searching,
  editing,
  hasEntries,
  entriesOpen,
  searchable,
  searchOpen,
  toggleEntries,
  toggleSearch,
  pickDate,
  pickMode,
}: {
  view: string;
  date: string;
  mode: Mode;
  // How much of the day is done, in words. Nothing without entries.
  progress: string;
  busy: boolean;
  today: boolean;
  planner: boolean;
  weekOpen: boolean;
  searching: boolean;
  editing: boolean;
  // Career, Learn, Health and Progress have a screen of their own, with their
  // planner entries behind a button.
  hasEntries: boolean;
  entriesOpen: boolean;
  searchable: boolean;
  searchOpen: boolean;
  toggleEntries: () => void;
  toggleSearch: () => void;
  pickDate: (date: string) => void;
  pickMode: (mode: Mode) => void;
}) {
  return (
    <header>
      <h1>
        {searching ? (
          "Search"
        ) : today ? (
          <>
            {new Date(date).toLocaleDateString("en-IN", {
              weekday: "long",
              timeZone: "UTC",
            })}
            <span>
              ,{" "}
              {new Date(date).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                timeZone: "UTC",
              })}
              {progress && "."}
            </span>
            {progress && <em> {progress}</em>}
          </>
        ) : (
          view
        )}
      </h1>
      {!editing && (
        <div className="utilities">
          {hasEntries && (view !== "Progress" || entriesOpen) && (
            <button onClick={toggleEntries}>
              {entriesOpen ? overviewNames[view] : view + " entries"}
            </button>
          )}
          {(today || (planner && !weekOpen)) && (
            <>
              {!today && date !== day() && (
                <button onClick={() => pickDate(day())}>Back to today</button>
              )}
              {today ? (
                <div className="dayNav" role="group" aria-label="Choose day">
                  <button
                    className="dayStep"
                    aria-label="Previous day"
                    onClick={() => pickDate(shift(date, -1))}
                  >
                    ‹
                  </button>
                  <label
                    className="datePicker dayChip"
                    title="Choose day (IST)"
                  >
                    <Icon name="Planner" />
                    <span>{date === day() ? "Today" : shortDate(date)}</span>
                    <input
                      type="date"
                      max="9999-12-25"
                      aria-label="Day"
                      value={date}
                      onChange={(e) =>
                        e.target.validity.valid &&
                        e.target.value &&
                        pickDate(e.target.value)
                      }
                    />
                  </label>
                  <button
                    className="dayStep"
                    aria-label="Next day"
                    onClick={() => pickDate(shift(date, 1))}
                  >
                    ›
                  </button>
                </div>
              ) : (
                <label className="plannerDate" title="Choose day (IST)">
                  Day
                  <input
                    type="date"
                    max="9999-12-25"
                    aria-label="Day"
                    value={date}
                    onChange={(e) =>
                      e.target.validity.valid &&
                      e.target.value &&
                      pickDate(e.target.value)
                    }
                  />
                </label>
              )}
              {today && date !== day() && (
                <button className="dayToday" onClick={() => pickDate(day())}>
                  Back to today
                </button>
              )}
              <label className={today ? "dayType compact" : "dayType"}>
                <span className={today ? "sr-only" : undefined}>Day type</span>
                <select
                  disabled={busy}
                  value={mode}
                  onChange={(e) => pickMode(modes[e.target.selectedIndex])}
                >
                  {modes.map((m) => (
                    <option value={m} key={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {searchable && (
            <button
              className="searchButton"
              aria-expanded={searchOpen}
              aria-label="Search"
              onClick={toggleSearch}
            >
              <Icon name="Search" />
            </button>
          )}
        </div>
      )}
    </header>
  );
}
