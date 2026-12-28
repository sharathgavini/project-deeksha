import { modes, type Mode } from "../../src/contracts/plan.ts";
import { day } from "../shared/dates.ts";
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
            </span>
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
              {date !== day() && (
                <button onClick={() => pickDate(day())}>Back to today</button>
              )}
              <label
                className={planner ? "plannerDate" : "datePicker"}
                title="Choose day (IST)"
              >
                {planner ? "Day" : <Icon name="Planner" />}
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
              <label className="dayType">
                Day type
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
