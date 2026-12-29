import { useState } from "react";
import { contentStages } from "../../../src/contracts/create.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate, weekday } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Notes, Removed } from "../../ui/RecordForm.tsx";
import { ContentForm, PostForm, SessionForm } from "./forms.tsx";
import { isOpen, isOverdue, whatOf, type Planned } from "./plans.ts";

type Form =
  | { name: "content" }
  | { name: "session"; record?: Rec<"session"> }
  | { name: "post"; record?: Rec<"post">; publish?: boolean };

export const dayText = ({ day: date, time }: { day: string; time: string }) =>
  date
    ? weekday(date, "short") +
      " " +
      shortDate(date) +
      (time ? " · " + time : "")
    : "No day yet";
export function stateText(p: Planned) {
  if (p.kind === "session") return p.body.done ? "Done" : "Planned";
  return p.body.published
    ? "Published " + shortDate(p.body.published)
    : isOverdue(p, day())
      ? "Overdue"
      : "Not published";
}

// One item with everything planned for it. Opened from a day of the calendar it
// starts with what that session or post needs.
export function ContentDetails({
  content,
  plan: from,
  close,
  ...track
}: Track & { content: Rec<"content">; plan?: Planned; close: () => void }) {
  const { records, busy, error, save } = track;
  const [form, open] = useState<Form>();
  const [whole, showWhole] = useState(!from);
  const { body: b } = content;
  const sessions = children(records, "session", content.id);
  const posts = children(records, "post", content.id);
  const plans: Planned[] = [...sessions, ...posts];
  // The latest version of it.
  const plan = plans.find((p) => p.kind === from?.kind && p.id === from.id);
  const back = () => open(undefined);
  const edit = (p: Planned) =>
    open(
      p.kind === "session"
        ? { name: "session", record: p }
        : { name: "post", record: p },
    );
  const put = (p: Planned, body: object) =>
    save([{ ...p, body: { ...p.body, ...body } } as Planned]);

  const buttons = (p: Planned, main: boolean) => {
    const named = whatOf(p) + ", " + dayText(p.body);
    const button = (text: string, press: () => void, primary = false) => (
      <button
        className={primary ? "primary" : undefined}
        aria-label={main ? undefined : text + ": " + named}
        disabled={busy}
        onClick={press}
      >
        {text}
      </button>
    );
    return (
      <div className="actions">
        {p.kind === "session"
          ? button(
              p.body.done ? "Mark not done" : "Mark done",
              () => put(p, { done: !p.body.done }),
              main,
            )
          : isOpen(p) &&
            button(
              "Mark published",
              () => open({ name: "post", record: p, publish: true }),
              main,
            )}
        {isOpen(p) &&
          p.body.day !== day() &&
          button("Add to today", () => put(p, { day: day() }))}
        {button(isOpen(p) ? "Edit or move" : "Edit", () => edit(p))}
        {button("Remove", () => save([{ ...p, archived: true }]))}
      </div>
    );
  };
  const about = (p: Planned) => (
    <>
      <time dateTime={p.body.day}>
        {dayText(p.body)}
        {p.kind === "session" && p.body.minutes && ` · ${p.body.minutes} min`}
      </time>
      <b>{whatOf(p)}</b>
      <p className={isOverdue(p, day()) ? "overdue" : undefined}>
        {stateText(p)}
      </p>
      {p.kind === "post" && p.body.link && (
        <p>
          <a href={p.body.link} target="_blank" rel="noreferrer">
            Open post
          </a>
        </p>
      )}
      {p.kind === "post" && p.body.published && (
        <>
          <p>
            Views {p.body.views ?? "not recorded"} · Likes{" "}
            {p.body.likes ?? "not recorded"} · Comments{" "}
            {p.body.comments ?? "not recorded"}
          </p>
          {p.body.lessons && <p className="note">{p.body.lessons}</p>}
        </>
      )}
      {p.body.note && <p className="note">{p.body.note}</p>}
    </>
  );

  const shots = b.shots.length > 0 && (
    <fieldset className="shots">
      <legend>
        Shot list · {b.shots.filter((s) => s.done).length} of {b.shots.length}
      </legend>
      {b.shots.map((shot, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={shot.done}
            disabled={busy}
            onChange={() =>
              save([
                {
                  ...content,
                  body: {
                    ...b,
                    shots: b.shots.map((s, n) =>
                      n === i ? { ...s, done: !s.done } : s,
                    ),
                  },
                },
              ])
            }
          />
          <span>{shot.text}</span>
        </label>
      ))}
    </fieldset>
  );
  const texts: Record<string, [string, string]> = {
    concept: ["Concept or hook", b.concept],
    script: ["Script", b.script],
    references: ["References", b.references],
    location: ["Location", b.location],
    gear: ["Gear", b.gear],
    caption: ["Caption", b.caption],
  };
  const notes = (...names: string[]) => (
    <Notes items={names.map((name) => texts[name])} />
  );
  // What is needed for the work of this session or post.
  function needed(p: Planned) {
    if (p.kind === "post") return notes("caption");
    if (p.body.type === "Shoot")
      return (
        <>
          {notes("location", "gear")}
          {shots}
          {notes("script")}
        </>
      );
    if (p.body.type === "Edit")
      return (
        <>
          {notes("script")}
          {shots}
        </>
      );
    return notes("concept", "script", "references");
  }

  function shown() {
    const shared = { content, busy, error, save, back };
    if (form?.name === "content") return <ContentForm {...shared} />;
    if (form?.name === "session")
      return <SessionForm {...shared} session={form.record} />;
    if (form?.name === "post")
      return (
        <PostForm
          {...shared}
          post={form.record}
          publish={form.publish}
          platforms={platformsOf(records)}
        />
      );
    if (!whole && plan && active(plan))
      return (
        <>
          {error && <p role="alert">{error}</p>}
          <div className="focused">{about(plan)}</div>
          {buttons(plan, true)}
          {needed(plan)}
          <button onClick={() => showWhole(true)}>Show everything</button>
        </>
      );
    const list = (title: string, all: Planned[], none: string) => (
      <section aria-label={title}>
        <h3>{title}</h3>
        {!all.some(active) && <p>{none}</p>}
        {all
          .filter(active)
          .sort((x, y) =>
            (x.body.day + x.body.time).localeCompare(y.body.day + y.body.time),
          )
          .map((p) => (
            <div className={isOpen(p) ? "round up" : "round"} key={p.id}>
              {about(p)}
              {buttons(p, false)}
            </div>
          ))}
        <Removed
          items={all}
          busy={busy}
          label={(p) => whatOf(p) + ", " + dayText(p.body)}
          restore={(p) => save([p])}
        />
      </section>
    );
    return (
      <>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button className="primary" onClick={() => open({ name: "content" })}>
            Edit content
          </button>
          <button onClick={() => open({ name: "session" })}>
            + Plan session
          </button>
          <button onClick={() => open({ name: "post" })}>+ Plan post</button>
        </div>
        <label>
          Stage
          <select
            value={b.stage}
            disabled={busy}
            onChange={(e) =>
              save([
                {
                  ...content,
                  body: {
                    ...b,
                    stage: e.target.value as (typeof contentStages)[number],
                  },
                },
              ])
            }
          >
            {contentStages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {notes("concept", "script")}
        {shots}
        {notes("location", "gear", "caption", "references")}
        {list("Sessions", sessions, "Nothing planned yet.")}
        {list("Posts", posts, "No platform yet.")}
        <button
          disabled={busy}
          onClick={() => save([{ ...content, archived: !content.archived }])}
        >
          {content.archived ? "Restore content" : "Archive content"}
        </button>
      </>
    );
  }
  return (
    <Drawer
      title={b.title}
      subtitle={[
        "Create",
        b.stage,
        b.channel,
        b.format,
        content.archived && "Archived",
      ]
        .filter(Boolean)
        .join(" · ")}
      onClose={close}
    >
      {shown()}
    </Drawer>
  );
}

const usual = ["Instagram", "YouTube", "LinkedIn"];
export const platformsOf = (records: Rec[], suggested = usual) => [
  ...new Set([
    ...children(records, "post")
      .filter(active)
      .map((p) => p.body.platform),
    ...suggested,
  ]),
];
