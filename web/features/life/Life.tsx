import { useRef, useState } from "react";
import { due } from "../../../src/contracts/life.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { Shared } from "../../../src/contracts/household.ts";
import { children } from "../../shared/records.ts";
import { day } from "../../shared/dates.ts";
import { useHistory } from "../../shared/history.ts";
import { newId } from "../../shared/newId.ts";
import { FilterFold } from "../../ui/FilterFold.tsx";
import { MoreActions } from "../../ui/MoreActions.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { Drawer } from "../../ui/Drawer.tsx";
import { RecordForm, Text, Long } from "../../ui/RecordForm.tsx";
import {
  AssetForm,
  DecisionForm,
  ServiceForm,
  ProjectForm,
  type LifeTrack,
} from "./forms.tsx";
import "../../ui/records.css";
import "./life.css";

type Panel =
  | { name: "asset"; row?: Rec<"asset"> }
  | { name: "service"; row?: Rec<"service">; asset: Rec<"asset"> }
  | { name: "decision"; row?: Rec<"decision"> }
  | { name: "project"; row?: Rec<"project"> }
  | { name: "list"; row?: Shared<"list"> };
function ListForm({
  row,
  track,
  close,
}: {
  row?: Shared<"list">;
  track: LifeTrack;
  close: () => void;
}) {
  const opened = useRef(track.home?.shared ?? []);
  const [problem, fail] = useState("");
  return (
    <RecordForm
      title="Shared household list"
      action="Save for household"
      cancel={close}
      busy={track.busy}
      error={problem || track.error}
      submit={(v) => {
        const labels = v("items")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        if (
          !labels.length ||
          labels.length > 50 ||
          labels.some((s) => s.length > 200) ||
          new Set(labels).size !== labels.length
        )
          return fail("Use 1 to 50 different items of up to 200 characters.");
        track.share(
          [
            {
              kind: "list",
              id: row?.id ?? newId("list"),
              archived: false,
              body: {
                title: v("title"),
                items: labels.map((label) => ({
                  label,
                  done:
                    row?.body.items.find((i) => i.label === label)?.done ??
                    false,
                })),
              },
            },
          ],
          close,
          opened,
        );
      }}
    >
      <p>
        Everyone in your household can see and edit this list. Your assets,
        files and decisions stay private.
      </p>
      <Text label="List name" name="title" value={row?.body.title} required />
      <Long
        name="items"
        label="One item per line"
        value={row?.body.items.map((i) => i.label).join("\n")}
      />
    </RecordForm>
  );
}

// Index display values only, excluding generated IDs and field names.
function searchValues(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return String(value);
  return Object.entries(value)
    .filter(
      ([key]) => !["id", "parent", "asset", "milestone", "kind"].includes(key),
    )
    .map(([, v]) => searchValues(v))
    .join("\n");
}

export default function Life(track: LifeTrack) {
  const history = useHistory({ view: "life" });
  const [panel, open] = useState<Panel>();
  const [term, search] = useState("");
  const [link, relate] = useState("");
  const [past, archive] = useState(false);
  const { records, save, busy, home, share } = track;
  const assets = children(records, "asset");
  const hasMore =
    children(records, "decision").length > 0 ||
    children(records, "project").length > 0 ||
    !!home?.shared.some((r) => r.kind === "list");
  const names = new Map(assets.map((a) => [a.id, a.body.title]));
  const goals = children(records, "milestone");
  const label = (id: string) => names.get(id) ?? "Independent";
  const matches = (...parts: unknown[]) =>
    searchValues(parts).toLowerCase().includes(term.trim().toLowerCase());
  const close = () => open(undefined);
  const props = { ...track, close };
  const toggle = (row: Rec) => (
    <button disabled={busy} onClick={() => save([{ ...row, archived: !past }])}>
      {past ? "Restore" : "Archive"}
    </button>
  );
  const panels = panel && (
    <Drawer
      title="Life"
      subtitle={panel.name === "list" ? "Household" : "Private"}
      onClose={close}
    >
      {panel.name === "asset" ? (
        <AssetForm {...props} row={panel.row} />
      ) : panel.name === "service" ? (
        <ServiceForm {...props} asset={panel.asset} row={panel.row} />
      ) : panel.name === "decision" ? (
        <DecisionForm {...props} row={panel.row} />
      ) : panel.name === "project" ? (
        <ProjectForm {...props} row={panel.row} />
      ) : (
        <ListForm row={panel.row} track={track} close={close} />
      )}
    </Drawer>
  );
  return (
    <section className="life">
      <Loaded {...history}>
        <MoreActions name="+ Add to Life">
          <button onClick={() => open({ name: "asset" })}>+ Asset</button>
          <button onClick={() => open({ name: "decision" })}>+ Decision</button>
          <button onClick={() => open({ name: "project" })}>
            + Personal plan
          </button>
          {home && (
            <button onClick={() => open({ name: "list" })}>
              + Shared list
            </button>
          )}
        </MoreActions>
        {(assets.length > 0 || goals.length > 0 || hasMore) && (
          <div className="life-find filters">
            <input
              type="search"
              aria-label="Find Life records"
              placeholder="Name, tag, date or note"
              value={term}
              onChange={(e) => search(e.target.value)}
            />
            <FilterFold active={+!!link + +past}>
              <select
                aria-label="Related to"
                value={link}
                onChange={(e) => relate(e.target.value)}
              >
                <option value="">All relationships</option>
                {assets.map((a) => (
                  <option key={a.id} value={"a:" + a.id}>
                    {a.body.title}
                  </option>
                ))}
                {goals.map((g) => (
                  <option key={g.id} value={"m:" + g.id}>
                    {g.body.metric} · {g.body.target} by {g.body.due}
                  </option>
                ))}
              </select>
              <button aria-pressed={past} onClick={() => archive(!past)}>
                {past ? "Show active" : "Archived records"}
              </button>
            </FilterFold>
          </div>
        )}
        {assets.map((a) => {
          const b = a.body,
            services = children(records, "service", a.id)
              .filter((s) => !s.archived)
              .sort((x, y) => y.body.day.localeCompare(x.body.day));
          if (
            a.archived !== past ||
            (link &&
              link !== "a:" + a.id &&
              !b.moves.some((m) => "a:" + m.parent === link)) ||
            !matches(
              b,
              services,
              b.moves.map((m) => label(m.parent)),
            )
          )
            return null;
          const latest = services[0]?.body;
          return (
            <article key={a.id}>
              <h3>{b.title}</h3>
              <p>
                {[
                  b.retired && "Retired " + b.retired,
                  b.condition,
                  b.location,
                  b.owner,
                  b.tag,
                  b.meter !== null && b.meter + " " + b.unit,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {latest && !b.retired && (latest.next || latest.at !== null) && (
                <p>
                  <strong>
                    {due(latest, b.meter, day())
                      ? "Service due"
                      : "Next service"}
                  </strong>{" "}
                  {[latest.next, latest.at !== null && latest.at + " " + b.unit]
                    .filter(Boolean)
                    .join(" or ")}
                </p>
              )}
              <details>
                <summary>
                  Details and service history ({services.length})
                </summary>
                <p>
                  {[
                    b.purchase,
                    b.price,
                    b.warranty && "Warranty until " + b.warranty,
                    b.serial && "Serial " + b.serial,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {b.files.map((f) => (
                  <p key={f.id}>
                    <a href={"/media/" + f.id} download={f.name}>
                      {f.name}
                    </a>
                  </p>
                ))}
                {b.moves.map((m, i) => (
                  <p key={i}>
                    {m.day} · {label(m.parent)}
                  </p>
                ))}
                {services.map((s) => (
                  <p key={s.id}>
                    {s.body.day} · {s.body.title}{" "}
                    {s.body.usage !== null && s.body.usage + " " + b.unit}{" "}
                    {s.body.note}{" "}
                    {!past && (
                      <button
                        onClick={() =>
                          open({ name: "service", row: s, asset: a })
                        }
                      >
                        Edit service
                      </button>
                    )}
                  </p>
                ))}
              </details>
              <div className="actions">
                {!past && (
                  <>
                    <button onClick={() => open({ name: "asset", row: a })}>
                      Edit asset
                    </button>
                    <button onClick={() => open({ name: "service", asset: a })}>
                      Log service
                    </button>
                  </>
                )}
                {toggle(a)}
              </div>
            </article>
          );
        })}
        {children(records, "decision").map((row) => {
          const b = row.body,
            g = goals.find((x) => x.id === b.milestone);
          if (
            row.archived !== past ||
            (link && link !== "a:" + b.asset && link !== "m:" + b.milestone) ||
            !matches(b, names.get(b.asset), g?.body)
          )
            return null;
          return (
            <article key={row.id}>
              <small>
                Decision · {b.day} {b.tag}
              </small>
              <h3>{b.title}</h3>
              <p>
                {b.asset && label(b.asset)}{" "}
                {g && g.body.metric + " " + g.body.target}
              </p>
              {b.review && (
                <p>
                  {b.review <= day() && !b.actual ? "Review due" : "Review"} ·{" "}
                  {b.review}
                </p>
              )}
              <details>
                <summary>Decision and outcomes</summary>
                {[b.options, b.reason, b.expected, b.actual].map(
                  (value, i) =>
                    value && (
                      <p key={i}>
                        <b>
                          {["Alternatives", "Reasons", "Expected", "Actual"][i]}
                        </b>{" "}
                        {value}
                      </p>
                    ),
                )}
              </details>
              <div className="actions">
                {!past && (
                  <button onClick={() => open({ name: "decision", row })}>
                    Edit decision
                  </button>
                )}
                {toggle(row)}
              </div>
            </article>
          );
        })}
        {!link &&
          children(records, "project")
            .filter((p) => p.archived === past && matches(p.body))
            .map((p) => (
              <article key={p.id}>
                <small>
                  {p.body.type} · {p.body.day} {p.body.tag}
                </small>
                <h3>{p.body.title}</h3>
                <p>{p.body.details}</p>
                <div className="actions">
                  {!past && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() =>
                          save([
                            { ...p, body: { ...p.body, done: !p.body.done } },
                          ])
                        }
                      >
                        {p.body.done ? "Reopen" : "Mark done"}
                      </button>
                      <button onClick={() => open({ name: "project", row: p })}>
                        Edit plan
                      </button>
                    </>
                  )}
                  {toggle(p)}
                </div>
              </article>
            ))}
        {!link &&
          home?.shared.map(
            (r) =>
              r.kind === "list" &&
              r.archived === past &&
              matches(r.body) && (
                <article key={r.id}>
                  <small>Shared with household</small>
                  <h3>{r.body.title}</h3>
                  {r.body.items.map((item, i) => (
                    <label key={i}>
                      <input
                        type="checkbox"
                        checked={item.done}
                        disabled={busy || past}
                        onChange={() =>
                          share([
                            {
                              ...r,
                              body: {
                                ...r.body,
                                items: r.body.items.map((v, j) =>
                                  j === i ? { ...v, done: !v.done } : v,
                                ),
                              },
                            },
                          ])
                        }
                      />
                      {item.label}
                    </label>
                  ))}
                  <div className="actions">
                    {!past && (
                      <button onClick={() => open({ name: "list", row: r })}>
                        Edit list
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => share([{ ...r, archived: !past }])}
                    >
                      {past ? "Restore" : "Archive"}
                    </button>
                  </div>
                </article>
              ),
          )}
        {panels}
      </Loaded>
    </section>
  );
}
