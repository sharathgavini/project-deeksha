import { useLayoutEffect, useRef, useState } from "react";
import {
  applications,
  featured,
  postings,
  type Application,
} from "./careerDemo";
import { Icon } from "./ui/Shell";
import "./career.css";

const stages = [...new Set(applications.map((a) => a.stage))];

function ApplicationDetails({
  application,
  select,
}: {
  application: Application;
  select: (a: Application) => void;
}) {
  const job = postings[application.posting];
  const related = applications.filter((a) => a.posting === application.posting);
  return (
    <>
      <div className="drawerhead">
        <div>
          <small>
            {job.company} · {job.city} · {job.work}
          </small>
          <h2 id="job-title">{job.role}</h2>
        </div>
        <form method="dialog">
          <button aria-label="Close details">×</button>
        </form>
      </div>
      <div
        className="switcher"
        role="group"
        aria-label="Applications for this role"
      >
        {related.map((a) => (
          <button
            key={a.id}
            aria-pressed={application.id === a.id}
            onClick={() => select(a)}
          >
            {a.source} · {a.applied}
          </button>
        ))}
      </div>
      <dl>
        <div>
          <dt>Stage</dt>
          <dd>{application.stage}</dd>
        </div>
        <div>
          <dt>Next step</dt>
          <dd>
            {application.step}
            <br />
            {application.due}
          </dd>
        </div>
        <div>
          <dt>Contact</dt>
          <dd>{application.contact}</dd>
        </div>
        <div>
          <dt>CV version</dt>
          <dd>{application.cv}</dd>
        </div>
      </dl>
      <h3>Interview timeline</h3>
      <div aria-live="polite">
        {application.rounds.length === 0 && <p>No interviews scheduled.</p>}
        {application.rounds.map((r) => (
          <div key={r.when} className={r.upcoming ? "round up" : "round"}>
            <time>{r.when}</time>
            <b>{r.title}</b>
            <p>{r.interviewer}</p>
            <p>{r.notes}</p>
          </div>
        ))}
      </div>
      <details>
        <summary>Posting details</summary>
        {job.pay} · {job.work} · {job.city}
      </details>
    </>
  );
}

export default function Career() {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [selected, select] = useState<Application>();
  const drawer = useRef<HTMLDialogElement>(null);
  const term = query.trim().toLowerCase();
  const matches = applications.filter((a) => {
    const job = postings[a.posting];
    return (
      (!stage || a.stage === stage) &&
      (job.role + " " + job.company).toLowerCase().includes(term)
    );
  });
  useLayoutEffect(() => {
    if (selected && !drawer.current?.open) drawer.current?.showModal();
  }, [selected]);
  const job = postings[featured.posting];
  const [hour, minute] = featured.time.split(":");
  return (
    <div className="career">
      <section className="next" aria-label="Next interview">
        <div className="summary">
          <small>Next up</small>
          <button
            className="nextTitle"
            aria-haspopup="dialog"
            onClick={() => select(featured)}
          >
            {featured.step}
          </button>
          <div className="area">
            {job.company}
            <span className="role"> · {job.role}</span>
          </div>
        </div>
        <div className="when">
          <time dateTime={featured.time}>
            {hour}
            <span>:</span>
            {minute}
          </time>
          <div>Today · IST</div>
        </div>
      </section>
      <div className="bar">
        <h2>
          Applications <span aria-live="polite">{matches.length} · Demo</span>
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
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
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
          {matches.map((a) => {
            const posting = postings[a.posting];
            return (
              <tr key={a.id}>
                <td>
                  <button
                    aria-haspopup="dialog"
                    aria-label={`${posting.role} at ${posting.company}, ${a.source} ${a.applied}`}
                    onClick={() => select(a)}
                  >
                    {posting.role}
                    <small>
                      {posting.company} · {posting.city}
                    </small>
                  </button>
                </td>
                <td>{a.stage}</td>
                <td>
                  {a.source}
                  <small>{a.applied}</small>
                </td>
                <td>
                  {a.step}
                  <small className={a.id === featured.id ? "soon" : undefined}>
                    {a.due}
                  </small>
                </td>
                <td aria-hidden="true">›</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!matches.length && (
        <p className="empty" role="status">
          No matching roles
        </p>
      )}
      <dialog
        ref={drawer}
        aria-labelledby="job-title"
        onClose={() => select(undefined)}
        onClick={(e) => {
          if (
            e.target === e.currentTarget &&
            e.clientX < e.currentTarget.getBoundingClientRect().left
          )
            e.currentTarget.close();
        }}
      >
        {selected && (
          <ApplicationDetails application={selected} select={select} />
        )}
      </dialog>
    </div>
  );
}
