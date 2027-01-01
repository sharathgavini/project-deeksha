import { useState } from "react";
import { settled, stages } from "../../../src/contracts/career.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { useHistory } from "../../shared/history.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { ImportJobs } from "./ImportJobs.tsx";
import { JobDetails } from "./JobDetails.tsx";
import { Offers, sourceOf } from "./Offers.tsx";
import { PostingForm } from "./PostingForm.tsx";
import { stageOf, starts } from "./applications.ts";
import { clock, indiaDay, upcoming } from "./interviews.ts";
import "../../ui/records.css";
export { default as FollowUps } from "./FollowUps.tsx";

// Every job, as only those with an interview ahead come with the account.
export default function Career(track: Track) {
  const jobs = useHistory({ view: "career" });
  return (
    <Loaded {...jobs}>
      <Jobs {...track} />
    </Loaded>
  );
}

type Row = { posting: Rec<"posting">; application?: Rec<"application"> };
function Jobs(track: Track) {
  const { records } = track;
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [open, setOpen] = useState<{ posting: string; application?: string }>();
  const [panel, show] = useState<"add" | "import" | "offers">();
  const postings = children(records, "posting");
  const rows: Row[] = postings.flatMap((posting): Row[] => {
    const own = children(records, "application", posting.id);
    const rows = own.map((application) => ({ posting, application }));
    // An active job with no application in use is still Saved.
    return own.every((a) => a.archived) && (!own.length || !posting.archived)
      ? [...rows, { posting }]
      : rows;
  });
  const isArchived = (r: Row) =>
    r.posting.archived || !!r.application?.archived;
  const inUse = rows.filter((r) => !isArchived(r));
  const stageName = (r: Row) =>
    r.application
      ? (stageOf(records, r.application.id)?.body.stage ?? "Not set")
      : "Saved";
  const rounds = (r: Row) =>
    r.application
      ? children(records, "round", r.application.id)
          .filter(upcoming)
          .sort((a, b) => starts(a) - starts(b))
      : [];
  const term = query.trim().toLowerCase();
  const matches = rows.filter(
    (r) =>
      isArchived(r) === (stage === "Archived") &&
      (!stage || stage === "Archived" || stageName(r) === stage) &&
      (r.posting.body.role + " " + r.posting.body.company)
        .toLowerCase()
        .includes(term),
  );
  const next = inUse
    .flatMap((row) => rounds(row).map((round) => ({ row, round })))
    .sort((a, b) => starts(a.round) - starts(b.round))[0];
  const unsettled = inUse.flatMap((row) =>
    children(records, "round", row.application?.id ?? "")
      .filter(
        (r) => active(r) && r.body.outcome === "Scheduled" && !settled(r.body),
      )
      .map((round) => ({ row, round })),
  );
  const offers = inUse.flatMap(({ posting, application }) =>
    application?.body.offer
      ? [
          {
            posting,
            source: sourceOf(records, posting, application),
            offer: application.body.offer,
          },
        ]
      : [],
  );
  const select = (r: Row) =>
    setOpen({ posting: r.posting.id, application: r.application?.id });
  const selected = postings.find((p) => p.id === open?.posting);
  const [hour, minute] = next ? clock(next.round).split(":") : [];
  const nextDay = next && indiaDay(next.round);
  return (
    <div className="career">
      <section className="next" aria-label="Next interview">
        <div className="summary">
          <small>{next ? "Next up" : "Interviews"}</small>
          {next ? (
            <>
              <button
                className="nextTitle"
                aria-haspopup="dialog"
                onClick={() => select(next.row)}
              >
                {next.round.body.title}
              </button>
              <div className="area">
                {next.row.posting.body.company}
                <span className="role"> · {next.row.posting.body.role}</span>
              </div>
            </>
          ) : (
            <h2>
              {rows.length ? "No interviews scheduled." : "Add your first job."}
            </h2>
          )}
        </div>
        {next && nextDay && (
          <div className="when">
            <time dateTime={new Date(starts(next.round)).toISOString()}>
              {hour}
              <span>:</span>
              {minute}
            </time>
            <div>
              {nextDay === day()
                ? "Today"
                : nextDay === day(1)
                  ? "Tomorrow"
                  : shortDate(nextDay)}{" "}
              · IST
            </div>
          </div>
        )}
      </section>
      {unsettled.map(({ row, round }) => (
        <button key={round.id} onClick={() => select(row)}>
          Check time: {round.body.title} · {row.posting.body.company}
        </button>
      ))}
      <div className="panel">
        <div className="bar">
          <h2>
            Applications <span aria-live="polite">{matches.length}</span>
          </h2>
          <div className="filters">
            <label>
              Role or company
              <Icon name="Search" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Stage
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">All stages</option>
                {["Saved", ...stages, "Archived"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="actions">
          <button aria-haspopup="dialog" onClick={() => show("add")}>
            + Add job
          </button>
          <button aria-haspopup="dialog" onClick={() => show("import")}>
            Import jobs
          </button>
          {offers.length > 1 && (
            <button aria-haspopup="dialog" onClick={() => show("offers")}>
              Compare offers
            </button>
          )}
        </div>
        {matches.length > 0 && (
          <table aria-label="Applications">
            <thead>
              <tr>
                <th>Role / Company</th>
                <th>Stage</th>
                <th>Application</th>
                <th>Next step</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {matches.map((r) => {
                const { role, company, city } = r.posting.body;
                const a = r.application?.body;
                const round = rounds(r)[0];
                const due = round ? indiaDay(round) : a?.followUp;
                const latest =
                  r.application && stageOf(records, r.application.id)?.body.day;
                return (
                  <tr key={r.application?.id ?? r.posting.id}>
                    <td>
                      <button
                        aria-haspopup="dialog"
                        aria-label={[
                          `${role} at ${company}`,
                          a?.channel ?? "not applied",
                        ].join(", ")}
                        onClick={() => select(r)}
                      >
                        {role}
                        <small>
                          {[company, city].filter(Boolean).join(" · ")}
                        </small>
                      </button>
                    </td>
                    <td>{stageName(r)}</td>
                    <td>
                      {a ? a.channel : "Not applied"}
                      {latest && <small>{shortDate(latest)}</small>}
                    </td>
                    <td>
                      {round?.body.title ?? (a?.step || "Not set")}
                      {due && (
                        <small className={due <= day(1) ? "soon" : undefined}>
                          {shortDate(due)}
                          {round && " · " + clock(round)}
                        </small>
                      )}
                    </td>
                    <td aria-hidden="true">›</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!matches.length && (
          <p className="empty" role="status">
            {rows.length
              ? "No matching roles"
              : "Jobs you add or import appear here."}
          </p>
        )}
      </div>
      {open && selected && (
        <Drawer
          title={selected.body.role}
          subtitle={[
            selected.body.company,
            selected.body.city,
            selected.body.work,
            selected.archived && "Archived",
          ]
            .filter(Boolean)
            .join(" · ")}
          onClose={() => setOpen(undefined)}
        >
          <JobDetails
            {...track}
            posting={selected}
            application={children(records, "application", selected.id).find(
              (a) => a.id === open.application,
            )}
            select={(application) =>
              setOpen({ posting: selected.id, application })
            }
          />
        </Drawer>
      )}
      {panel && (
        <Drawer
          title={
            panel === "add"
              ? "Add job"
              : panel === "import"
                ? "Import jobs"
                : "Compare offers"
          }
          subtitle="Career"
          onClose={() => show(undefined)}
        >
          {panel === "add" ? (
            <PostingForm
              {...track}
              done={(posting) => {
                show(undefined);
                setOpen({ posting });
              }}
              cancel={() => show(undefined)}
            />
          ) : panel === "import" ? (
            <ImportJobs {...track} />
          ) : (
            <Offers offers={offers} />
          )}
        </Drawer>
      )}
    </div>
  );
}
