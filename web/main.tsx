import React, { useState as state } from "react";
import { createRoot } from "react-dom/client";
import { areas, routine, adjust, day, type Item, type Data } from "./plan";
import "./style.css";
async function api(path: string, b: any = {}) {
  const r = await fetch("/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Conflict. Reload before editing, or choose another username."
        : r.status === 429
          ? "Wait one minute and retry."
          : "Could not complete request. Check your details or sign in again.",
    );
  return r.json();
}
function App() {
  const [user, set] = state<any>(),
    [error, err] = state(""),
    [busy, wait] = state(false),
    [join, J] = state(false),
    [view, V] = state("Today"),
    [date, D] = state(day()),
    [search, Q] = state(""),
    [edit, E] = state<Item>(),
    [text, T] = state("");
  async function run(cb: () => Promise<void>) {
    if (busy) return;
    wait(true);
    err("");
    try {
      await cb();
    } catch (e: any) {
      err(e.message);
    } finally {
      wait(false);
    }
  }
  React.useEffect(() => {
    api("read")
      .then(set)
      .catch(() => set(null));
  }, []);
  if (user === undefined) return <main>Opening…</main>;
  const alert = error && <p role="alert">{error}</p>;
  if (!user)
    return (
      <main className="auth">
        <small>DEEKSHA / PERSONAL PLANNER</small>
        <h1>{join ? "Join Deeksha" : "Welcome back"}</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const b = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api(join ? "join" : "login", b);
              set(await api("read"));
            });
          }}
        >
          <label>
            Username
            <input name="name" required minLength={2} />
          </label>
          <label>
            Password · 12+ characters
            <input name="password" type="password" minLength={12} required />
          </label>
          {join && (
            <label>
              Invitation code
              <input name="invite" type="password" required />
            </label>
          )}
          {alert}
          <button disabled={busy} className="primary">
            {join ? "Create account" : "Sign in"}
          </button>
          <button type="button" onClick={() => J(!join)}>
            {join ? "Back" : "Use invitation"}
          </button>
        </form>
      </main>
    );
  const data: Data = user.data || { items: [], modes: {} },
    items = data.items,
    mode = data.modes[date] || "Normal";
  function delta(next: Data) {
    const existing = new Set(items);
    return {
      items: next.items.filter((i) => !existing.has(i)),
      modes: Object.fromEntries(
        Object.entries(next.modes).filter(([d, m]) => data.modes[d] !== m),
      ),
    };
  }
  function save(list: Item[], modes = data.modes) {
    run(async () => {
      const next = { items: list, modes };
      const r = await api("save", { rev: user.rev, data: delta(next) });
      set({ ...user, ...r, data: next });
      E(undefined);
    });
  }
  function put(i: Item) {
    save(
      items.some((x) => x.id === i.id)
        ? items.map((x) => (x.id === i.id ? i : x))
        : [...items, i],
    );
  }
  const week = day(-((new Date(day()).getUTCDay() + 6) % 7));
  const visible = items
    .filter((i) =>
      search
        ? (i.title + " " + i.note).toLowerCase().includes(search.toLowerCase())
        : view === "Today"
          ? i.date === date
          : view === "Review"
            ? i.date >= week && i.date <= day()
            : view === "Planner"
              ? !!i.date
              : i.area === view,
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const done = visible.filter((i) => i.status === "Done").length;
  const blank: Item = {
    id: crypto.randomUUID(),
    title: "",
    note: "",
    status: "Pending",
    date: view === "Inbox" ? "" : date,
    time: "",
    area: areas.includes(view) ? view : "Planner",
  };
  return (
    <div className="layout">
      <aside>
        <b>
          Deeksha<span>.</span>
        </b>
        <nav>
          {["Today", ...areas, "Review"].map((a) => (
            <button
              key={a}
              aria-current={view === a}
              onClick={() => {
                V(a);
                Q("");
                E(undefined);
              }}
            >
              {a}
              {a === "Inbox"
                ? "  " +
                  items.filter(
                    (i) => i.area === "Inbox" && i.status === "Pending",
                  ).length
                : ""}
            </button>
          ))}
        </nav>
        <button
          onClick={() =>
            run(async () => {
              await api("logout");
              location.reload();
            })
          }
        >
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <small>
            {user.name} / {user.demo ? "TEMPORARY DEMO" : "IST"}
          </small>
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob([JSON.stringify(data)]));
              a.download = "deeksha-" + day() + ".json";
              a.click();
            }}
          >
            Export JSON
          </button>
        </header>
        <h1>
          {search
            ? "Search"
            : view === "Today"
              ? new Date(date).toLocaleDateString("en-IN", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })
              : view}
        </h1>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim())
              run(async () => {
                const next = {
                  ...data,
                  items: [
                    ...items,
                    { ...blank, date: "", title: text.trim(), area: "Inbox" },
                  ],
                };
                const r = await api("save", {
                  rev: user.rev,
                  data: delta(next),
                });
                set({ ...user, ...r, data: next });
                T("");
              });
          }}
        >
          <input
            placeholder="Quick capture to Inbox"
            aria-label="Quick capture"
            value={text}
            onChange={(e) => T(e.target.value)}
          />
          <button disabled={busy} className="primary">
            Capture
          </button>
        </form>
        {view === "Today" && !search && (
          <section>
            <input
              type="date"
              aria-label="Day"
              value={date}
              onChange={(e) => e.target.value && D(e.target.value)}
            />
            <select
              aria-label="Day mode"
              disabled={busy}
              value={mode}
              onChange={(e) =>
                save(
                  items.map((i) =>
                    i.date === date ? adjust(i, e.target.value) : i,
                  ),
                  { ...data.modes, [date]: e.target.value },
                )
              }
            >
              {["Normal", "Minimum", "Recovery"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            {!items.some((i) => i.id.startsWith(date + "-") && i.kind) && (
              <button
                disabled={busy}
                onClick={() => save([...items, ...routine(date, mode)])}
              >
                + Add workday
              </button>
            )}
          </section>
        )}
        {view === "Review" && !search && (
          <p>
            Since {week} ·{" "}
            {visible.filter((i) => i.status === "Skipped").length} skipped ·{" "}
            {visible.filter((i) => i.status === "Pending").length} pending
          </p>
        )}
        {alert}
        {edit ? (
          <form
            className="editor"
            onSubmit={(e) => {
              e.preventDefault();
              if (edit.title.trim()) put(edit);
            }}
          >
            <label>
              Title
              <input
                required
                value={edit.title}
                onChange={(e) =>
                  E({
                    ...edit,
                    title: e.target.value,
                    kind: edit.kind ? "custom" : undefined,
                  })
                }
              />
            </label>
            <section>
              <label>
                Area
                <select
                  value={edit.area}
                  onChange={(e) => E({ ...edit, area: e.target.value })}
                >
                  {areas.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                State
                <select
                  value={edit.status}
                  onChange={(e) => E({ ...edit, status: e.target.value })}
                >
                  {["Pending", "Done", "Skipped"].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            </section>
            <section>
              <label>
                Date
                <input
                  type="date"
                  value={edit.date}
                  onChange={(e) => E({ ...edit, date: e.target.value })}
                />
              </label>
              <label>
                Time
                <input
                  type="time"
                  value={edit.time}
                  onChange={(e) => E({ ...edit, time: e.target.value })}
                />
              </label>
            </section>
            <label>
              Notes
              <textarea
                rows={4}
                value={edit.note}
                onChange={(e) => E({ ...edit, note: e.target.value })}
              />
            </label>
            <button className="primary" disabled={busy}>
              Save
            </button>
            <button type="button" onClick={() => E(undefined)}>
              Cancel
            </button>
            {user.model && (
              <button
                type="button"
                onClick={() =>
                  run(async () => {
                    const r = await api("classify", { text: edit.title });
                    if (areas.includes(r.category))
                      E({ ...edit, area: r.category });
                    else err("No category suggested.");
                  })
                }
              >
                Suggest area from title locally
              </button>
            )}
          </form>
        ) : (
          <>
            <section>
              <input
                type="search"
                placeholder="Search all records"
                aria-label="Search"
                value={search}
                onChange={(e) => Q(e.target.value)}
              />
              <button onClick={() => E(blank)}>+ New entry</button>
            </section>
            <small>
              {done} OF {visible.length} COMPLETE
            </small>
            {!visible.length && (
              <p>
                {search
                  ? "No matching entries."
                  : "Nothing here yet. Add an entry or capture an idea."}
              </p>
            )}
            {visible.map((i) => (
              <article key={i.id}>
                <button
                  aria-label={"Toggle " + i.title}
                  disabled={busy}
                  onClick={() =>
                    put({
                      ...i,
                      status: i.status === "Done" ? "Pending" : "Done",
                    })
                  }
                >
                  {i.status === "Done" ? "✓" : "○"}
                </button>
                <button className="entry" onClick={() => E(i)}>
                  <small>
                    {(view !== "Today" || search) && i.date} {i.time} · {i.area}{" "}
                    · {i.status}
                  </small>
                  <div>{i.title}</div>
                </button>
                <button onClick={() => E(i)}>Edit</button>
              </article>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
