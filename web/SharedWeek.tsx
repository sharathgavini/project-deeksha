import { useEffect, useRef, useState } from "react";
import { day } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import { RecordForm, Removed, Text, shortDate } from "./ui/Records";
import { slots, type Track } from "./track";
import { DishForm, MealDrawer, whoText } from "./MealDrawer";
import { plural } from "./FoodParts";
import {
  copyWeek,
  covered,
  fillFrom,
  groceries,
  inWeek,
  needText,
  sharedOf,
  templateOf,
  tickId,
  type Fill,
  type Home,
  type Shared,
} from "./household";
import { monday, shift, weekOf } from "./week";
import "./household.css";

const weekday = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    timeZone: "UTC",
  });

// Looks for the other person's changes while a shared screen is open and
// visible. An open form keeps what it started from, so a clash still shows.
function useRefresh(refresh: () => void) {
  const latest = useRef(refresh);
  latest.current = refresh;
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

function JoinForm({ household, busy, alone }: Track & { alone: boolean }) {
  return (
    <form
      className="join"
      onSubmit={(e) => {
        e.preventDefault();
        household(
          "join",
          String(new FormData(e.currentTarget).get("code") ?? ""),
        );
      }}
    >
      <Field label="Code from your partner">
        <input
          name="code"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={40}
        />
      </Field>
      <button disabled={busy}>Join household</button>
      {alone && (
        <p>
          Joining brings the meals and templates you planned here along, and
          your partner will see them.
        </p>
      )}
    </form>
  );
}

function People({ home, ...track }: Track & { home: Home }) {
  const { household, busy } = track;
  const [code, setCode] = useState("");
  const [leaving, leave] = useState(false);
  const other = home.members.find((m) => m.id !== home.me);
  return (
    <section className="people" aria-label="Household">
      <h3>Household</h3>
      {other ? (
        <>
          <p>
            You share this plan and the grocery list with {other.name}. Targets,
            logs, private meals and recipes are not shared.
          </p>
          {leaving ? (
            <>
              <p>
                You lose this plan and list, and {other.name} keeps them. What
                you logged stays yours. Coming back takes a new code.
              </p>
              <div className="actions">
                <button disabled={busy} onClick={() => household("leave")}>
                  Leave now
                </button>
                <button onClick={() => leave(false)}>Stay</button>
              </div>
            </>
          ) : (
            <div className="actions">
              <button onClick={() => leave(true)}>Leave household</button>
            </div>
          )}
        </>
      ) : (
        <>
          <p>Only you so far. A code works once, for one day.</p>
          {code ? (
            <p role="status">
              Give your partner this code: <b className="code">{code}</b>
            </p>
          ) : (
            home.inviting && <p>A code is waiting to be used.</p>
          )}
          <div className="actions">
            <button
              disabled={busy}
              onClick={() => household("invite", undefined, setCode)}
            >
              {code || home.inviting
                ? "Make a new code"
                : "Invite your partner"}
            </button>
          </div>
          <details>
            <summary>I have a code</summary>
            <JoinForm {...track} home={home} alone />
          </details>
        </>
      )}
    </section>
  );
}

const fillText = ({ add, taken, past }: Fill) =>
  [
    add.length ? "Adds " + plural(add.length, "meal") : "Nothing to add",
    taken && plural(taken, "meal") + " already planned there",
    past && plural(past, "meal") + " on days already over",
  ]
    .filter(Boolean)
    .join(". ") + ".";

// Fills free meals from the week before or from a template, and saves the week
// on screen as one.
function Templates({
  home,
  week,
  busy,
  error,
  share,
  close,
}: Track & { home: Home; week: string; close: () => void }) {
  const today = day();
  const [on, choose] = useState(
    today > week && today < shift(week, 7) ? today : week,
  );
  const [saving, save] = useState(false);
  const last = copyWeek(home, shift(week, -7), week, today);
  const saved = sharedOf(home, "template");
  const planned = new Set(inWeek(home, week).map((d) => d.body.day));
  return (
    <>
      {error && !saving && <p role="alert">{error}</p>}
      <section aria-label="Last week">
        <h3>Last week</h3>
        <p>{fillText(last)}</p>
        <div className="actions">
          <button
            disabled={busy || !last.add.length}
            onClick={() => share(last.add, close)}
          >
            Copy last week
          </button>
        </div>
      </section>
      <section aria-label="Templates">
        <h3>Templates</h3>
        {!saved.some((t) => !t.archived) && (
          <p>Save a week, or one day such as a long ride day, to reuse it.</p>
        )}
        {saved.some((t) => !t.archived && t.body.days === 1) && (
          <Field label="Day to fill">
            <select value={on} onChange={(e) => choose(e.target.value)}>
              {weekOf(week).map((d) => (
                <option key={d} value={d}>
                  {weekday(d)}, {shortDate(d)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {saved
          .filter((t) => !t.archived)
          .map((t) => {
            const { title, days } = t.body;
            const next = fillFrom(home, t.body, days === 1 ? on : week, today);
            return (
              <div className="template" key={t.id}>
                <span>
                  {title}
                  <small>
                    {days === 1 ? "One day" : "Whole week"} · {fillText(next)}
                  </small>
                </span>
                <span className="actions">
                  <button
                    disabled={busy || !next.add.length}
                    aria-label={"Use " + title}
                    onClick={() => share(next.add, close)}
                  >
                    Use
                  </button>
                  <button
                    disabled={busy}
                    aria-label={"Archive " + title}
                    onClick={() => share([{ ...t, archived: true }])}
                  >
                    Archive
                  </button>
                </span>
              </div>
            );
          })}
        <Removed
          items={saved}
          busy={busy}
          label={(t) => t.body.title}
          restore={(t) => share([t])}
        />
      </section>
      {planned.size > 0 && !saving && (
        <div className="actions">
          <button onClick={() => save(true)}>Save this week or a day</button>
        </div>
      )}
      {saving && (
        <RecordForm
          title="Save as a template"
          action="Save template"
          busy={busy}
          error={error}
          cancel={() => save(false)}
          submit={(v) => {
            const from = v("from");
            share(
              [
                templateOf(
                  home,
                  from === "week" ? week : from,
                  from === "week" ? 7 : 1,
                  v("title"),
                ),
              ],
              () => save(false),
            );
          }}
        >
          <Text label="Template name" name="title" required pattern=".*\S.*" />
          <Field label="Save">
            <select name="from">
              <option value="week">Whole week</option>
              {weekOf(week)
                .filter((d) => planned.has(d))
                .map((d) => (
                  <option key={d} value={d}>
                    {weekday(d)}
                  </option>
                ))}
            </select>
          </Field>
          <p>A template with the same name is replaced.</p>
        </RecordForm>
      )}
    </>
  );
}

type Open = { id: string } | { day: string } | "templates";
function Week({ home, week, ...track }: Track & { home: Home; week: string }) {
  const [opened, open] = useState<Open>();
  const close = () => {
    document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();
    open(undefined);
  };
  const dishes = inWeek(home, week);
  const all = { ...track, home };
  return (
    <>
      <div className="weekDays">
        {weekOf(week).map((d) => (
          <section
            key={d}
            aria-label={weekday(d)}
            aria-current={d === day() ? "date" : undefined}
          >
            <div className="bar">
              <h3>
                {weekday(d)} <small>{shortDate(d)}</small>
              </h3>
              <button
                aria-haspopup="dialog"
                aria-label={"Add a meal on " + weekday(d)}
                onClick={() => open({ day: d })}
              >
                + Meal
              </button>
            </div>
            {!dishes.some((x) => x.body.day === d) && <p>Nothing planned.</p>}
            {slots.flatMap((slot) =>
              dishes
                .filter((x) => x.body.day === d && x.body.slot === slot)
                .sort((a, b) =>
                  (a.body.time || "~").localeCompare(b.body.time || "~"),
                )
                .map((x) => (
                  <button
                    className="card"
                    key={x.id}
                    aria-haspopup="dialog"
                    onClick={() => open({ id: x.id })}
                  >
                    {x.body.title}
                    <small>
                      {[slot, x.body.time].filter(Boolean).join(" · ")}
                    </small>
                    <small>{whoText(x.body, home)}</small>
                  </button>
                )),
            )}
          </section>
        ))}
      </div>
      <div className="actions">
        <button aria-haspopup="dialog" onClick={() => open("templates")}>
          Copy or use a template
        </button>
      </div>
      <Removed
        items={sharedOf(home, "dish").filter(
          (d) => d.body.day >= week && d.body.day < shift(week, 7),
        )}
        busy={track.busy}
        label={(d) => d.body.title + ", " + shortDate(d.body.day)}
        restore={(d) => track.share([d])}
      />
      {opened === "templates" ? (
        <Drawer
          title="Copy or use a template"
          subtitle={"Week of " + shortDate(week)}
          onClose={close}
        >
          <Templates {...all} week={week} close={close} />
        </Drawer>
      ) : opened && "id" in opened ? (
        <MealDrawer {...all} id={opened.id} close={close} />
      ) : (
        opened && (
          <Drawer
            title="Plan a meal"
            subtitle={weekday(opened.day) + ", " + shortDate(opened.day)}
            onClose={close}
          >
            <DishForm {...all} date={opened.day} done={close} cancel={close} />
          </Drawer>
        )
      )}
    </>
  );
}

function Groceries({ home, week, tick }: Track & { home: Home; week: string }) {
  const lines = groceries(home, week);
  const ticks = new Map(sharedOf(home, "tick").map((t) => [t.id, t]));
  const of = (key: string) => ticks.get(key) as Shared<"tick"> | undefined;
  const got = lines.filter((l) => covered(l, of(tickId(week, l))?.body));
  if (!lines.length)
    return <p>Plan meals for this week and their ingredients add up here.</p>;
  return (
    <section className="groceries" aria-label="Grocery list">
      <p role="status">
        {got.length} of {lines.length} bought
      </p>
      <ul>
        {lines.map((line) => {
          const id = tickId(week, line);
          const last = of(id);
          const done = got.includes(line);
          const by =
            last?.author !== home.me &&
            home.members.find((m) => m.id === last?.author)?.name;
          return (
            <li key={id}>
              <label>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    tick(id, {
                      week,
                      done: !done,
                      quantity: line.quantity,
                      unknown: line.unknown,
                    })
                  }
                />
                <span>
                  <span className="name">{line.name}</span>
                  <small>
                    {line.dishes.join(", ")}
                    {done && by && " · Bought by " + by}
                    {!done &&
                      last?.body.done &&
                      " · More needed than the " +
                        needText({ ...last.body, unit: line.unit }) +
                        " bought"}
                  </small>
                </span>
                <b>{needText(line)}</b>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="note">
        Amounts cover both portions of every shared meal. Units that do not
        convert exactly, such as cups and grams, stay on separate lines. Private
        meals are not included.
      </p>
    </section>
  );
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
  if (!home)
    return (
      <section className="people" aria-label="Household">
        <h3>Plan meals together</h3>
        <p>
          A household shares planned meals, both portions and one grocery list
          between two accounts. Your targets, logs and recipes stay private.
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
          <Week key={week} {...track} home={home} week={week} />
          <People {...track} home={home} />
        </>
      ) : (
        <Groceries {...track} home={home} week={week} />
      )}
    </>
  );
}
