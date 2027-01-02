import { FilterFold } from "../../ui/FilterFold.tsx";
import { Short } from "../../ui/Short.tsx";
import { useState } from "react";
import { contentStages } from "../../../src/contracts/create.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Icon } from "../../ui/Icon.tsx";
import { useHistory } from "../../shared/history.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { ContentCalendar, PlanRow } from "./Calendar.tsx";
import { ContentDetails, platformsOf } from "./ContentDetails.tsx";
import {
  emptyContent,
  isOpen,
  isOverdue,
  plansOf,
  textOf,
  whatOf,
  type Planned,
} from "./plans.ts";
import "../../ui/records.css";
import "./create.css";

const archivedStage = "Archived";

export default function Create(track: Track) {
  const history = useHistory({ view: "create" });
  return (
    <Loaded {...history}>
      <Library {...track} />
    </Loaded>
  );
}
function Library(track: Track) {
  const { records, busy, save } = track;
  const [idea, write] = useState("");
  // Of the next idea, also when its first save got no answer.
  const [ideaId, renew] = useState(() => crypto.randomUUID());
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [platform, setPlatform] = useState("");
  const [opened, open] = useState<{ id: string; plan?: Planned }>();
  const contents = children(records, "content");
  const planned = (id: string): Planned[] => [
    ...children(records, "session", id).filter(active),
    ...children(records, "post", id).filter(active),
  ];
  const term = query.trim().toLowerCase();
  const archive = stage === archivedStage;
  const matches = contents.filter((c) => {
    const plans = planned(c.id);
    return (
      c.archived === archive &&
      (archive || !stage || c.body.stage === stage) &&
      (!platform ||
        plans.some((p) => p.kind === "post" && p.body.platform === platform)) &&
      textOf(c, plans).includes(term)
    );
  });
  const found = new Set(matches.map((c) => c.id));
  // With a platform chosen, posts on others stay out of the calendar.
  const plans = plansOf(records).filter(
    ({ content, plan }) =>
      found.has(content.id) &&
      (!platform || plan.kind !== "post" || plan.body.platform === platform),
  );
  const overdue = plans.filter(({ plan }) => isOverdue(plan, day()));
  const dated = new Set(
    plans.filter((p) => p.plan.body.day).map((p) => p.content.id),
  );
  const undated = matches.filter((c) => !dated.has(c.id));
  const selected = contents.find((c) => c.id === opened?.id);
  const show = (content: Rec<"content">, plan?: Planned) =>
    open({ id: content.id, plan });

  const list = (title: string, all: Rec<"content">[], none: string) => (
    <section aria-label={title}>
      <h2>
        {title} <span aria-live="polite">{all.length}</span>
      </h2>
      {!all.length && <p>{none}</p>}
      <Short
        size={6}
        rows={all.map((c) => {
          const next = planned(c.id)
            .filter((p) => isOpen(p) && p.body.day)
            .sort((a, b) => a.body.day.localeCompare(b.body.day))[0];
          return (
            <button
              key={c.id}
              className="planRow item"
              aria-haspopup="dialog"
              onClick={() => show(c)}
            >
              <span>
                {c.body.title}
                <small>
                  {[
                    c.body.stage,
                    c.body.channel,
                    c.body.format,
                    next && whatOf(next) + " " + shortDate(next.body.day),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
            </button>
          );
        })}
      />
    </section>
  );
  const filtered = !!(term || stage || platform);
  return (
    <div className="career create">
      <div className="panel">
        <form
          className="idea"
          aria-label="Capture an idea"
          onSubmit={(e) => {
            e.preventDefault();
            const title = idea.trim();
            if (!title || busy) return;
            // A lost response can leave the first idea here after a refresh.
            // Never replace its script or other changes with an empty idea.
            const known = contents.find((item) => item.id === ideaId);
            const saved = () => {
              write((draft) => (draft === idea ? "" : draft));
              renew(crypto.randomUUID());
              setQuery("");
              setStage("");
              setPlatform("");
            };
            if (known && !known.archived && known.body.title === title)
              return saved();
            const id = known ? crypto.randomUUID() : ideaId;
            renew(id);
            save(
              [
                {
                  kind: "content",
                  id,
                  parent: null,
                  archived: false,
                  body: emptyContent(title),
                },
              ],
              saved,
            );
          }}
        >
          <label>
            New idea
            <input
              maxLength={200}
              value={idea}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button className="primary" disabled={busy || !idea.trim()}>
            Save idea
          </button>
        </form>
        <div className={contents.length ? "filters" : "filters void"}>
          <label>
            Search content
            <Icon name="Search" />
            <input
              type="search"
              maxLength={200}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <FilterFold active={+!!stage + +!!platform}>
            <label>
              Stage
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">All stages</option>
                {contentStages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
                <option>{archivedStage}</option>
              </select>
            </label>
            <label>
              Platform
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
              >
                <option value="">All platforms</option>
                {platformsOf(records, []).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </FilterFold>
        </div>
      </div>
      {archive ? (
        list("Archived", matches, "Nothing here.")
      ) : (
        <>
          {overdue.length > 0 && (
            <section aria-label="Overdue posts">
              <h2>
                Overdue posts <span>{overdue.length}</span>
              </h2>
              {overdue.map((row) => (
                <PlanRow
                  key={row.plan.id}
                  row={row}
                  date
                  open={(r) => show(r.content, r.plan)}
                />
              ))}
            </section>
          )}
          <ContentCalendar
            plans={plans}
            open={(r) => show(r.content, r.plan)}
          />
          {list(
            "Without a day",
            undated,
            filtered
              ? "No matching ideas."
              : "Ideas stay here until you plan a day for them.",
          )}
          {dated.size > 0 &&
            list(
              "Planned",
              matches.filter((c) => dated.has(c.id)),
              "",
            )}
        </>
      )}
      {opened && selected && (
        <ContentDetails
          key={opened.id + opened.plan?.id}
          {...track}
          content={selected}
          plan={opened.plan}
          close={() => open(undefined)}
        />
      )}
    </div>
  );
}

// The same details, opened from Today or Planner.
export function PlannedContent({
  kind,
  id,
  close,
  ...track
}: Track & { kind: "session" | "post"; id: string; close: () => void }) {
  const plan = children(track.records, kind).find((p) => p.id === id);
  const content = children(track.records, "content").find(
    (c) => c.id === plan?.parent,
  );
  return (
    plan &&
    content && (
      <div className="career create">
        <ContentDetails
          {...track}
          content={content}
          plan={plan}
          close={close}
        />
      </div>
    )
  );
}
